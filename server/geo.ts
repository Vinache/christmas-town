import type { Request } from 'express';
import { TOWN_CONFIG, haversineKm } from '../src/config/townConfig.js';
import type { GeoStats, LocationInfo, PlaceSearchResult, Resident } from '../src/types/town.js';

function roundCityCoord(val: number): number {
  if (!Number.isFinite(val)) return 0;
  return Math.round(val * 10) / 10; // ~10km precision; never store street coordinates
}

const MUNICIPALITIES = new Set([
  '北京市',
  '上海市',
  '天津市',
  '重庆市',
  '北京',
  '上海',
  '天津',
  '重庆',
]);

const BAD_CITY_NAMES = new Set(['市辖区', '县', '省直辖县级行政区划', 'unknown', '']);

export function normalizeCity(rawCountry: string, rawProvince: string, rawCity: string): {
  country: string;
  province: string;
  city: string;
} {
  const country = (rawCountry || '未知国家').trim();
  let province = (rawProvince || '').trim();
  let city = (rawCity || '').trim();

  if (country === '香港' || country === 'Hong Kong') {
    return { country: '中国', province: '香港特别行政区', city: '香港' };
  }
  if (country === '澳门' || country === 'Macau' || country === 'Macao') {
    return { country: '中国', province: '澳门特别行政区', city: '澳门' };
  }

  if (country === 'China' || country === '中国' || country === '中华人民共和国') {
    const cleanCountry = '中国';
    if (MUNICIPALITIES.has(province) || MUNICIPALITIES.has(city)) {
      const base = (MUNICIPALITIES.has(city) ? city : province).replace(/市$/, '') + '市';
      return { country: cleanCountry, province: base, city: base };
    }
    if (BAD_CITY_NAMES.has(city.toLowerCase()) && province) {
      city = province;
    }
    if (province.includes('香港') || city.includes('香港')) {
      return { country: cleanCountry, province: '香港特别行政区', city: '香港' };
    }
    if (province.includes('澳门') || city.includes('澳门')) {
      return { country: cleanCountry, province: '澳门特别行政区', city: '澳门' };
    }
    if (province.includes('台湾') || city.includes('台北') || city.includes('高雄')) {
      return { country: cleanCountry, province: '台湾省', city: city || '台北市' };
    }
    return {
      country: cleanCountry,
      province,
      city: city || province || '未知城市',
    };
  }

  return {
    country,
    province,
    city: city || province || country,
  };
}

function isPrivateIp(ip: string): boolean {
  if (!ip) return true;
  const clean = ip.replace(/^::ffff:/i, '').trim();
  if (
    clean === '127.0.0.1' ||
    clean === '::1' ||
    clean === 'localhost' ||
    clean.startsWith('10.') ||
    clean.startsWith('192.168.') ||
    clean.startsWith('169.254.') ||
    clean.startsWith('fc') ||
    clean.startsWith('fd') ||
    clean.startsWith('fe80:')
  ) {
    return true;
  }
  const m = clean.match(/^172\.(\d+)\./);
  if (m) {
    const second = Number(m[1]);
    if (second >= 16 && second <= 31) return true;
  }
  return false;
}

export function extractClientIp(req: Request): string {
  const cf = req.headers['cf-connecting-ip'];
  if (typeof cf === 'string' && cf.trim()) return cf.trim();
  const realIp = req.headers['x-real-ip'];
  if (typeof realIp === 'string' && realIp.trim()) return realIp.trim();
  const xff = req.headers['x-forwarded-for'];
  if (typeof xff === 'string' && xff.trim()) {
    const first = xff.split(',')[0].trim();
    if (first) return first;
  }
  return (req.socket?.remoteAddress || req.ip || '').replace(/^::ffff:/i, '').trim();
}

async function fetchJsonWithTimeout(url: string, timeoutMs = 4200): Promise<Record<string, unknown>> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      signal: controller.signal,
      headers: {
        'User-Agent': 'ChristmasTown/1.0 (+https://example.local)',
        Accept: 'application/json',
      },
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return (await res.json()) as Record<string, unknown>;
  } finally {
    clearTimeout(timer);
  }
}

export async function resolveLocationByIp(req: Request): Promise<LocationInfo> {
  const rawIp = extractClientIp(req);
  const publicIp = isPrivateIp(rawIp) ? '' : rawIp;
  const isIpv4 = /^\d{1,3}(\.\d{1,3}){3}$/.test(publicIp);

  // Provider 0: Baidu Cloud IP Geolocation (fast & reliable in Mainland China, zero key)
  if (!publicIp || isIpv4) {
    try {
      const url = isIpv4
        ? `https://qifu-api.baidubce.com/ip/geo/v1/district?ip=${encodeURIComponent(publicIp)}`
        : `https://qifu-api.baidubce.com/ip/local/geo/v1/district`;
      const res = await fetchJsonWithTimeout(url, 3200);
      const data = (res.data || {}) as Record<string, unknown>;
      if (res.code === 'Success' && (data.city || data.prov || data.country)) {
        const norm = normalizeCity(
          String(data.country || ''),
          String(data.prov || ''),
          String(data.city || '')
        );
        if (norm.city && norm.city !== '未知城市') {
          let lat = Number(data.lat);
          let lng = Number(data.lng);
          if (!Number.isFinite(lat) || !Number.isFinite(lng) || (lat === 0 && lng === 0)) {
            const matched = TOWN_CONFIG.fallbackCities.find(
              (c) => c.city === norm.city || norm.city.includes(c.city.replace(/市$/, ''))
            );
            lat = matched?.cityLat ?? 0;
            lng = matched?.cityLng ?? 0;
          }
          return {
            ...norm,
            cityLat: roundCityCoord(lat),
            cityLng: roundCityCoord(lng),
            source: 'ip',
          };
        }
      }
    } catch {
      // cascade to next provider
    }
  }

  // Provider 1: ip-api.com (zero key, zh-CN support)
  try {
    const url = publicIp
      ? `http://ip-api.com/json/${encodeURIComponent(publicIp)}?lang=zh-CN&fields=status,country,regionName,city,lat,lon`
      : `http://ip-api.com/json/?lang=zh-CN&fields=status,country,regionName,city,lat,lon`;
    const data = await fetchJsonWithTimeout(url);
    if (data.status === 'success') {
      const norm = normalizeCity(
        String(data.country || ''),
        String(data.regionName || ''),
        String(data.city || '')
      );
      if (norm.city && norm.city !== '未知城市') {
        return {
          ...norm,
          cityLat: roundCityCoord(Number(data.lat || 0)),
          cityLng: roundCityCoord(Number(data.lon || 0)),
          source: 'ip',
        };
      }
    }
  } catch {
    // cascade to next provider
  }

  // Provider 2: ipwho.is (zero key, HTTPS, zh-CN)
  try {
    const url = publicIp
      ? `https://ipwho.is/${encodeURIComponent(publicIp)}?lang=zh-CN`
      : `https://ipwho.is/?lang=zh-CN`;
    const data = await fetchJsonWithTimeout(url);
    if (data.success !== false && data.city) {
      const norm = normalizeCity(
        String(data.country || ''),
        String(data.region || ''),
        String(data.city || '')
      );
      return {
        ...norm,
        cityLat: roundCityCoord(Number(data.latitude || 0)),
        cityLng: roundCityCoord(Number(data.longitude || 0)),
        source: 'ip',
      };
    }
  } catch {
    // cascade to next provider
  }

  // Provider 3: ipapi.co
  try {
    const url = publicIp
      ? `https://ipapi.co/${encodeURIComponent(publicIp)}/json/`
      : `https://ipapi.co/json/`;
    const data = await fetchJsonWithTimeout(url);
    if (!data.error && (data.city || data.region)) {
      const norm = normalizeCity(
        String(data.country_name || data.country || ''),
        String(data.region || ''),
        String(data.city || '')
      );
      return {
        ...norm,
        cityLat: roundCityCoord(Number(data.latitude || 0)),
        cityLng: roundCityCoord(Number(data.longitude || 0)),
        source: 'ip',
      };
    }
  } catch {
    // all remote providers unavailable
  }

  throw new Error('暂时无法自动识别城市，请稍后重试或手动选择你所在的城市');
}

export async function resolveLocationByCoords(lat: number, lng: number): Promise<LocationInfo> {
  if (!Number.isFinite(lat) || !Number.isFinite(lng) || lat < -90 || lat > 90 || lng < -180 || lng > 180) {
    throw new Error('坐标参数无效');
  }
  const safeLat = roundCityCoord(lat);
  const safeLng = roundCityCoord(lng);

  // Provider 1: BigDataCloud free client reverse-geocode (no API key)
  try {
    const url = `https://api.bigdatacloud.net/data/reverse-geocode-client?latitude=${encodeURIComponent(
      String(lat)
    )}&longitude=${encodeURIComponent(String(lng))}&localityLanguage=zh`;
    const data = await fetchJsonWithTimeout(url);
    const country = String(data.countryName || '');
    const province = String(data.principalSubdivision || '');
    const city = String(data.city || data.locality || '');
    if (country || city) {
      const norm = normalizeCity(country, province, city);
      return {
        ...norm,
        cityLat: safeLat,
        cityLng: safeLng,
        source: 'browser',
      };
    }
  } catch {
    // cascade to Nominatim
  }

  // Provider 2: OpenStreetMap Nominatim (zoom=10 = city level)
  try {
    const url = `https://nominatim.openstreetmap.org/reverse?format=json&lat=${encodeURIComponent(
      String(lat)
    )}&lon=${encodeURIComponent(String(lng))}&zoom=10&accept-language=zh-CN`;
    const data = await fetchJsonWithTimeout(url, 5500);
    const addr = (data.address || {}) as Record<string, unknown>;
    const country = String(addr.country || '');
    const province = String(addr.state || addr.province || addr.region || '');
    const city = String(addr.city || addr.town || addr.county || addr.state_district || '');
    if (country || city) {
      const norm = normalizeCity(country, province, city);
      return {
        ...norm,
        cityLat: safeLat,
        cityLng: safeLng,
        source: 'browser',
      };
    }
  } catch {
    // all remote providers unavailable
  }

  // Graceful fallback: never store exact coordinates; match closest fallback city or fail clearly
  let nearest = TOWN_CONFIG.fallbackCities[0];
  let minD = Infinity;
  for (const c of TOWN_CONFIG.fallbackCities) {
    const d = haversineKm(safeLat, safeLng, c.cityLat, c.cityLng);
    if (d < minD) {
      minD = d;
      nearest = c;
    }
  }
  if (minD < 120) {
    return { ...nearest, source: 'browser' };
  }
  throw new Error('暂时无法将定位解析为城市，请重试或手动选择所在城市');
}

const CURATED_LANDMARKS: PlaceSearchResult[] = [
  { name: '西湖', city: '杭州市', country: '中国', fullLabel: '杭州市 · 西湖', lat: 30.24, lng: 120.14 },
  { name: '西湖茅家埠', city: '杭州市', country: '中国', fullLabel: '杭州市 · 西湖茅家埠', lat: 30.24, lng: 120.12 },
  { name: '外滩', city: '上海市', country: '中国', fullLabel: '上海市 · 外滩', lat: 31.24, lng: 121.49 },
  { name: '武康路', city: '上海市', country: '中国', fullLabel: '上海市 · 武康路', lat: 31.21, lng: 121.44 },
  { name: '迪士尼度假区', city: '上海市', country: '中国', fullLabel: '上海市 · 迪士尼度假区', lat: 31.14, lng: 121.66 },
  { name: '三里屯', city: '北京市', country: '中国', fullLabel: '北京市 · 三里屯', lat: 39.93, lng: 116.45 },
  { name: '故宫', city: '北京市', country: '中国', fullLabel: '北京市 · 故宫', lat: 39.92, lng: 116.39 },
  { name: '珠江新城 / 小蛮腰', city: '广州市', country: '中国', fullLabel: '广州市 · 珠江新城 / 小蛮腰', lat: 23.11, lng: 113.32 },
  { name: '海上世界', city: '深圳市', country: '中国', fullLabel: '深圳市 · 海上世界', lat: 22.48, lng: 113.92 },
  { name: '深圳湾公园', city: '深圳市', country: '中国', fullLabel: '深圳市 · 深圳湾公园', lat: 22.52, lng: 113.96 },
  { name: '黄鹤楼', city: '武汉市', country: '中国', fullLabel: '武汉市 · 黄鹤楼', lat: 30.54, lng: 114.3 },
  { name: '东湖', city: '武汉市', country: '中国', fullLabel: '武汉市 · 东湖', lat: 30.55, lng: 114.4 },
  { name: '春熙路', city: '成都市', country: '中国', fullLabel: '成都市 · 春熙路', lat: 30.65, lng: 104.08 },
  { name: '玉林路', city: '成都市', country: '中国', fullLabel: '成都市 · 玉林路', lat: 30.63, lng: 104.06 },
  { name: '洪崖洞', city: '重庆市', country: '中国', fullLabel: '重庆市 · 洪崖洞', lat: 29.56, lng: 106.58 },
  { name: '橘子洲', city: '长沙市', country: '中国', fullLabel: '长沙市 · 橘子洲', lat: 28.19, lng: 112.96 },
  { name: '五一广场', city: '长沙市', country: '中国', fullLabel: '长沙市 · 五一广场', lat: 28.2, lng: 112.98 },
  { name: '夫子庙', city: '南京市', country: '中国', fullLabel: '南京市 · 夫子庙', lat: 32.02, lng: 118.79 },
  { name: '玄武湖', city: '南京市', country: '中国', fullLabel: '南京市 · 玄武湖', lat: 32.07, lng: 118.8 },
  { name: '平江路', city: '苏州市', country: '中国', fullLabel: '苏州市 · 平江路', lat: 31.32, lng: 120.63 },
  { name: '金鸡湖', city: '苏州市', country: '中国', fullLabel: '苏州市 · 金鸡湖', lat: 31.31, lng: 120.7 },
  { name: '栈桥', city: '青岛市', country: '中国', fullLabel: '青岛市 · 栈桥', lat: 36.06, lng: 120.31 },
  { name: '八大关', city: '青岛市', country: '中国', fullLabel: '青岛市 · 八大关', lat: 36.05, lng: 120.35 },
  { name: '鼓浪屿', city: '厦门市', country: '中国', fullLabel: '厦门市 · 鼓浪屿', lat: 24.45, lng: 118.07 },
  { name: '维多利亚港 / 尖沙咀', city: '香港', country: '中国', fullLabel: '香港 · 维多利亚港 / 尖沙咀', lat: 22.29, lng: 114.17 },
  { name: '大三巴', city: '澳门', country: '中国', fullLabel: '澳门 · 大三巴', lat: 22.2, lng: 113.54 },
  { name: '九份老街', city: '台北', country: '中国', fullLabel: '台北 · 九份老街', lat: 25.11, lng: 121.84 },
  { name: '台北 101', city: '台北', country: '中国', fullLabel: '台北 · 台北 101', lat: 25.03, lng: 121.56 },
  { name: '浅草寺', city: '东京', country: '日本', fullLabel: '东京 · 浅草寺', lat: 35.71, lng: 139.8 },
  { name: '涩谷', city: '东京', country: '日本', fullLabel: '东京 · 涩谷', lat: 35.66, lng: 139.7 },
  { name: '清水寺', city: '京都', country: '日本', fullLabel: '京都 · 清水寺', lat: 34.99, lng: 135.78 },
  { name: '鸭川', city: '京都', country: '日本', fullLabel: '京都 · 鸭川', lat: 35.0, lng: 135.77 },
  { name: '道顿堀', city: '大阪', country: '日本', fullLabel: '大阪 · 道顿堀', lat: 34.67, lng: 135.5 },
  { name: '大阪城', city: '大阪', country: '日本', fullLabel: '大阪 · 大阪城', lat: 34.69, lng: 135.53 },
  { name: '大通公园', city: '札幌', country: '日本', fullLabel: '札幌 · 大通公园', lat: 43.06, lng: 141.35 },
  { name: '明洞', city: '首尔', country: '韩国', fullLabel: '首尔 · 明洞', lat: 37.56, lng: 126.99 },
  { name: '南山塔', city: '首尔', country: '韩国', fullLabel: '首尔 · 南山塔', lat: 37.55, lng: 126.99 },
  { name: '泰晤士河', city: '伦敦', country: '英国', fullLabel: '伦敦 · 泰晤士河', lat: 51.51, lng: -0.12 },
  { name: '中央公园', city: '纽约', country: '美国', fullLabel: '纽约 · 中央公园', lat: 40.78, lng: -73.97 },
  { name: '斯坦利公园', city: '温哥华', country: '加拿大', fullLabel: '温哥华 · 斯坦利公园', lat: 49.3, lng: -123.14 },
];

const CURATED_PLACES: PlaceSearchResult[] = [
  ...CURATED_LANDMARKS,
  ...TOWN_CONFIG.fallbackCities.map((c) => ({
    name: c.city,
    city: c.city,
    country: c.country,
    fullLabel: c.country === c.city ? c.city : `${c.country} · ${c.city}`,
    lat: c.cityLat,
    lng: c.cityLng,
  })),
];

async function fetchNominatimSearch(query: string, timeoutMs = 2400): Promise<PlaceSearchResult[]> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const url = `https://nominatim.openstreetmap.org/search?format=json&addressdetails=1&limit=6&accept-language=zh-CN&q=${encodeURIComponent(
      query
    )}`;
    const res = await fetch(url, {
      signal: controller.signal,
      headers: {
        'User-Agent': 'ChristmasTown/1.0 (+https://example.local)',
        Accept: 'application/json',
      },
    });
    if (!res.ok) return [];
    const data = (await res.json()) as Array<Record<string, unknown>>;
    if (!Array.isArray(data)) return [];
    const out: PlaceSearchResult[] = [];
    for (const item of data) {
      const lat = Math.round(Number(item.lat) * 1000) / 1000;
      const lng = Math.round(Number(item.lon) * 1000) / 1000;
      if (!Number.isFinite(lat) || !Number.isFinite(lng)) continue;
      const addr = (item.address || {}) as Record<string, unknown>;
      const rawCountry = String(addr.country || '');
      const rawProvince = String(addr.state || addr.province || addr.region || '');
      const rawCity = String(addr.city || addr.town || addr.county || addr.state_district || '');
      const norm = normalizeCity(rawCountry, rawProvince, rawCity);
      const displayName = String(item.display_name || '');
      const shortName = String(item.name || displayName.split(',')[0] || norm.city).trim().slice(0, 40);
      if (!shortName) continue;
      const cityLabel = norm.city && norm.city !== '未知城市' ? norm.city : norm.country;
      const fullLabel =
        cityLabel && !shortName.includes(cityLabel) ? `${cityLabel} · ${shortName}` : shortName;
      out.push({
        name: shortName,
        city: cityLabel || shortName,
        country: norm.country || '',
        fullLabel: fullLabel.slice(0, 80),
        lat,
        lng,
      });
    }
    return out;
  } catch {
    return [];
  } finally {
    clearTimeout(timer);
  }
}

export async function searchPlaces(query: string): Promise<PlaceSearchResult[]> {
  const q = query.trim();
  if (!q) {
    return CURATED_PLACES.slice(0, 10);
  }
  const ql = q.toLowerCase();
  const localMatches = CURATED_PLACES.filter(
    (p) =>
      p.name.toLowerCase().includes(ql) ||
      p.city.toLowerCase().includes(ql) ||
      p.country.toLowerCase().includes(ql) ||
      p.fullLabel.toLowerCase().includes(ql)
  );

  const remoteMatches = q.length >= 2 ? await fetchNominatimSearch(q) : [];

  const merged: PlaceSearchResult[] = [];
  const seen = new Set<string>();
  for (const item of [...localMatches, ...remoteMatches]) {
    const key = `${item.name.toLowerCase()}|${Math.round(item.lat * 20)},${Math.round(item.lng * 20)}`;
    const nameCityKey = `${item.city.toLowerCase()}|${item.name.toLowerCase()}`;
    if (seen.has(key) || seen.has(nameCityKey)) continue;
    seen.add(key);
    seen.add(nameCityKey);
    merged.push(item);
    if (merged.length >= 10) break;
  }
  return merged;
}

export function computeTownGeoStats(residents: Resident[]): GeoStats {
  const citySet = new Set<string>();
  const uniqueCoords: Array<{ lat: number; lng: number }> = [];
  const seenKey = new Set<string>();

  for (const r of residents) {
    const cName = r.checkinCity?.trim();
    if (cName) citySet.add(cName);
    const key = `${r.checkinCountry}|${cName}`;
    if (!seenKey.has(key) && Number.isFinite(r.cityLat) && Number.isFinite(r.cityLng)) {
      seenKey.add(key);
      uniqueCoords.push({ lat: r.cityLat, lng: r.cityLng });
    }
  }

  // Total span: greedy spanning sum from first resident (founder) or pairwise sum for small circle
  let totalSpanKm = 0;
  if (uniqueCoords.length >= 2) {
    const anchor = uniqueCoords[0];
    for (let i = 1; i < uniqueCoords.length; i++) {
      totalSpanKm += haversineKm(anchor.lat, anchor.lng, uniqueCoords[i].lat, uniqueCoords[i].lng);
    }
  }

  return {
    uniqueCities: citySet.size,
    cities: Array.from(citySet),
    totalSpanKm,
  };
}

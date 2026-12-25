import { useEffect, useMemo, useRef, useState } from 'react';
import { Check, Compass, Globe2, Loader2, MapPin, Navigation, Search, X } from 'lucide-react';
import { TOWN_CONFIG, haversineKm } from '../config/townConfig';
import { requestBrowserCoords, townApi } from '../api/client';
import type { MemoryLocation, PlaceSearchResult, Resident } from '../types/town';
import { LAT_MAX, VIEW_H, VIEW_W, getWorldMapPaths, projectCoord, unprojectCoord } from '../utils/worldMapGeo';

interface MemoryLocationPickerProps {
  value: MemoryLocation | null;
  residents: Resident[];
  onChange: (next: MemoryLocation | null) => void;
}

const POPULAR_QUICK_CITIES = [
  '香港',
  '上海市',
  '北京市',
  '杭州市',
  '广州市',
  '深圳市',
  '成都市',
  '武汉市',
  '东京',
  '京都',
];

function formatCoordTag(lat: number | null, lng: number | null): string {
  if (lat === null || lng === null || !Number.isFinite(lat) || !Number.isFinite(lng)) return '';
  const latStr = `${Math.abs(lat).toFixed(2)}°${lat >= 0 ? 'N' : 'S'}`;
  const lngStr = `${Math.abs(lng).toFixed(2)}°${lng >= 0 ? 'E' : 'W'}`;
  return `${latStr}, ${lngStr}`;
}

export function MemoryLocationPicker({ value, residents, onChange }: MemoryLocationPickerProps) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<PlaceSearchResult[]>([]);
  const [searching, setSearching] = useState(false);
  const [locLoading, setLocLoading] = useState(false);
  const [resolvingPin, setResolvingPin] = useState(false);
  const [locMessage, setLocMessage] = useState('');
  const [mapScope, setMapScope] = useState<'asia' | 'world'>('asia');
  const [detailInput, setDetailInput] = useState(value?.locationName || '');
  const svgRef = useRef<SVGSVGElement | null>(null);
  const debounceRef = useRef<number | null>(null);

  const { landPath, borderPaths } = useMemo(() => getWorldMapPaths(), []);

  useEffect(() => {
    setDetailInput(value?.locationName || '');
  }, [value?.locationName]);

  // Initial search suggestions when panel opens
  useEffect(() => {
    if (!open) return;
    if (results.length === 0 && !query.trim()) {
      townApi
        .searchPlaces('')
        .then((res) => setResults(res.results))
        .catch(() => {});
    }
  }, [open, query, results.length]);

  useEffect(() => {
    return () => {
      if (debounceRef.current) window.clearTimeout(debounceRef.current);
    };
  }, []);

  const quickCities = useMemo(() => {
    const seen = new Set<string>();
    const list: Array<{ city: string; lat: number; lng: number; fromResident: boolean }> = [];
    for (const r of residents) {
      const c = r.checkinCity?.trim();
      if (!c || seen.has(c) || !Number.isFinite(r.cityLat) || !Number.isFinite(r.cityLng)) continue;
      seen.add(c);
      list.push({ city: c, lat: r.cityLat, lng: r.cityLng, fromResident: true });
    }
    for (const cName of POPULAR_QUICK_CITIES) {
      if (seen.has(cName)) continue;
      const meta = TOWN_CONFIG.fallbackCities.find((fc) => fc.city === cName);
      if (meta) {
        seen.add(cName);
        list.push({ city: meta.city, lat: meta.cityLat, lng: meta.cityLng, fromResident: false });
      }
    }
    return list.slice(0, 10);
  }, [residents]);

  const runSearch = async (text: string) => {
    setSearching(true);
    setLocMessage('');
    try {
      const res = await townApi.searchPlaces(text);
      setResults(res.results);
    } catch {
      setResults([]);
      setLocMessage('地点搜索暂时不可用，你可以直接点击下方地图选点或自定义输入');
    } finally {
      setSearching(false);
    }
  };

  const handleQueryChange = (next: string) => {
    setQuery(next);
    if (debounceRef.current) window.clearTimeout(debounceRef.current);
    debounceRef.current = window.setTimeout(() => {
      runSearch(next);
    }, 300);
  };

  const handlePickResult = (item: PlaceSearchResult) => {
    const next: MemoryLocation = {
      locationName: item.fullLabel,
      locationCity: item.city,
      locationLat: item.lat,
      locationLng: item.lng,
    };
    onChange(next);
    setDetailInput(next.locationName);
    setLocMessage('');
  };

  const handleUseCustomText = () => {
    const trimmed = query.trim();
    if (!trimmed) return;
    const next: MemoryLocation = {
      locationName: trimmed.slice(0, 80),
      locationCity: value?.locationCity || trimmed.slice(0, 40),
      locationLat: value?.locationLat ?? null,
      locationLng: value?.locationLng ?? null,
    };
    onChange(next);
    setDetailInput(next.locationName);
    setLocMessage('已使用自定义地点名称');
  };

  const handleIpLocate = async () => {
    setLocLoading(true);
    setLocMessage('');
    try {
      const { location: loc } = await townApi.resolveLocationByIp();
      const next: MemoryLocation = {
        locationName: loc.city,
        locationCity: loc.city,
        locationLat: loc.cityLat,
        locationLng: loc.cityLng,
      };
      onChange(next);
      setDetailInput(next.locationName);
    } catch (err) {
      setLocMessage((err as Error).message || 'IP 识别失败，请尝试地图标点或搜索');
    } finally {
      setLocLoading(false);
    }
  };

  const handleBrowserLocate = async () => {
    setLocLoading(true);
    setLocMessage('');
    try {
      const { lat, lng } = await requestBrowserCoords();
      const { location: loc } = await townApi.resolveLocationByCoords(lat, lng);
      const next: MemoryLocation = {
        locationName: loc.city,
        locationCity: loc.city,
        locationLat: Math.round(lat * 100) / 100,
        locationLng: Math.round(lng * 100) / 100,
      };
      onChange(next);
      setDetailInput(next.locationName);
    } catch (err) {
      setLocMessage((err as Error).message || '未能获取浏览器定位，可点击地图直接标点');
    } finally {
      setLocLoading(false);
    }
  };

  const handleMapClick = async (e: React.MouseEvent<SVGSVGElement>) => {
    const svg = svgRef.current;
    if (!svg) return;
    let svgX = 0;
    let svgY = 0;

    const ctm = svg.getScreenCTM();
    if (ctm) {
      const pt = svg.createSVGPoint();
      pt.x = e.clientX;
      pt.y = e.clientY;
      const mapped = pt.matrixTransform(ctm.inverse());
      svgX = mapped.x;
      svgY = mapped.y;
    } else {
      const rect = svg.getBoundingClientRect();
      const vb = mapScope === 'asia' ? { x: 250, y: 30, w: 82, h: 42 } : { x: 0, y: 0, w: VIEW_W, h: VIEW_H };
      svgX = vb.x + ((e.clientX - rect.left) / Math.max(1, rect.width)) * vb.w;
      svgY = vb.y + ((e.clientY - rect.top) / Math.max(1, rect.height)) * vb.h;
    }

    const { lat, lng } = unprojectCoord(svgX, svgY);

    // Find nearest known city immediately as fallback before reverse-geocoding returns
    let nearest = TOWN_CONFIG.fallbackCities[0];
    let minD = Infinity;
    for (const c of TOWN_CONFIG.fallbackCities) {
      const d = haversineKm(lat, lng, c.cityLat, c.cityLng);
      if (d < minD) {
        minD = d;
        nearest = c;
      }
    }
    const immediateCity = minD < 260 ? nearest.city : '';
    const immediateLabel = immediateCity || `地图选点 (${lat.toFixed(1)}, ${lng.toFixed(1)})`;

    onChange({
      locationName: immediateLabel,
      locationCity: immediateCity || '地球某处',
      locationLat: lat,
      locationLng: lng,
    });
    setDetailInput(immediateLabel);
    setLocMessage('正在解析所选坐标附近的城市…');
    setResolvingPin(true);

    try {
      const { location: loc } = await townApi.resolveLocationByCoords(lat, lng);
      const city = loc.city || immediateCity || '地球某处';
      onChange({
        locationName: city,
        locationCity: city,
        locationLat: lat,
        locationLng: lng,
      });
      setDetailInput(city);
      setLocMessage('');
    } catch {
      setLocMessage(
        immediateCity
          ? `已标点至 ${immediateCity} 附近，可在下方补充具体地标`
          : '已标记坐标，可在下方输入具体地点名称'
      );
    } finally {
      setResolvingPin(false);
    }
  };

  const handleConfirmDetail = () => {
    const cleaned = detailInput.trim().slice(0, 80);
    if (cleaned) {
      onChange({
        locationName: cleaned,
        locationCity: value?.locationCity || cleaned.slice(0, 40),
        locationLat: value?.locationLat ?? null,
        locationLng: value?.locationLng ?? null,
      });
    }
    setOpen(false);
  };

  const activePin =
    value && value.locationLat !== null && value.locationLng !== null
      ? projectCoord(value.locationLng, value.locationLat)
      : null;

  const coordTag = value ? formatCoordTag(value.locationLat, value.locationLng) : '';
  const viewBox = mapScope === 'asia' ? '250 30 82 42' : `0 0 ${VIEW_W} ${VIEW_H}`;
  const pinScale = mapScope === 'asia' ? 0.52 : 1.05;

  return (
    <div className="memory-loc-wrap">
      {/* Compact trigger / selected pill row */}
      <div className="memory-loc-row">
        {value ? (
          <div className="memory-loc-selected">
            <span className="memory-loc-selected-main">
              <MapPin size={13} color="#F5A3BE" />
              <span className="memory-loc-selected-text">{value.locationName}</span>
              {coordTag && <span className="memory-loc-coords">{coordTag}</span>}
            </span>
            <div className="memory-loc-selected-actions">
              <button
                type="button"
                className="chip"
                style={{ padding: '3px 9px', fontSize: 11 }}
                onClick={() => setOpen((v) => !v)}
              >
                {open ? '收起地图' : '更改地址'}
              </button>
              <button
                type="button"
                className="memory-loc-clear"
                onClick={() => {
                  onChange(null);
                  setDetailInput('');
                  setLocMessage('');
                }}
                aria-label="清除地址"
                title="清除地址"
              >
                <X size={13} />
              </button>
            </div>
          </div>
        ) : (
          <button
            type="button"
            className={`memory-loc-trigger ${open ? 'is-open' : ''}`}
            onClick={() => setOpen((v) => !v)}
          >
            <MapPin size={14} color="#6ED3D8" />
            <span>选择回忆发生地址 / 地图标点（选填）</span>
            <span className="memory-loc-trigger-hint">{open ? '点击收起' : '搜索 · 定位 · 点选'}</span>
          </button>
        )}
      </div>

      {/* Expandable location picker panel */}
      {open && (
        <div className="memory-loc-panel">
          {/* 1. Search bar */}
          <div className="memory-loc-search-row">
            <div className="memory-loc-search-input-wrap">
              <Search size={14} color="rgba(221, 233, 245, 0.55)" />
              <input
                className="memory-loc-search-input"
                placeholder="搜索城市、景点、餐厅或任意地标，如：西湖、外滩、浅草寺…"
                value={query}
                onChange={(e) => handleQueryChange(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    runSearch(query);
                  }
                }}
              />
              {searching && <Loader2 size={13} className="spin-icon" color="#F6D07A" />}
            </div>
            <button
              type="button"
              className="btn btn-ghost"
              style={{ padding: '7px 12px', fontSize: 12, whiteSpace: 'nowrap' }}
              onClick={() => runSearch(query)}
              disabled={searching}
            >
              搜索
            </button>
          </div>

          {/* Search candidate results */}
          {(results.length > 0 || query.trim()) && (
            <div className="memory-loc-results">
              {results.map((item, idx) => (
                <button
                  key={`${item.fullLabel}-${idx}`}
                  type="button"
                  className="memory-loc-result-item"
                  onClick={() => handlePickResult(item)}
                >
                  <span className="memory-loc-result-left">
                    <MapPin size={12} color="#F5A3BE" />
                    <span className="memory-loc-result-name">{item.name}</span>
                    <span className="memory-loc-result-sub">
                      {item.country && item.country !== item.city ? `${item.country} · ${item.city}` : item.city}
                    </span>
                  </span>
                  <span className="memory-loc-result-cta">选择</span>
                </button>
              ))}
              {query.trim() && (
                <button
                  type="button"
                  className="memory-loc-result-item is-custom"
                  onClick={handleUseCustomText}
                >
                  <span className="memory-loc-result-left">
                    <Check size={12} color="#6ED3D8" />
                    <span className="memory-loc-result-name">直接记作「{query.trim()}」</span>
                  </span>
                  <span className="memory-loc-result-cta">使用</span>
                </button>
              )}
            </div>
          )}

          {/* 2. Quick locate actions + resident/popular city chips */}
          <div className="memory-loc-quick-row">
            <button
              type="button"
              className="chip"
              style={{ padding: '4px 10px', fontSize: 11.5 }}
              disabled={locLoading}
              onClick={handleIpLocate}
            >
              <Compass size={12} />
              IP 识别当前城市
            </button>
            <button
              type="button"
              className="chip"
              style={{ padding: '4px 10px', fontSize: 11.5 }}
              disabled={locLoading}
              onClick={handleBrowserLocate}
            >
              <Navigation size={12} />
              浏览器精确定位
            </button>
            {locLoading && <Loader2 size={13} className="spin-icon" color="#6ED3D8" />}
          </div>

          <div className="memory-loc-city-chips">
            {quickCities.map((c) => {
              const isSelected = value?.locationCity === c.city;
              return (
                <button
                  key={c.city}
                  type="button"
                  className={`chip ${isSelected ? 'is-selected' : ''}`}
                  style={{ padding: '3px 9px', fontSize: 11 }}
                  onClick={() => {
                    const next: MemoryLocation = {
                      locationName: c.city,
                      locationCity: c.city,
                      locationLat: c.lat,
                      locationLng: c.lng,
                    };
                    onChange(next);
                    setDetailInput(next.locationName);
                    setLocMessage('');
                  }}
                >
                  {c.city}
                </button>
              );
            })}
          </div>

          {/* 3. Interactive clickable Asia / World SVG map */}
          <div className="memory-loc-map-wrap">
            <div className="memory-loc-map-head">
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5, fontSize: 11.5, color: '#B7F0F3' }}>
                <Globe2 size={12} />
                点击地图任意位置即可标点
                {resolvingPin && <Loader2 size={11} className="spin-icon" />}
              </span>
              <div style={{ display: 'inline-flex', gap: 5 }}>
                <button
                  type="button"
                  className={`chip ${mapScope === 'asia' ? 'is-selected' : ''}`}
                  style={{ padding: '2px 8px', fontSize: 10.5 }}
                  onClick={() => setMapScope('asia')}
                >
                  亚洲聚焦
                </button>
                <button
                  type="button"
                  className={`chip ${mapScope === 'world' ? 'is-selected' : ''}`}
                  style={{ padding: '2px 8px', fontSize: 10.5 }}
                  onClick={() => setMapScope('world')}
                >
                  全球视图
                </button>
              </div>
            </div>
            <svg
              ref={svgRef}
              viewBox={viewBox}
              className="memory-loc-map-svg"
              onClick={handleMapClick}
              role="img"
              aria-label="点击地图选择回忆位置"
            >
              <g stroke="rgba(142,164,188,0.1)" strokeWidth={mapScope === 'asia' ? 0.2 : 0.35}>
                <line x1="0" y1={LAT_MAX - 60} x2={VIEW_W} y2={LAT_MAX - 60} />
                <line x1="0" y1={LAT_MAX - 30} x2={VIEW_W} y2={LAT_MAX - 30} />
                <line x1="0" y1={LAT_MAX} x2={VIEW_W} y2={LAT_MAX} />
                <line x1="0" y1={LAT_MAX + 30} x2={VIEW_W} y2={LAT_MAX + 30} />
                <line x1="90" y1="0" x2="90" y2={VIEW_H} />
                <line x1="180" y1="0" x2="180" y2={VIEW_H} />
                <line x1="270" y1="0" x2="270" y2={VIEW_H} />
              </g>
              <path
                d={landPath}
                fill="#193452"
                stroke="rgba(110,211,216,0.45)"
                strokeWidth={mapScope === 'asia' ? 0.25 : 0.45}
              />
              <g
                fill="none"
                stroke="rgba(110,211,216,0.16)"
                strokeWidth={mapScope === 'asia' ? 0.16 : 0.28}
              >
                {borderPaths.map((d, i) => (
                  <path key={i} d={d} />
                ))}
              </g>
              {/* Faint resident city dots for reference */}
              {residents.map((r) => {
                if (!Number.isFinite(r.cityLat) || !Number.isFinite(r.cityLng)) return null;
                const [rx, ry] = projectCoord(r.cityLng, r.cityLat);
                return (
                  <circle
                    key={r.id}
                    cx={rx}
                    cy={ry}
                    r={1.6 * pinScale}
                    fill="rgba(246,208,122,0.52)"
                  />
                );
              })}
              {/* Selected memory landmark rose-gold diamond pin */}
              {activePin && (
                <g transform={`translate(${activePin[0]}, ${activePin[1]})`}>
                  <circle r={5.4 * pinScale} fill="rgba(245,163,190,0.28)" />
                  <circle r={3.1 * pinScale} fill="rgba(245,163,190,0.45)" />
                  <polygon
                    points={`0,${-2.9 * pinScale} ${2.4 * pinScale},0 0,${2.9 * pinScale} ${-2.4 * pinScale},0`}
                    fill="#F5A3BE"
                    stroke="#FFF8EE"
                    strokeWidth={0.75 * pinScale}
                  />
                </g>
              )}
            </svg>
          </div>

          {locMessage && <div className="memory-loc-msg">{locMessage}</div>}

          {/* 4. Final editable display name + confirm */}
          <div className="memory-loc-confirm-row">
            <input
              className="input"
              style={{ padding: '7px 11px', fontSize: 12.5 }}
              maxLength={80}
              placeholder="可补充具体地点备注（例如：杭州市 · 西湖苏堤野餐）"
              value={detailInput}
              onChange={(e) => {
                setDetailInput(e.target.value);
                if (value) {
                  onChange({ ...value, locationName: e.target.value.slice(0, 80) });
                }
              }}
            />
            <button
              type="button"
              className="btn btn-gold"
              style={{ padding: '7px 14px', fontSize: 12, whiteSpace: 'nowrap' }}
              onClick={handleConfirmDetail}
            >
              <Check size={13} />
              确认地址
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

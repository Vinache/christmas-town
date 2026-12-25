import { feature } from 'topojson-client';
import type { GeometryCollection, Topology } from 'topojson-specification';
import type { Geometry, Position } from 'geojson';
import landAtlas from 'world-atlas/land-110m.json';
import {
  TOWN_CONFIG,
  getCourtyardDecorMeta,
  getHouseStyleMeta,
  getTreeStage,
  haversineKm,
} from '../config/townConfig';
import type { Resident, TownSnapshot, TreeMessage } from '../types/town';
import { collectGalaxyPhotos } from './galaxyPhotos';

function wrapTextLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  maxLines: number
): string[] {
  const chars = Array.from(text);
  const lines: string[] = [];
  let line = '';

  for (const ch of chars) {
    if (ch === '\n') {
      lines.push(line);
      line = '';
      if (lines.length >= maxLines) break;
      continue;
    }
    const test = line + ch;
    if (ctx.measureText(test).width > maxWidth && line.length > 0) {
      lines.push(line);
      line = ch;
      if (lines.length >= maxLines) {
        let last = lines[maxLines - 1];
        while (last.length > 1 && ctx.measureText(`${last}…`).width > maxWidth) {
          last = last.slice(0, -1);
        }
        lines[maxLines - 1] = `${last}…`;
        return lines;
      }
    } else {
      line = test;
    }
  }
  if (line.length > 0 && lines.length < maxLines) {
    lines.push(line);
  }
  return lines.length > 0 ? lines : [''];
}

function loadImageSafe(src: string | null | undefined): Promise<HTMLImageElement | null> {
  if (!src) return Promise.resolve(null);
  return new Promise((resolve) => {
    const img = new Image();
    if (!src.startsWith('data:')) {
      img.crossOrigin = 'anonymous';
    }
    const timer = window.setTimeout(() => resolve(null), 5000);
    img.onload = () => {
      window.clearTimeout(timer);
      resolve(img);
    };
    img.onerror = () => {
      window.clearTimeout(timer);
      resolve(null);
    };
    img.src = src;
  });
}

function drawCoverImage(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  dx: number,
  dy: number,
  dw: number,
  dh: number
) {
  const scale = Math.max(dw / img.width, dh / img.height);
  const sw = dw / scale;
  const sh = dh / scale;
  const sx = (img.width - sw) / 2;
  const sy = (img.height - sh) / 2;
  ctx.drawImage(img, sx, sy, sw, sh, dx, dy, dw, dh);
}

const MONOGRAM_BG = ['#5C323B', '#254C4B', '#3E4166', '#694A33', '#2E4B63', '#5E3D58'];

function drawMonogramAvatar(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  radius: number,
  nickname: string,
  index: number
) {
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, radius, 0, Math.PI * 2);
  ctx.fillStyle = MONOGRAM_BG[index % MONOGRAM_BG.length];
  ctx.fill();
  ctx.restore();

  const ch = Array.from(nickname.trim() || '友')[0];
  ctx.fillStyle = '#FCE9B8';
  ctx.font = '600 26px "Noto Serif SC", serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(ch, cx, cy + 1);
  ctx.textBaseline = 'alphabetic';
}

// Natural Earth land coastlines renderer (antimeridian-safe, omitting Antarctica)
function drawWorldFootprintMap(
  ctx: CanvasRenderingContext2D,
  mx: number,
  my: number,
  mw: number,
  mh: number,
  residents: Resident[],
  memories: TownSnapshot['memories'] = []
) {
  const LAT_MAX = 84;
  const LAT_MIN = -58;
  const project = (lng: number, lat: number): [number, number] => {
    const cLat = Math.max(LAT_MIN, Math.min(LAT_MAX, lat));
    return [
      mx + ((lng + 180) / 360) * mw,
      my + ((LAT_MAX - cLat) / (LAT_MAX - LAT_MIN)) * mh,
    ];
  };

  ctx.save();
  ctx.beginPath();
  ctx.roundRect(mx, my, mw, mh, 14);
  ctx.clip();

  const mapBg = ctx.createRadialGradient(mx + mw / 2, my + mh / 2, 20, mx + mw / 2, my + mh / 2, mw * 0.72);
  mapBg.addColorStop(0, '#132742');
  mapBg.addColorStop(1, '#081120');
  ctx.fillStyle = mapBg;
  ctx.fillRect(mx, my, mw, mh);

  // Graticules
  ctx.strokeStyle = 'rgba(142, 164, 188, 0.12)';
  ctx.lineWidth = 1;
  for (let lat = -30; lat <= 60; lat += 30) {
    const [, py] = project(0, lat);
    ctx.beginPath();
    ctx.moveTo(mx, py);
    ctx.lineTo(mx + mw, py);
    ctx.stroke();
  }
  for (let lng = -120; lng <= 120; lng += 60) {
    const [px] = project(lng, 0);
    ctx.beginPath();
    ctx.moveTo(px, my);
    ctx.lineTo(px, my + mh);
    ctx.stroke();
  }

  // Real coastlines from Natural Earth 110m
  const landTopo = landAtlas as unknown as Topology<{ land: GeometryCollection }>;
  const landGeo = feature(landTopo, landTopo.objects.land);
  ctx.fillStyle = '#1B3A5C';
  ctx.strokeStyle = 'rgba(110, 211, 216, 0.44)';
  ctx.lineWidth = 0.85;

  const drawRing = (ring: Position[]) => {
    if (ring.length < 2) return;
    let started = false;
    let prevLng = ring[0][0];
    for (let i = 0; i < ring.length; i++) {
      const [lng, lat] = ring[i];
      if (lat < -60 && !started) continue;
      const [px, py] = project(lng, lat);
      if (!started || Math.abs(lng - prevLng) > 180) {
        if (started) ctx.closePath();
        ctx.moveTo(px, py);
        started = true;
      } else {
        ctx.lineTo(px, py);
      }
      prevLng = lng;
    }
    if (started) ctx.closePath();
  };

  const drawGeom = (geom: Geometry | null) => {
    if (!geom) return;
    if (geom.type === 'Polygon') {
      geom.coordinates.forEach(drawRing);
    } else if (geom.type === 'MultiPolygon') {
      geom.coordinates.forEach((poly) => poly.forEach(drawRing));
    }
  };

  ctx.beginPath();
  landGeo.features.forEach((f) => drawGeom(f.geometry));
  ctx.fill();
  ctx.stroke();

  // Plot residents & starlight arcs
  const pins = residents.map((r) => {
    const [x, y] = project(r.cityLng, r.cityLat);
    return { r, x, y };
  });

  if (pins.length >= 2) {
    const anchor = pins[0];
    ctx.save();
    ctx.strokeStyle = 'rgba(246, 208, 122, 0.5)';
    ctx.lineWidth = 1.1;
    ctx.setLineDash([4, 4]);
    for (let i = 1; i < pins.length; i++) {
      const t = pins[i];
      if (Math.hypot(t.x - anchor.x, t.y - anchor.y) < 4) continue;
      const cx = (anchor.x + t.x) / 2;
      const cy = Math.max(my + 8, (anchor.y + t.y) / 2 - Math.min(34, Math.abs(t.x - anchor.x) * 0.16));
      ctx.beginPath();
      ctx.moveTo(anchor.x, anchor.y);
      ctx.quadraticCurveTo(cx, cy, t.x, t.y);
      ctx.stroke();
    }
    ctx.restore();
  }

  pins.forEach((p) => {
    ctx.fillStyle = 'rgba(246, 208, 122, 0.26)';
    ctx.beginPath();
    ctx.arc(p.x, p.y, 7.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#FCE9B8';
    ctx.strokeStyle = '#A83846';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.arc(p.x, p.y, 3.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  });

  // Rose-gold diamond pins for shared memory landmarks
  memories.forEach((m) => {
    if (
      typeof m.locationLat !== 'number' ||
      !Number.isFinite(m.locationLat) ||
      typeof m.locationLng !== 'number' ||
      !Number.isFinite(m.locationLng)
    ) {
      return;
    }
    const [mxPin, myPin] = project(m.locationLng, m.locationLat);
    ctx.fillStyle = 'rgba(245, 163, 190, 0.28)';
    ctx.beginPath();
    ctx.arc(mxPin, myPin, 6.5, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#F5A3BE';
    ctx.strokeStyle = '#FFF8EE';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(mxPin, myPin - 4.2);
    ctx.lineTo(mxPin + 3.4, myPin);
    ctx.lineTo(mxPin, myPin + 4.2);
    ctx.lineTo(mxPin - 3.4, myPin);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  });

  ctx.restore();

  ctx.strokeStyle = 'rgba(110, 211, 216, 0.34)';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.roundRect(mx, my, mw, mh, 14);
  ctx.stroke();
}

function stickerLabel(id: string): string {
  return TOWN_CONFIG.reactionStickers.find((s) => s.id === id)?.label ?? id;
}

function computeFunAwards(snapshot: TownSnapshot): Array<{ badge: string; title: string; detail: string; accent: string }> {
  const { residents, visits, treeMessages, gifts } = snapshot;

  // 1. Most visited house & total warm interactions
  const visitByHouse = new Map<string, number>();
  visits.forEach((v) => {
    visitByHouse.set(v.houseResidentId, (visitByHouse.get(v.houseResidentId) || 0) + v.visitCount);
  });
  let topHostName = '';
  let topHostCount = 0;
  residents.forEach((r) => {
    const cnt = visitByHouse.get(r.id) || 0;
    if (cnt > topHostCount) {
      topHostCount = cnt;
      topHostName = r.nickname;
    }
  });
  const sweptCount = residents.filter((r) => r.doorstepState?.snowSweptAt).length;
  const firewoodCount = residents.filter((r) => r.doorstepState?.firewoodAddedAt).length;
  const footprintHouses = residents.filter((r) => r.doorstepState?.footprintsAt || (r.doorstepState?.footprintCoords?.length || 0) > 0).length;
  const mailTotal = residents.reduce((sum, r) => sum + (r.doorstepState?.mailboxNotes?.length || 0), 0);

  const warmDetail = topHostCount > 0
    ? `「${topHostName}」的小屋最热闹（${topHostCount}次串门）· 扫雪${sweptCount} / 添柴${firewoodCount} / 脚印${footprintHouses} / 信箱便签${mailTotal}`
    : `已完成 扫雪${sweptCount} / 添柴${firewoodCount} / 脚印${footprintHouses} / 信箱便签${mailTotal}，欢迎继续互访！`;

  // 2. Tree gifts highlight
  const decorGift = gifts.find((g) => g.giftType === 'courtyard_decor' && g.payload.decorType && g.openedAt);
  const sealedPoolCount = gifts.filter((g) => !g.recipientId && !g.openedAt).length;
  const giftDetail = decorGift && decorGift.payload.decorType
    ? `${decorGift.isAnonymous && !decorGift.guessResult ? '神秘圣诞老人' : decorGift.senderName} → ${decorGift.claimedByName || decorGift.recipientName || '朋友'}「${getCourtyardDecorMeta(decorGift.payload.decorType).label}」${sealedPoolCount > 0 ? ` · 另有${sealedPoolCount}份盲盒待开奖` : ''}`
    : sealedPoolCount > 0
    ? `公共奖池已封存 ${sealedPoolCount} 份神秘盲盒，等待镇长一键揭晓惊喜！`
    : gifts.length > 0
    ? `圣诞树下已聚集 ${gifts.length} 份暖心圣诞礼盒，快去看看有没有你的那份！`
    : '树下礼盒角虚位以待，快来放第一份特权券或盲盒礼物吧！';

  // 3. Most reacted tree message
  let bestMsg: TreeMessage | null = null;
  let bestScore = 0;
  let topSticker = '';
  let topStickerCount = 0;
  treeMessages
    .filter((m) => !m.unlockAt || new Date(m.unlockAt).getTime() <= Date.now())
    .forEach((m) => {
      const entries = Object.entries(m.reactions || {});
      const score = entries.reduce((s, [, c]) => s + c, 0);
      if (score > bestScore) {
        bestScore = score;
        bestMsg = m;
        entries.sort((a, b) => b[1] - a[1]);
        if (entries[0]) {
          topSticker = stickerLabel(entries[0][0]);
          topStickerCount = entries[0][1];
        }
      }
    });
  const msgDetail = bestMsg
    ? `「${(bestMsg as TreeMessage).authorName}」的留言收获 ${bestScore} 个贴纸${topSticker ? `（${topSticker} ×${topStickerCount}）` : ''}：${(bestMsg as TreeMessage).content.slice(0, 26)}${(bestMsg as TreeMessage).content.length > 26 ? '…' : ''}`
    : `树上共挂起 ${treeMessages.length} 颗回忆挂球，摇一摇圣诞树就能抽盲盒！`;

  // 4. Farthest friend & favorite style
  let farName = '';
  let farCity = '';
  let farKm = 0;
  if (residents.length >= 2) {
    const anchor = residents[0];
    for (let i = 1; i < residents.length; i++) {
      const d = haversineKm(anchor.cityLat, anchor.cityLng, residents[i].cityLat, residents[i].cityLng);
      if (d > farKm) {
        farKm = d;
        farName = residents[i].nickname;
        farCity = residents[i].checkinCity;
      }
    }
  }
  const styleCounts = new Map<string, number>();
  residents.forEach((r) => styleCounts.set(r.houseStyle, (styleCounts.get(r.houseStyle) || 0) + 1));
  let topStyleLabel = '';
  let topStyleNum = 0;
  styleCounts.forEach((cnt, sId) => {
    if (cnt > topStyleNum) {
      topStyleNum = cnt;
      topStyleLabel = getHouseStyleMeta(sId as Resident['houseStyle']).shortTag;
    }
  });
  const geoDetail = farKm > 0
    ? `最远赴约：${farName}（${farCity}，距镇长约 ${farKm.toLocaleString()} km）${topStyleLabel ? ` · 最受欢迎风格「${topStyleLabel}」` : ''}`
    : residents.length === 1
    ? `当前已有 ${residents[0].nickname}（${residents[0].checkinCity}）入住「${topStyleLabel}」，期待更多朋友跨城汇聚！`
    : '等待第一位跨城好友点亮圣诞小镇的世界地图！';

  return [
    { badge: '邻里热度榜', title: '最热闹屋檐 & 暖心互动', detail: warmDetail, accent: '#6ED3D8' },
    { badge: '树下礼物角', title: '奇趣礼盒与交换进度', detail: giftDetail, accent: '#F5A3BE' },
    { badge: '树洞人气王', title: '最受好评的回忆挂球', detail: msgDetail, accent: '#F6D07A' },
    { badge: '跨越山海', title: '最远赴约 & 建筑偏爱', detail: geoDetail, accent: '#9EE6C8' },
  ];
}

export async function generateMemorialPoster(
  snapshot: TownSnapshot,
  sceneDataUrl: string | null
): Promise<string> {
  const W = 1080;
  const padX = 84;
  const contentW = W - padX * 2; // 912

  const residents = snapshot.residents.slice(0, 20);
  const wallPhotos = collectGalaxyPhotos(snapshot);
  const quotes = snapshot.treeMessages
    .filter((m) => !m.unlockAt || new Date(m.unlockAt).getTime() <= Date.now())
    .slice(0, 6);

  // Preload all images in parallel
  const [sceneImg, avatarImgs, wallImgs] = await Promise.all([
    loadImageSafe(sceneDataUrl),
    Promise.all(residents.map((r) => loadImageSafe(r.avatarUrl || r.photoUrl))),
    Promise.all(wallPhotos.map((p) => loadImageSafe(p.imageUrl))),
  ]);

  // Compute exact dynamic height so every section breathes cleanly
  const headerBottomY = 236;
  const sceneY = headerBottomY + 26;
  const sceneH = 440;

  const mapHeadingY = sceneY + sceneH + 54;
  const mapY = mapHeadingY + 22;
  const mapH = 224;

  const residentsHeadingY = mapY + mapH + 54;
  const cardH = residents.length > 12 ? 108 : 118;
  const cardGap = residents.length > 12 ? 10 : 13;
  const listStartY = residentsHeadingY + 24;
  const listH = residents.length > 0 ? residents.length * (cardH + cardGap) - cardGap : 84;

  const awardsHeadingY = listStartY + listH + 54;
  const awardsY = awardsHeadingY + 22;
  const awardCardH = 112;
  const awardGap = 14;
  const awardsH = awardCardH * 2 + awardGap;

  let cursorY = awardsY + awardsH;

  const memoriesHeadingY = cursorY + 54;
  const memoriesY = memoriesHeadingY + 22;
  const wallCols = wallPhotos.length > 24 ? 4 : Math.max(1, Math.min(3, wallPhotos.length));
  const pGapX = wallCols === 4 ? 18 : 24;
  const pGapY = wallCols === 4 ? 20 : 24;
  const pW =
    wallCols === 4
      ? Math.floor((contentW - pGapX * 3) / 4)
      : Math.min(288, Math.floor((contentW - pGapX * (wallCols - 1)) / wallCols));
  const polaroidH = wallCols === 4 ? 236 : 290;
  const wallRows = wallPhotos.length > 0 ? Math.ceil(wallPhotos.length / wallCols) : 0;
  const wallTotalH = wallRows > 0 ? wallRows * polaroidH + (wallRows - 1) * pGapY : 0;
  if (wallPhotos.length > 0) {
    cursorY = memoriesY + wallTotalH;
  }

  const treeHeadingY = cursorY + 52;
  const treeLineH = 52;
  if (quotes.length > 0) {
    cursorY = treeHeadingY + 26 + quotes.length * treeLineH;
  }

  const H = Math.max(1520, cursorY + 112);

  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('浏览器不支持海报绘制');

  // Deep winter storybook gradient background
  const bg = ctx.createLinearGradient(0, 0, 0, H);
  bg.addColorStop(0, '#070C19');
  bg.addColorStop(0.45, '#101C34');
  bg.addColorStop(1, '#091122');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  // Subtle gold double frame
  ctx.strokeStyle = 'rgba(246, 208, 122, 0.45)';
  ctx.lineWidth = 2;
  ctx.strokeRect(36, 36, W - 72, H - 72);
  ctx.strokeStyle = 'rgba(246, 208, 122, 0.16)';
  ctx.lineWidth = 1;
  ctx.strokeRect(48, 48, W - 96, H - 96);

  // 1. Header
  ctx.textAlign = 'center';
  ctx.fillStyle = '#FCE9B8';
  ctx.font = 'italic 36px "Cormorant Garamond", Georgia, serif';
  ctx.fillText('Merry Christmas · 2026', W / 2, 110);

  ctx.fillStyle = '#FFF8EE';
  ctx.font = '600 50px "Noto Serif SC", serif';
  ctx.fillText(`${snapshot.town.name} · 年度纪念总图`, W / 2, 176);

  const stage = getTreeStage(snapshot.residents.length);
  ctx.fillStyle = 'rgba(221, 233, 245, 0.86)';
  ctx.font = '400 20px "Noto Sans SC", sans-serif';
  ctx.fillText(
    `来自 ${snapshot.geoStats.uniqueCities} 座城市的 ${snapshot.residents.length} 位朋友 · 跨越 ${snapshot.geoStats.totalSpanKm.toLocaleString()} 公里相聚 · ${stage.name}`,
    W / 2,
    220
  );

  // 3D Town Panorama
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(padX, sceneY, contentW, sceneH, 16);
  ctx.clip();
  if (sceneImg) {
    drawCoverImage(ctx, sceneImg, padX, sceneY, contentW, sceneH);
  } else {
    const fb = ctx.createLinearGradient(padX, sceneY, padX, sceneY + sceneH);
    fb.addColorStop(0, '#0E1930');
    fb.addColorStop(1, '#1E3554');
    ctx.fillStyle = fb;
    ctx.fillRect(padX, sceneY, contentW, sceneH);
  }
  ctx.restore();
  ctx.strokeStyle = 'rgba(246, 208, 122, 0.5)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(padX, sceneY, contentW, sceneH, 16);
  ctx.stroke();

  // 2. Real World Footprint Map + 2x2 Town Stats
  ctx.textAlign = 'left';
  ctx.fillStyle = '#F6D07A';
  ctx.font = '600 25px "Noto Serif SC", serif';
  ctx.fillText('跨越山海 · 我们的世界足迹与小镇实况', padX, mapHeadingY);

  const mapW = 540;
  drawWorldFootprintMap(ctx, padX, mapY, mapW, mapH, snapshot.residents, snapshot.memories);

  const totalVisits = snapshot.visits.reduce((s, v) => s + v.visitCount, 0);
  const totalActions =
    snapshot.residents.filter((r) => r.doorstepState?.snowSweptAt).length +
    snapshot.residents.filter((r) => r.doorstepState?.firewoodAddedAt).length +
    snapshot.residents.filter((r) => r.doorstepState?.footprintsAt || (r.doorstepState?.footprintCoords?.length || 0) > 0).length +
    snapshot.residents.reduce((s, r) => s + (r.doorstepState?.mailboxNotes?.length || 0), 0);

  const statsX = padX + mapW + 20;
  const statGap = 12;
  const statW = (contentW - mapW - 20 - statGap) / 2; // ~170
  const statH = (mapH - statGap) / 2; // ~106

  const statItems = [
    { label: '已安家好友', value: `${snapshot.residents.length} 位`, sub: stage.name },
    { label: '跨越城市', value: `${snapshot.geoStats.uniqueCities} 城`, sub: `${snapshot.geoStats.totalSpanKm.toLocaleString()} km` },
    { label: '串门与暖心互动', value: `${totalVisits + totalActions}`, sub: `串门${totalVisits} · 互动${totalActions}` },
    { label: '挂球与礼盒', value: `${snapshot.treeMessages.length + snapshot.gifts.length}`, sub: `挂球${snapshot.treeMessages.length} · 礼盒${snapshot.gifts.length}` },
  ];

  statItems.forEach((st, i) => {
    const col = i % 2;
    const row = Math.floor(i / 2);
    const x = statsX + col * (statW + statGap);
    const y = mapY + row * (statH + statGap);
    ctx.fillStyle = 'rgba(255, 248, 238, 0.06)';
    ctx.strokeStyle = 'rgba(246, 208, 122, 0.24)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.roundRect(x, y, statW, statH, 12);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = 'rgba(201, 216, 232, 0.8)';
    ctx.font = '400 13.5px "Noto Sans SC", sans-serif';
    ctx.fillText(st.label, x + 14, y + 28);

    ctx.fillStyle = '#FCE9B8';
    ctx.font = '700 28px "Noto Serif SC", serif';
    ctx.fillText(st.value, x + 14, y + 66);

    ctx.fillStyle = 'rgba(158, 230, 200, 0.85)';
    ctx.font = '400 12.5px "Noto Sans SC", sans-serif';
    ctx.fillText(wrapTextLines(ctx, st.sub, statW - 24, 1)[0], x + 14, y + 90);
  });

  // 3. Residents: Left = Avatar + Name | Right = 留下的话
  ctx.textAlign = 'left';
  ctx.fillStyle = '#F6D07A';
  ctx.font = '600 25px "Noto Serif SC", serif';
  ctx.fillText('小镇居民与留下的话', padX, residentsHeadingY);

  if (residents.length === 0) {
    ctx.fillStyle = 'rgba(221, 233, 245, 0.72)';
    ctx.font = '400 20px "Noto Sans SC", sans-serif';
    ctx.fillText('还没有居民入住，等待第一位点灯人留下一句话。', padX, listStartY + 46);
  } else {
    const leftZoneW = 286;
    const avatarRadius = residents.length > 12 ? 28 : 31;
    const rightX = padX + leftZoneW + 26;
    const rightW = contentW - leftZoneW - 50;

    residents.forEach((r, idx) => {
      const y = listStartY + idx * (cardH + cardGap);
      const cy = y + cardH / 2;

      ctx.fillStyle = 'rgba(255, 248, 238, 0.065)';
      ctx.strokeStyle = 'rgba(246, 208, 122, 0.22)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.roundRect(padX, y, contentW, cardH, 14);
      ctx.fill();
      ctx.stroke();

      const avatarCx = padX + 24 + avatarRadius;
      const avatarImg = avatarImgs[idx];
      let drewPhoto = false;
      if (avatarImg) {
        try {
          ctx.save();
          ctx.beginPath();
          ctx.arc(avatarCx, cy, avatarRadius, 0, Math.PI * 2);
          ctx.closePath();
          ctx.clip();
          drawCoverImage(
            ctx,
            avatarImg,
            avatarCx - avatarRadius,
            cy - avatarRadius,
            avatarRadius * 2,
            avatarRadius * 2
          );
          ctx.restore();
          drewPhoto = true;
        } catch {
          drewPhoto = false;
        }
      }
      if (!drewPhoto) {
        drawMonogramAvatar(ctx, avatarCx, cy, avatarRadius, r.nickname, idx);
      }

      ctx.strokeStyle = 'rgba(246, 208, 122, 0.68)';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.arc(avatarCx, cy, avatarRadius, 0, Math.PI * 2);
      ctx.stroke();

      const nameX = avatarCx + avatarRadius + 16;
      const nameMaxW = padX + leftZoneW - nameX - 12;
      const hasRealName = Boolean(r.realName && r.realName.trim());
      ctx.fillStyle = '#FFF8EE';
      ctx.font = '600 21px "Noto Sans SC", sans-serif';
      ctx.fillText(
        wrapTextLines(ctx, r.nickname, nameMaxW, 1)[0],
        nameX,
        hasRealName ? cy - 16 : cy - 4
      );

      if (hasRealName) {
        ctx.fillStyle = '#9DD6DA';
        ctx.font = '500 14.5px "Noto Sans SC", sans-serif';
        ctx.fillText(wrapTextLines(ctx, r.realName.trim(), nameMaxW, 1)[0], nameX, cy + 7);
      }

      ctx.fillStyle = 'rgba(252, 233, 184, 0.76)';
      ctx.font = '400 13.5px "Noto Sans SC", sans-serif';
      const meta = `${getHouseStyleMeta(r.houseStyle).shortTag} · ${r.checkinCity}`;
      ctx.fillText(
        wrapTextLines(ctx, meta, nameMaxW, 1)[0],
        nameX,
        hasRealName ? cy + 28 : cy + 21
      );

      ctx.strokeStyle = 'rgba(246, 208, 122, 0.22)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(padX + leftZoneW, y + 20);
      ctx.lineTo(padX + leftZoneW, y + cardH - 20);
      ctx.stroke();

      const quoteText = (r.posterQuote || r.bioMessage || '圣诞快乐，愿我们常相聚。').trim();
      ctx.fillStyle = '#FCE9B8';
      ctx.font = '400 20px "Noto Serif SC", serif';
      const lines = wrapTextLines(ctx, `「${quoteText}」`, rightW, 3);
      const lineH = 26;
      const startTextY = cy - (lines.length * lineH) / 2 + 20;
      lines.forEach((ln, li) => {
        ctx.fillText(ln, rightX, startTextY + li * lineH);
      });
    });
  }

  // 4. Fun Awards & Highlights (2x2 grid)
  ctx.textAlign = 'left';
  ctx.fillStyle = '#F6D07A';
  ctx.font = '600 25px "Noto Serif SC", serif';
  ctx.fillText('小镇趣味颁赏 · 年度高光时刻', padX, awardsHeadingY);

  const awards = computeFunAwards(snapshot);
  const awW = (contentW - awardGap) / 2;
  awards.forEach((aw, i) => {
    const col = i % 2;
    const row = Math.floor(i / 2);
    const x = padX + col * (awW + awardGap);
    const y = awardsY + row * (awardCardH + awardGap);

    ctx.fillStyle = 'rgba(255, 248, 238, 0.055)';
    ctx.strokeStyle = 'rgba(246, 208, 122, 0.22)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.roundRect(x, y, awW, awardCardH, 13);
    ctx.fill();
    ctx.stroke();

    // Small pill badge
    ctx.font = '500 12.5px "Noto Sans SC", sans-serif';
    const bw = ctx.measureText(aw.badge).width + 18;
    ctx.fillStyle = 'rgba(11, 18, 34, 0.72)';
    ctx.strokeStyle = aw.accent;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.roundRect(x + 16, y + 14, bw, 24, 12);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = aw.accent;
    ctx.fillText(aw.badge, x + 25, y + 30.5);

    ctx.fillStyle = '#FFF8EE';
    ctx.font = '600 17px "Noto Serif SC", serif';
    ctx.fillText(aw.title, x + 16 + bw + 10, y + 32);

    ctx.fillStyle = 'rgba(221, 233, 245, 0.9)';
    ctx.font = '400 14.5px "Noto Sans SC", sans-serif';
    const dLines = wrapTextLines(ctx, aw.detail, awW - 32, 2);
    dLines.forEach((ln, li) => {
      ctx.fillText(ln, x + 16, y + 66 + li * 22);
    });
  });

  // 5. Full Memory Galaxy Polaroid Photo Wall (all photos in 回忆星河)
  if (wallPhotos.length > 0) {
    ctx.textAlign = 'left';
    ctx.fillStyle = '#F6D07A';
    ctx.font = '600 25px "Noto Serif SC", serif';
    ctx.fillText(`回忆星河照片墙 · 共 ${wallPhotos.length} 张`, padX, memoriesHeadingY);

    ctx.textAlign = 'right';
    ctx.fillStyle = 'rgba(221, 233, 245, 0.7)';
    ctx.font = '400 13.5px "Noto Sans SC", sans-serif';
    ctx.fillText('共同回忆墙 · 居民拍立得 · 树上挂球附图', W - padX, memoriesHeadingY);
    ctx.textAlign = 'left';

    const tilts = [-0.02, 0.01, 0.018, -0.014, 0.016, -0.01];
    const photoPad = wallCols === 4 ? 10 : 12;
    const photoH = wallCols === 4 ? 128 : 166;
    const photoW = pW - photoPad * 2;

    for (let row = 0; row < wallRows; row++) {
      const startIdx = row * wallCols;
      const itemsInRow = Math.min(wallCols, wallPhotos.length - startIdx);
      const rowTotalW = itemsInRow * pW + (itemsInRow - 1) * pGapX;
      const startRowX = padX + (contentW - rowTotalW) / 2;
      const rowY = memoriesY + row * (polaroidH + pGapY);

      for (let col = 0; col < itemsInRow; col++) {
        const i = startIdx + col;
        const item = wallPhotos[i];
        const px = startRowX + col * (pW + pGapX);
        const tilt = tilts[i % tilts.length];

        ctx.save();
        ctx.translate(px + pW / 2, rowY + polaroidH / 2);
        ctx.rotate(tilt);

        // Soft shadow
        ctx.fillStyle = 'rgba(0, 0, 0, 0.35)';
        ctx.beginPath();
        ctx.roundRect(-pW / 2 + 5, -polaroidH / 2 + 8, pW, polaroidH, 8);
        ctx.fill();

        // Cream Polaroid frame
        ctx.fillStyle = '#FAF3E4';
        ctx.beginPath();
        ctx.roundRect(-pW / 2, -polaroidH / 2, pW, polaroidH, 6);
        ctx.fill();

        const imgLeft = -photoW / 2;
        const imgTop = -polaroidH / 2 + photoPad;
        const wImg = wallImgs[i];
        if (wImg) {
          try {
            ctx.save();
            ctx.beginPath();
            ctx.roundRect(imgLeft, imgTop, photoW, photoH, 3);
            ctx.clip();
            drawCoverImage(ctx, wImg, imgLeft, imgTop, photoW, photoH);
            ctx.restore();
          } catch {
            ctx.fillStyle = '#18304C';
            ctx.fillRect(imgLeft, imgTop, photoW, photoH);
          }
        } else {
          ctx.fillStyle = '#18304C';
          ctx.fillRect(imgLeft, imgTop, photoW, photoH);
        }

        // Source label pill at top-left of photo
        ctx.font = '500 10.5px "Noto Sans SC", sans-serif';
        const basePillText = item.sourceLabel || '回忆照片';
        const pillText =
          item.sourceLabel === '共同回忆墙' && item.city
            ? `${basePillText} · ${item.city.length > 10 ? `${item.city.slice(0, 10)}…` : item.city}`
            : basePillText;
        const pillW = Math.min(photoW - 12, ctx.measureText(pillText).width + 12);
        ctx.fillStyle = 'rgba(8, 13, 25, 0.72)';
        ctx.beginPath();
        ctx.roundRect(imgLeft + 6, imgTop + 6, pillW, 19, 9.5);
        ctx.fill();
        ctx.fillStyle = '#FCE9B8';
        ctx.textAlign = 'left';
        ctx.fillText(wrapTextLines(ctx, pillText, pillW - 12, 1)[0], imgLeft + 12, imgTop + 19);

        // Title
        ctx.fillStyle = '#2C211D';
        ctx.font = wallCols === 4 ? '600 13.5px "Noto Serif SC", serif' : '600 15.5px "Noto Serif SC", serif';
        const titleY = imgTop + photoH + (wallCols === 4 ? 22 : 26);
        ctx.fillText(wrapTextLines(ctx, item.title || item.authorName, photoW, 1)[0], imgLeft, titleY);

        // Caption (up to 2 lines)
        ctx.fillStyle = '#5E4B42';
        ctx.font = wallCols === 4 ? '400 11.5px "Noto Sans SC", sans-serif' : '400 12.5px "Noto Sans SC", sans-serif';
        const capLines = wrapTextLines(ctx, item.caption || item.authorName, photoW, 2);
        const capStep = wallCols === 4 ? 15 : 17;
        capLines.forEach((ln, li) => {
          ctx.fillText(ln, imgLeft, titleY + (wallCols === 4 ? 18 : 22) + li * capStep);
        });

        // Bottom-right author & date
        const authorLabel = `${item.authorName}${item.authorRealName ? ` (${item.authorRealName})` : ''}${
          item.date ? ` · ${item.date}` : ''
        }`;
        ctx.fillStyle = '#8C6B52';
        ctx.font = wallCols === 4 ? '400 10px "Noto Sans SC", sans-serif' : '400 11px "Noto Sans SC", sans-serif';
        ctx.textAlign = 'right';
        ctx.fillText(wrapTextLines(ctx, authorLabel, photoW, 1)[0], photoW / 2, polaroidH / 2 - 11);
        ctx.textAlign = 'left';

        ctx.restore();
      }
    }
  }

  // 6. Unlocked Tree Messages with topic tag + stickers
  if (quotes.length > 0) {
    ctx.textAlign = 'left';
    ctx.fillStyle = '#F6D07A';
    ctx.font = '600 25px "Noto Serif SC", serif';
    ctx.fillText('树下暖心留言摘录', padX, treeHeadingY);

    quotes.forEach((q, idx) => {
      const y = treeHeadingY + 26 + idx * treeLineH;
      ctx.fillStyle = 'rgba(255, 248, 238, 0.045)';
      ctx.beginPath();
      ctx.roundRect(padX, y - 16, contentW, 42, 10);
      ctx.fill();

      const reactSum = Object.values(q.reactions || {}).reduce((s, c) => s + c, 0);
      const rightLabel = reactSum > 0 ? `— ${q.authorName} · ${reactSum}贴纸` : `— ${q.authorName}`;
      ctx.font = '400 14.5px "Noto Sans SC", sans-serif';
      const rightLabelW = ctx.measureText(rightLabel).width;

      const tagPart = q.memoryTag ? `${q.memoryTag} · ` : '';
      const rawLine = `${tagPart}${q.content}`;
      ctx.font = '400 16.5px "Noto Sans SC", sans-serif';
      const maxQuoteW = contentW - rightLabelW - 56;
      const displayLine = wrapTextLines(ctx, `“${rawLine}”`, maxQuoteW, 1)[0];
      ctx.fillStyle = 'rgba(255, 248, 238, 0.92)';
      ctx.fillText(displayLine, padX + 14, y + 11);

      ctx.textAlign = 'right';
      ctx.fillStyle = 'rgba(246, 208, 122, 0.82)';
      ctx.font = '400 14.5px "Noto Sans SC", sans-serif';
      ctx.fillText(rightLabel, W - padX - 14, y + 11);
      ctx.textAlign = 'left';
    });
  }

  // Footer
  ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(221, 233, 245, 0.56)';
  ctx.font = '400 18px "Noto Sans SC", sans-serif';
  ctx.fillText(`年度纪念总图生成于 ${new Date().toLocaleDateString('zh-CN')} · 愿我们年年岁岁都在这里相聚`, W / 2, H - 56);

  try {
    return canvas.toDataURL('image/png');
  } catch {
    const safeCanvas = document.createElement('canvas');
    safeCanvas.width = W;
    safeCanvas.height = 600;
    const sCtx = safeCanvas.getContext('2d');
    if (!sCtx) throw new Error('浏览器不支持海报导出');
    sCtx.fillStyle = '#0B1224';
    sCtx.fillRect(0, 0, W, 600);
    sCtx.fillStyle = '#FCE9B8';
    sCtx.font = '600 28px "Noto Serif SC", serif';
    sCtx.textAlign = 'center';
    sCtx.fillText('导出图片时遇到跨域图片限制，请稍后重试', W / 2, 300);
    return safeCanvas.toDataURL('image/png');
  }
}

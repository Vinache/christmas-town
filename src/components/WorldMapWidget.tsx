import { useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { Globe2, MapPin, Maximize2, X } from 'lucide-react';
import { formatCityLabel } from '../config/townConfig';
import type { GeoStats, MemoryItem, Resident } from '../types/town';
import { LAT_MAX, VIEW_H, VIEW_W, getWorldMapPaths, projectCoord } from '../utils/worldMapGeo';

interface WorldMapWidgetProps {
  residents: Resident[];
  memories?: MemoryItem[];
  geoStats: GeoStats;
  onFocusResident: (resident: Resident) => void;
}

export function WorldMapWidget({
  residents,
  memories = [],
  geoStats,
  onFocusResident,
}: WorldMapWidgetProps) {
  const [expanded, setExpanded] = useState(false);
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const [hoveredMemId, setHoveredMemId] = useState<string | null>(null);

  const { landPath, borderPaths } = useMemo(() => getWorldMapPaths(), []);

  const pins = useMemo(() => {
    const raw = residents.map((r) => {
      const [x, y] = projectCoord(r.cityLng, r.cityLat);
      return { resident: r, x, y, lx: x, ly: y - 5.5 };
    });
    for (let i = 0; i < raw.length; i++) {
      for (let j = i + 1; j < raw.length; j++) {
        const dx = Math.abs(raw[i].lx - raw[j].lx);
        const dy = Math.abs(raw[i].ly - raw[j].ly);
        if (dx < 16 && dy < 6.5) {
          raw[j].ly = raw[i].ly - 6.2;
          raw[j].lx += j % 2 === 0 ? 5.5 : -5.5;
        }
      }
    }
    return raw;
  }, [residents]);

  const memoryPins = useMemo(() => {
    return memories
      .filter(
        (m): m is MemoryItem & { locationLat: number; locationLng: number } =>
          typeof m.locationLat === 'number' &&
          Number.isFinite(m.locationLat) &&
          typeof m.locationLng === 'number' &&
          Number.isFinite(m.locationLng)
      )
      .map((m) => {
        const [x, y] = projectCoord(m.locationLng, m.locationLat);
        return { memory: m, x, y };
      });
  }, [memories]);

  const arcs: string[] = [];
  if (pins.length >= 2) {
    const anchor = pins[0];
    for (let i = 1; i < pins.length; i++) {
      const target = pins[i];
      if (Math.hypot(target.x - anchor.x, target.y - anchor.y) < 3) continue;
      const mx = (anchor.x + target.x) / 2;
      const my = (anchor.y + target.y) / 2 - Math.min(20, Math.abs(target.x - anchor.x) * 0.16);
      arcs.push(
        `M${anchor.x.toFixed(1)},${anchor.y.toFixed(1)} Q${mx.toFixed(1)},${Math.max(4, my).toFixed(1)} ${target.x.toFixed(1)},${target.y.toFixed(1)}`
      );
    }
  }

  return (
    <>
      <button
        type="button"
        className="world-map-mini"
        onClick={() => setExpanded(true)}
        title="点击放大查看所有朋友的入住位置与共同回忆地标"
      >
        <div className="world-map-mini-head">
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
            <Globe2 size={12} color="#6ED3D8" />
            <span>
              世界足迹 · {geoStats.uniqueCities} 城
              {memoryPins.length > 0 ? ` · ${memoryPins.length} 回忆` : ''}
            </span>
          </span>
          <Maximize2 size={11} color="#FCE9B8" />
        </div>
        <svg viewBox={`0 0 ${VIEW_W} ${VIEW_H}`} className="world-map-svg">
          <g stroke="rgba(142,164,188,0.1)" strokeWidth="0.45">
            <line x1="0" y1={LAT_MAX - 60} x2={VIEW_W} y2={LAT_MAX - 60} />
            <line x1="0" y1={LAT_MAX - 30} x2={VIEW_W} y2={LAT_MAX - 30} />
            <line x1="0" y1={LAT_MAX} x2={VIEW_W} y2={LAT_MAX} />
            <line x1="0" y1={LAT_MAX + 30} x2={VIEW_W} y2={LAT_MAX + 30} />
            <line x1="90" y1="0" x2="90" y2={VIEW_H} />
            <line x1="180" y1="0" x2="180" y2={VIEW_H} />
            <line x1="270" y1="0" x2="270" y2={VIEW_H} />
          </g>
          <path d={landPath} fill="#183350" stroke="rgba(110,211,216,0.42)" strokeWidth="0.55" />
          <g fill="none" stroke="rgba(110,211,216,0.12)" strokeWidth="0.3">
            {borderPaths.map((d, i) => (
              <path key={i} d={d} />
            ))}
          </g>
          {arcs.map((d, i) => (
            <path
              key={i}
              d={d}
              fill="none"
              stroke="rgba(246,208,122,0.42)"
              strokeWidth="0.7"
              strokeDasharray="2 2.2"
            />
          ))}
          {pins.map((p) => (
            <g key={p.resident.id}>
              <circle cx={p.x} cy={p.y} r="6" fill="rgba(246,208,122,0.22)" />
              <circle cx={p.x} cy={p.y} r="2.8" fill="#FCE9B8" stroke="#A83846" strokeWidth="0.9" />
            </g>
          ))}
          {memoryPins.map((mp) => (
            <g key={mp.memory.id} transform={`translate(${mp.x}, ${mp.y})`}>
              <circle r="4.8" fill="rgba(245,163,190,0.24)" />
              <polygon points="0,-3.2 2.6,0 0,3.2 -2.6,0" fill="#F5A3BE" stroke="#FFF8EE" strokeWidth="0.7" />
            </g>
          ))}
        </svg>
      </button>

      {expanded &&
        createPortal(
          <div className="modal-backdrop" onClick={() => setExpanded(false)}>
          <div className="modal-card is-wide" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <div>
                <h2 className="modal-title">
                  <Globe2 size={18} color="#6ED3D8" />
                  小镇居民世界足迹地图
                </h2>
                <p className="modal-subtitle">
                  Natural Earth 真实世界海岸线 · 仅标示入住城市粗略位置（{geoStats.uniqueCities} 座城市 ·{' '}
                  {residents.length} 位居民
                  {geoStats.totalSpanKm > 0 ? ` · 跨越 ${geoStats.totalSpanKm.toLocaleString()} km` : ''}
                  {memoryPins.length > 0 ? ` · 共同回忆地标 ${memoryPins.length} 处` : ''}）
                </p>
              </div>
              <button className="modal-close" onClick={() => setExpanded(false)} aria-label="关闭">
                <X size={18} />
              </button>
            </div>

            <div className="modal-body">
              <div
                style={{
                  borderRadius: 16,
                  overflow: 'hidden',
                  border: '1px solid rgba(110, 211, 216, 0.28)',
                  background: 'radial-gradient(circle at 50% 42%, #11243E 0%, #070E1C 100%)',
                  marginBottom: 14,
                }}
              >
                <svg viewBox={`0 0 ${VIEW_W} ${VIEW_H}`} style={{ display: 'block', width: '100%', height: 'auto' }}>
                  <g stroke="rgba(142,164,188,0.12)" strokeWidth="0.35">
                    <line x1="0" y1={LAT_MAX - 60} x2={VIEW_W} y2={LAT_MAX - 60} />
                    <line x1="0" y1={LAT_MAX - 30} x2={VIEW_W} y2={LAT_MAX - 30} />
                    <line x1="0" y1={LAT_MAX} x2={VIEW_W} y2={LAT_MAX} />
                    <line x1="0" y1={LAT_MAX + 30} x2={VIEW_W} y2={LAT_MAX + 30} />
                    <line x1="60" y1="0" x2="60" y2={VIEW_H} />
                    <line x1="120" y1="0" x2="120" y2={VIEW_H} />
                    <line x1="180" y1="0" x2="180" y2={VIEW_H} />
                    <line x1="240" y1="0" x2="240" y2={VIEW_H} />
                    <line x1="300" y1="0" x2="300" y2={VIEW_H} />
                  </g>
                  <path d={landPath} fill="#1A3656" stroke="rgba(110,211,216,0.48)" strokeWidth="0.45" />
                  <g fill="none" stroke="rgba(110,211,216,0.16)" strokeWidth="0.28">
                    {borderPaths.map((d, i) => (
                      <path key={i} d={d} />
                    ))}
                  </g>
                  {arcs.map((d, i) => (
                    <path
                      key={i}
                      d={d}
                      fill="none"
                      stroke="rgba(246,208,122,0.52)"
                      strokeWidth="0.65"
                      strokeDasharray="2.2 2.2"
                    />
                  ))}
                  {pins.map((p) => {
                    const isHover = hoveredId === p.resident.id;
                    return (
                      <g
                        key={p.resident.id}
                        style={{ cursor: 'pointer' }}
                        onMouseEnter={() => setHoveredId(p.resident.id)}
                        onMouseLeave={() => setHoveredId(null)}
                        onClick={() => {
                          setExpanded(false);
                          onFocusResident(p.resident);
                        }}
                      >
                        <line
                          x1={p.x}
                          y1={p.y}
                          x2={p.lx}
                          y2={p.ly + 1}
                          stroke="rgba(252,233,184,0.45)"
                          strokeWidth="0.35"
                        />
                        <circle cx={p.x} cy={p.y} r={isHover ? 6.8 : 4.8} fill="rgba(246,208,122,0.24)" />
                        <circle
                          cx={p.x}
                          cy={p.y}
                          r={isHover ? 2.8 : 2.1}
                          fill="#FCE9B8"
                          stroke="#A83846"
                          strokeWidth="0.7"
                        />
                        <text
                          x={p.lx}
                          y={p.ly}
                          textAnchor="middle"
                          fontSize={isHover ? 5.2 : 4.1}
                          fontWeight={isHover ? 600 : 400}
                          fill="#FFF8EE"
                          style={{ paintOrder: 'stroke', stroke: '#070E1C', strokeWidth: 1.4 }}
                        >
                          {isHover ? `${p.resident.nickname} · ${p.resident.checkinCity}` : p.resident.nickname}
                        </text>
                      </g>
                    );
                  })}
                  {memoryPins.map((mp) => {
                    const isHover = hoveredMemId === mp.memory.id;
                    const label = mp.memory.locationName || mp.memory.locationCity || '';
                    return (
                      <g
                        key={mp.memory.id}
                        transform={`translate(${mp.x}, ${mp.y})`}
                        style={{ cursor: 'pointer' }}
                        onMouseEnter={() => setHoveredMemId(mp.memory.id)}
                        onMouseLeave={() => setHoveredMemId(null)}
                      >
                        <circle r={isHover ? 6.6 : 4.4} fill="rgba(245,163,190,0.28)" />
                        <polygon
                          points={isHover ? '0,-3.5 2.9,0 0,3.5 -2.9,0' : '0,-2.6 2.1,0 0,2.6 -2.1,0'}
                          fill="#F5A3BE"
                          stroke="#FFF8EE"
                          strokeWidth="0.6"
                        />
                        {isHover && (
                          <text
                            x={0}
                            y={-6}
                            textAnchor="middle"
                            fontSize={4.8}
                            fontWeight={600}
                            fill="#FFD6E4"
                            style={{ paintOrder: 'stroke', stroke: '#070E1C', strokeWidth: 1.5 }}
                          >
                            {`${mp.memory.title}${label ? ` · ${label}` : ''}`}
                          </text>
                        )}
                      </g>
                    );
                  })}
                </svg>
              </div>

              {/* Legend */}
              <div className="world-map-legend">
                <span className="world-map-legend-item">
                  <span className="world-map-dot is-resident" />
                  朋友入住城市（{residents.length} 位）
                </span>
                <span className="world-map-legend-item">
                  <span className="world-map-dot is-memory" />
                  共同回忆地标（{memoryPins.length} 处）
                </span>
              </div>

              {residents.length === 0 ? (
                <div style={{ textAlign: 'center', fontSize: 13, color: 'var(--ink-muted)' }}>
                  还没有居民入驻，安家后这里就会点亮你的城市坐标！
                </div>
              ) : (
                <div className="action-chips" style={{ marginBottom: memoryPins.length > 0 ? 12 : 0 }}>
                  {residents.map((r) => (
                    <button
                      key={r.id}
                      className="chip"
                      onMouseEnter={() => setHoveredId(r.id)}
                      onMouseLeave={() => setHoveredId(null)}
                      onClick={() => {
                        setExpanded(false);
                        onFocusResident(r);
                      }}
                    >
                      <MapPin size={12} color="#6ED3D8" />
                      <span>{r.nickname}</span>
                      <span style={{ color: 'var(--ink-muted)' }}>
                        {formatCityLabel(r.checkinCountry, r.checkinCity)}
                      </span>
                    </button>
                  ))}
                </div>
              )}

              {memoryPins.length > 0 && (
                <div>
                  <div style={{ fontSize: 12, color: '#FFD6E4', marginBottom: 6 }}>共同回忆地标</div>
                  <div className="action-chips" style={{ marginBottom: 0 }}>
                    {memoryPins.map((mp) => (
                      <button
                        key={mp.memory.id}
                        type="button"
                        className={`chip ${hoveredMemId === mp.memory.id ? 'is-selected' : ''}`}
                        style={{ borderColor: 'rgba(245, 163, 190, 0.38)' }}
                        onMouseEnter={() => setHoveredMemId(mp.memory.id)}
                        onMouseLeave={() => setHoveredMemId(null)}
                      >
                        <MapPin size={12} color="#F5A3BE" />
                        <span>{mp.memory.title}</span>
                        <span style={{ color: '#FFD6E4', opacity: 0.85 }}>
                          {mp.memory.locationName || mp.memory.locationCity}
                        </span>
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>,
          document.body
        )}
    </>
  );
}

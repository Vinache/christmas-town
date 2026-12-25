import { Compass, Crown, Gift, Home, Mail, Megaphone, Sparkles, TreePine, Volume2, VolumeX } from 'lucide-react';
import { TOWN_CONFIG, getTreeStage } from '../config/townConfig';
import type { GeoStats, MemoryItem, Resident } from '../types/town';
import { WorldMapWidget } from './WorldMapWidget';

interface TownHUDProps {
  townName: string;
  residents: Resident[];
  memories?: MemoryItem[];
  residentCount: number;
  geoStats: GeoStats;
  me: Resident | null;
  muted: boolean;
  galaxyMode: boolean;
  poolDrawn: boolean;
  announcement?: string | null;
  registrationLocked?: boolean;
  isAdmin: boolean;
  onOpenAdmin: () => void;
  onViewDrawResults: () => void;
  onToggleGalaxy: () => void;
  onToggleMute: () => void;
  onResetCamera: () => void;
  onOpenTree: (tab: 'messages' | 'gifts' | 'memories') => void;
  onOpenInvite: () => void;
  onStartCheckin: () => void;
  onOpenMyHouse: () => void;
  onFocusResident: (resident: Resident) => void;
}

export function TownHUD({
  townName,
  residents,
  memories = [],
  residentCount,
  geoStats,
  me,
  muted,
  galaxyMode,
  poolDrawn,
  announcement,
  registrationLocked = false,
  isAdmin,
  onOpenAdmin,
  onViewDrawResults,
  onToggleGalaxy,
  onToggleMute,
  onResetCamera,
  onOpenTree,
  onOpenInvite,
  onStartCheckin,
  onOpenMyHouse,
  onFocusResident,
}: TownHUDProps) {
  const stage = getTreeStage(residentCount);
  const isFull = residentCount >= TOWN_CONFIG.maxResidents;

  return (
    <>
      <header className="hud-top">
        <div className="hud-brand">
          <h1 className="hud-title">{townName}</h1>
          <div className="hud-stats-pill">
            <span>
              <strong>{residentCount}</strong> 位朋友已安家
            </span>
            <span className="hud-dot" />
            <span>{stage.name}</span>
            {geoStats.uniqueCities > 0 && (
              <>
                <span className="hud-dot" />
                <span>
                  来自 <strong>{geoStats.uniqueCities}</strong> 座城市
                  {geoStats.totalSpanKm > 0 && ` · 跨越 ${geoStats.totalSpanKm.toLocaleString()} km`}
                </span>
              </>
            )}
          </div>
          {announcement && (
            <div className="hud-announcement-pill">
              <Megaphone size={13} color="#F6D07A" style={{ flexShrink: 0 }} />
              <span>{announcement}</span>
            </div>
          )}
        </div>

        <div className="hud-top-right">
          <div className="hud-top-actions">
            <button
              className={`hud-icon-btn ${isAdmin ? 'is-admin-active' : ''}`}
              onClick={onOpenAdmin}
              title={isAdmin ? '镇长管理控制台（已登录）' : '镇长管理控制台'}
              aria-label="镇长管理控制台"
            >
              <Crown size={15} />
              <span className="hide-mobile">{isAdmin ? '镇长已登录' : '镇长'}</span>
            </button>
            <button className="hud-icon-btn" onClick={onResetCamera} title="回到全景视角" aria-label="回到全景视角">
              <Compass size={16} />
            </button>
            <button
              className="hud-icon-btn"
              onClick={onToggleMute}
              title={muted ? '开启冬夜八音盒' : '静音'}
              aria-label={muted ? '开启冬夜八音盒' : '静音'}
            >
              {muted ? <VolumeX size={16} /> : <Volume2 size={16} />}
            </button>
          </div>
          <WorldMapWidget
            residents={residents}
            memories={memories}
            geoStats={geoStats}
            onFocusResident={onFocusResident}
          />
        </div>
      </header>

      <footer className="hud-bottom">
        <div className="hud-dock">
          <button className={`hud-dock-btn ${galaxyMode ? 'is-accent' : ''}`} onClick={onToggleGalaxy}>
            <Sparkles size={15} />
            <span>{galaxyMode ? '聚成圣诞树' : '回忆星河'}</span>
          </button>
          {poolDrawn && (
            <button className="hud-dock-btn is-cta" onClick={onViewDrawResults}>
              <Gift size={15} />
              <span>查看开奖结果</span>
            </button>
          )}
          <button className="hud-dock-btn" onClick={() => onOpenTree('messages')}>
            <TreePine size={15} />
            <span>圣诞树留言</span>
          </button>
          <button className="hud-dock-btn" onClick={() => onOpenTree('gifts')}>
            <Gift size={15} />
            <span>留礼物</span>
          </button>
          <button className="hud-dock-btn is-accent" onClick={onOpenInvite}>
            <Mail size={15} />
            <span>发送邀请信</span>
          </button>
          {me ? (
            <button className="hud-dock-btn" onClick={onOpenMyHouse}>
              <Home size={15} />
              <span>我的小屋</span>
            </button>
          ) : (
            <button
              className="hud-dock-btn is-cta"
              onClick={onStartCheckin}
              disabled={isFull || registrationLocked}
              title={
                isFull
                  ? '小镇 20 栋小屋已全部住满'
                  : registrationLocked
                  ? '镇长已暂时关闭新居民入驻'
                  : undefined
              }
              style={isFull || registrationLocked ? { opacity: 0.65, cursor: 'not-allowed' } : undefined}
            >
              <Home size={15} />
              <span>{isFull ? '小镇已住满' : registrationLocked ? '已暂停入驻' : '放置我的房子'}</span>
            </button>
          )}
        </div>
        <div className="hud-hint">
          {galaxyMode
            ? '星海回忆模式 · 点击任意漂浮照片进入观赏 · 滑动旋转星海 · 点「聚成圣诞树」返回'
            : '单指环绕 · 双指缩放/平移 · 双击圣诞树展开回忆星河 · 点击小屋拜访互动'}
        </div>
      </footer>
    </>
  );
}

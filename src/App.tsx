import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Home } from 'lucide-react';
import { TOWN_CONFIG, formatCityLabel, getTreeStage } from './config/townConfig';
import { setStoredToken, subscribeTownEvents, townApi } from './api/client';
import { soundscape } from './audio/soundscape';
import { TownScene, type TownSceneHandle } from './scene/TownScene';
import type { HouseRitualDef } from './config/houseRituals';
import { TownHUD } from './components/TownHUD';
import { InviteLetterModal } from './components/InviteLetterModal';
import { OnboardingWizard } from './components/OnboardingWizard';
import { HouseVisitModal } from './components/HouseVisitModal';
import { ChristmasTreeModal } from './components/ChristmasTreeModal';
import { ShareInviteModal } from './components/ShareInviteModal';
import { PoolDrawResultModal } from './components/PoolDrawResultModal';
import { GalaxyPhotoViewerModal } from './components/GalaxyPhotoViewerModal';
import { MayorAdminModal } from './components/MayorAdminModal';
import { collectGalaxyPhotos } from './utils/galaxyPhotos';
import type { DoorstepAction, InviteInfo, PhotoScreenRect, Resident, TownSnapshot } from './types/town';

interface Toast {
  id: number;
  text: string;
}

export default function App() {
  const sceneRef = useRef<TownSceneHandle | null>(null);
  const [snapshot, setSnapshot] = useState<TownSnapshot | null>(null);
  const [loading, setLoading] = useState(true);
  const [me, setMe] = useState<Resident | null>(null);
  const [muted, setMuted] = useState(true);
  const [inviteModal, setInviteModal] = useState<InviteInfo | null>(null);
  const [activeInviteToken, setActiveInviteToken] = useState<string>('');
  const [showOnboarding, setShowOnboarding] = useState(false);
  const [initialSlot, setInitialSlot] = useState<{ ringIndex: number; slotIndex: number } | null>(null);
  const [highlightSlots, setHighlightSlots] = useState(false);
  const [selectedSlot, setSelectedSlot] = useState<{ ringIndex: number; slotIndex: number } | null>(null);

  const [visitingResidentId, setVisitingResidentId] = useState<string | null>(null);
  const [houseDetailOpen, setHouseDetailOpen] = useState(false);
  const [playingRitual, setPlayingRitual] = useState<HouseRitualDef | null>(null);
  const ritualTimerRef = useRef<number | null>(null);
  const [galaxyMode, setGalaxyMode] = useState(false);
  const [galaxyViewerIndex, setGalaxyViewerIndex] = useState<number | null>(null);
  const [galaxyOriginRect, setGalaxyOriginRect] = useState<PhotoScreenRect | null>(null);
  const [treeModalTab, setTreeModalTab] = useState<'messages' | 'gifts' | 'memories' | null>(null);
  const [showShareModal, setShowShareModal] = useState(false);
  const [isAdmin, setIsAdmin] = useState(false);
  const [showAdminModal, setShowAdminModal] = useState(false);
  const [toasts, setToasts] = useState<Toast[]>([]);
  const [showReunionBanner, setShowReunionBanner] = useState(false);
  const [poolDrawPlaying, setPoolDrawPlaying] = useState(false);
  const [showPoolResult, setShowPoolResult] = useState(false);
  const drawTimerRef = useRef<number | null>(null);

  const pushToast = useCallback((text: string) => {
    const id = Date.now() + Math.floor(Math.random() * 1000);
    setToasts((prev) => [...prev.slice(-3), { id, text }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4200);
  }, []);

  const refreshTown = useCallback(async () => {
    try {
      const [townData, meData, adminData] = await Promise.all([
        townApi.getTown(),
        townApi.getMe(),
        townApi.getAdminStatus().catch(() => ({ isAdmin: false })),
      ]);
      setSnapshot(townData);
      setMe(meData.resident);
      setIsAdmin(Boolean(adminData.isAdmin));
    } catch {
      // Keep previous snapshot or leave null to display retry UI
      setSnapshot((prev) => prev);
    } finally {
      setLoading(false);
    }
  }, []);

  // Initial load + URL ?invite= detection
  useEffect(() => {
    refreshTown();
    const params = new URLSearchParams(window.location.search);
    const inviteToken = params.get('invite');
    if (inviteToken) {
      setActiveInviteToken(inviteToken);
      townApi
        .getInvite(inviteToken)
        .then((info) => setInviteModal(info))
        .catch(() => {
          pushToast('邀请链接似乎已失效，但你仍然可以逛逛小镇');
        });
    }
  }, [refreshTown, pushToast]);

  // Real-time Server-Sent Events subscription
  useEffect(() => {
    const unsub = subscribeTownEvents((ev) => {
      if (ev.type === 'connected') return;
      refreshTown();
      const p = ev.payload as Record<string, string | number | undefined>;
      if (ev.type === 'resident_joined') {
        pushToast(`「${p.nickname}」从 ${p.checkinCity} 来到小镇点亮了第 ${p.residentNumber} 盏灯！`);
        sceneRef.current?.triggerCelebration();
      } else if (ev.type === 'visit_logged') {
        if (p.doorstepAction) {
          pushToast(`「${p.visitorName}」去拜访了「${p.houseOwnerName}」的小屋`);
        }
      } else if (ev.type === 'house_effect') {
        if (p.houseResidentId && p.doorstepAction) {
          sceneRef.current?.triggerHouseEffect(
            String(p.houseResidentId),
            p.doorstepAction as 'sweep_snow' | 'add_firewood' | 'footprints'
          );
        }
        if (p.houseResidentId && p.hasNote) {
          sceneRef.current?.triggerHouseEffect(String(p.houseResidentId), 'leave_note');
        }
      } else if (ev.type === 'message_added') {
        pushToast(`「${p.authorName}」在圣诞树上挂了一颗新回忆挂球`);
      } else if (ev.type === 'gift_added') {
        pushToast(
          p.recipientName
            ? `圣诞树下多了一份送给「${p.recipientName}」的礼物`
            : `圣诞树下多了一份公共盲盒礼物！`
        );
      } else if (ev.type === 'gift_opened') {
        pushToast(`「${p.claimedByName}」刚刚拆开了一份圣诞礼盒！`);
      } else if (ev.type === 'pool_drawn') {
        pushToast(`镇长宣布统一开奖！共揭晓 ${p.drawnCount} 份奖池礼物`);
        sceneRef.current?.triggerCelebration();
      } else if (ev.type === 'pool_reset') {
        pushToast(`第 ${p.giftPoolRound} 轮公共交换奖池已开启！`);
      } else if (ev.type === 'admin_celebrate') {
        pushToast(String(p.message || '镇长点亮了全镇圣诞烟花庆典！'));
        soundscape.playCelebration();
        sceneRef.current?.triggerCelebration();
      } else if (ev.type === 'resident_removed') {
        pushToast(`镇长已将「${p.nickname}」请出小镇`);
      } else if (ev.type === 'town_updated' && p.announcement) {
        pushToast(`小镇公告：${p.announcement}`);
      }
    });
    return unsub;
  }, [refreshTown, pushToast]);

  const activeData = snapshot;
  const visitingResident = activeData?.residents.find((r) => r.id === visitingResidentId) ?? null;

  const galaxyPhotos = useMemo(() => collectGalaxyPhotos(activeData), [activeData]);

  useEffect(() => {
    return () => {
      if (drawTimerRef.current) window.clearTimeout(drawTimerRef.current);
      if (ritualTimerRef.current) window.clearTimeout(ritualTimerRef.current);
    };
  }, []);

  const playPoolRevealSequence = useCallback(() => {
    setTreeModalTab(null);
    setVisitingResidentId(null);
    setShowShareModal(false);
    setGalaxyMode(false);
    setGalaxyViewerIndex(null);
    setShowPoolResult(false);
    setPoolDrawPlaying(true);

    sceneRef.current?.focusTree();
    sceneRef.current?.triggerCelebration();
    soundscape.playCelebration();
    window.setTimeout(() => {
      sceneRef.current?.spawnButterflies();
      sceneRef.current?.triggerShake();
    }, 900);

    if (drawTimerRef.current) window.clearTimeout(drawTimerRef.current);
    drawTimerRef.current = window.setTimeout(() => {
      setPoolDrawPlaying(false);
      setShowPoolResult(true);
    }, 3100);
  }, []);

  const handleHostDrawPool = useCallback(async () => {
    try {
      await townApi.drawGiftPool();
      await refreshTown();
      playPoolRevealSequence();
    } catch (err) {
      pushToast((err as Error).message || '开奖失败');
    }
  }, [playPoolRevealSequence, refreshTown, pushToast]);

  const handleGuessFromResult = async (giftId: string, guessedResidentId: string) => {
    try {
      const res = await townApi.guessGiftSender(giftId, guessedResidentId);
      if (res.correct) {
        soundscape.playCelebration();
        sceneRef.current?.triggerCelebration();
        pushToast(`猜对啦！送礼人正是「${res.revealedSenderName}」`);
      } else {
        pushToast(`差一点点！其实是「${res.revealedSenderName}」送的啦`);
      }
      await refreshTown();
    } catch (err) {
      pushToast((err as Error).message);
    }
  };

  const handleToggleMute = () => {
    const nowMuted = soundscape.toggle();
    setMuted(nowMuted);
  };

  const handleSelectHouse = (resident: Resident) => {
    soundscape.playDoorbell();
    if (ritualTimerRef.current) {
      window.clearTimeout(ritualTimerRef.current);
      ritualTimerRef.current = null;
    }
    setTreeModalTab(null);
    setPlayingRitual(null);
    setHouseDetailOpen(false);
    setVisitingResidentId(resident.id);
    sceneRef.current?.focusHouse(resident.id);
  };

  const handleOpenHouseDetail = async () => {
    if (!visitingResident) return;
    setHouseDetailOpen(true);
    try {
      await townApi.logVisit({ houseResidentId: visitingResident.id });
      await refreshTown();
    } catch {
      // non-blocking visit log
    }
  };

  const handleCloseHouse = useCallback(() => {
    if (ritualTimerRef.current) {
      window.clearTimeout(ritualTimerRef.current);
      ritualTimerRef.current = null;
    }
    setPlayingRitual(null);
    setHouseDetailOpen(false);
    setVisitingResidentId(null);
    sceneRef.current?.resetCamera();
  }, []);

  useEffect(() => {
    if (!visitingResidentId || houseDetailOpen || playingRitual) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') handleCloseHouse();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [visitingResidentId, houseDetailOpen, playingRitual, handleCloseHouse]);

  const handlePlayHouseRitual = useCallback(
    async (ritual: HouseRitualDef) => {
      if (!visitingResident) return;
      const targetId = visitingResident.id;

      if (ritualTimerRef.current) {
        window.clearTimeout(ritualTimerRef.current);
        ritualTimerRef.current = null;
      }

      // 1. Hide modal, frame house nicely, play bespoke 3D automatic animation & chime
      setHouseDetailOpen(false);
      setPlayingRitual(ritual);
      soundscape.playPhotoFly();
      sceneRef.current?.focusHouse(targetId, true);
      sceneRef.current?.playHouseRitual(targetId, ritual.fxType, ritual.accentColor);

      // 2. Persist visit/action immediately
      townApi
        .logVisit({ houseResidentId: targetId, doorstepAction: ritual.slot })
        .then(() => refreshTown())
        .catch(() => {
          // non-blocking
        });

      // 3. Auto-reopen house scrapbook after animation finishes
      ritualTimerRef.current = window.setTimeout(() => {
        ritualTimerRef.current = null;
        setPlayingRitual(null);
        setHouseDetailOpen(true);
        pushToast(`${ritual.badge}！`);
      }, ritual.durationMs + 150);
    },
    [visitingResident, refreshTown, pushToast]
  );

  const handleReturnFromRitual = useCallback(() => {
    if (ritualTimerRef.current) {
      window.clearTimeout(ritualTimerRef.current);
      ritualTimerRef.current = null;
    }
    setPlayingRitual(null);
    setHouseDetailOpen(true);
  }, []);

  const handleOpenTree = (tab: 'messages' | 'gifts' | 'memories' = 'messages') => {
    setHouseDetailOpen(false);
    setVisitingResidentId(null);
    setTreeModalTab(tab);
    sceneRef.current?.focusTree();
  };

  const handleCloseTree = () => {
    setTreeModalTab(null);
    sceneRef.current?.resetCamera();
  };

  const handleSelectEmptySlot = (ringIndex: number, slotIndex: number) => {
    if (showOnboarding) {
      setSelectedSlot({ ringIndex, slotIndex });
      setInitialSlot({ ringIndex, slotIndex });
      return;
    }
    if (!me) {
      setInitialSlot({ ringIndex, slotIndex });
      setShowOnboarding(true);
    }
  };

  const handleOnboardingComplete = async (resident: Resident, authToken: string) => {
    setStoredToken(authToken);
    setMe(resident);
    setShowOnboarding(false);
    setHighlightSlots(false);
    setSelectedSlot(null);
    await refreshTown();
    soundscape.playCelebration();
    sceneRef.current?.triggerCelebration();

    const nextCount = (snapshot?.residents.length ?? 0) + 1;
    if (nextCount === 10 || nextCount >= TOWN_CONFIG.maxResidents) {
      setShowReunionBanner(true);
      window.setTimeout(() => setShowReunionBanner(false), 5200);
    } else {
      pushToast(`欢迎你，${resident.nickname}！小屋已在 ${resident.checkinCity} 邮戳下点亮。`);
    }
    sceneRef.current?.focusHouse(resident.id);
    window.setTimeout(() => sceneRef.current?.resetCamera(), 3600);
  };

  const handleDoorstepInteract = async (action: DoorstepAction | null, note: string) => {
    if (!visitingResident) return;
    await townApi.logVisit({
      houseResidentId: visitingResident.id,
      doorstepAction: action || undefined,
      doorstepNote: note || undefined,
    });
    await refreshTown();
  };

  if (loading) {
    return (
      <div
        className="app-root"
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          flexDirection: 'column',
          gap: 12,
          background: 'linear-gradient(180deg, #070B16 0%, #0F1A30 60%, #1E3554 100%)',
        }}
      >
        <div style={{ fontFamily: 'var(--font-serif)', fontSize: 22, color: '#FCE9B8' }}>
          正在点亮雪夜圣诞小镇…
        </div>
      </div>
    );
  }

  if (!activeData) {
    return (
      <div
        className="app-root"
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          flexDirection: 'column',
          gap: 14,
          background: 'linear-gradient(180deg, #070B16 0%, #0F1A30 60%, #1E3554 100%)',
        }}
      >
        <div style={{ fontFamily: 'var(--font-serif)', fontSize: 20, color: '#FCE9B8' }}>
          暂时未能连接到小镇服务器
        </div>
        <button className="btn btn-gold" onClick={() => refreshTown()}>
          重新连接
        </button>
      </div>
    );
  }

  return (
    <main className="app-root">
      <TownScene
        ref={sceneRef}
        residents={activeData.residents}
        treeMessages={activeData.treeMessages}
        gifts={activeData.gifts}
        galaxyPhotos={galaxyPhotos}
        highlightEmptySlots={highlightSlots}
        selectedSlot={selectedSlot}
        focusedHouseId={visitingResidentId}
        galaxyMode={galaxyMode}
        activeGalaxyPhotoIndex={galaxyViewerIndex}
        onGalaxyModeChange={(next) => {
          setGalaxyMode(next);
          if (next) {
            setVisitingResidentId(null);
            setTreeModalTab(null);
          } else {
            setGalaxyViewerIndex(null);
            setGalaxyOriginRect(null);
          }
        }}
        onSelectGalaxyPhoto={(idx, originRect) => {
          soundscape.playPhotoFly();
          setGalaxyOriginRect(originRect);
          setGalaxyViewerIndex(idx);
        }}
        onSelectHouse={handleSelectHouse}
        onSelectTree={(tab) => handleOpenTree(tab || 'messages')}
        onSelectEmptySlot={handleSelectEmptySlot}
      />

      <TownHUD
        townName={activeData.town.name}
        residents={activeData.residents}
        memories={activeData.memories}
        residentCount={activeData.residents.length}
        geoStats={activeData.geoStats}
        me={me}
        muted={muted}
        galaxyMode={galaxyMode}
        poolDrawn={Boolean(activeData.town.giftPoolDrawnAt)}
        announcement={activeData.town.announcement}
        registrationLocked={Boolean(activeData.town.registrationLocked)}
        isAdmin={isAdmin}
        onOpenAdmin={() => setShowAdminModal(true)}
        onViewDrawResults={playPoolRevealSequence}
        onToggleGalaxy={() => {
          const next = !galaxyMode;
          setGalaxyMode(next);
          if (next) {
            setHouseDetailOpen(false);
            setVisitingResidentId(null);
            setTreeModalTab(null);
            sceneRef.current?.focusTree();
          } else {
            setGalaxyViewerIndex(null);
            setGalaxyOriginRect(null);
            sceneRef.current?.resetCamera();
          }
        }}
        onToggleMute={handleToggleMute}
        onResetCamera={() => {
          setGalaxyMode(false);
          setPlayingRitual(null);
          setHouseDetailOpen(false);
          setVisitingResidentId(null);
          setTreeModalTab(null);
          sceneRef.current?.resetCamera();
        }}
        onOpenTree={handleOpenTree}
        onOpenInvite={() => setShowShareModal(true)}
        onStartCheckin={() => {
          if (activeData.town.registrationLocked) {
            pushToast('镇长已暂时关闭新居民入驻，请联系镇长开启后再来安家哦！');
            return;
          }
          if (activeData.residents.length >= TOWN_CONFIG.maxResidents) {
            pushToast('圣诞小镇 20 栋小屋已全部住满啦，欢迎继续逛逛小镇！');
            return;
          }
          setShowOnboarding(true);
        }}
        onOpenMyHouse={() => me && handleSelectHouse(me)}
        onFocusResident={(r) => handleSelectHouse(r)}
      />

      {/* Invite Letter Opening Ritual (Mandatory first sentence: 你被邀请了！) */}
      {inviteModal && (
        <InviteLetterModal
          invite={inviteModal}
          onAccept={() => {
            setMuted(false);
            setInviteModal(null);
            setShowOnboarding(true);
          }}
          onBrowseOnly={() => {
            setMuted(false);
            setInviteModal(null);
          }}
        />
      )}

      {/* 4-step Check-in Wizard */}
      {showOnboarding && (
        <OnboardingWizard
          residents={activeData.residents}
          inviteToken={activeInviteToken || undefined}
          initialSlot={initialSlot}
          onHighlightSlots={(active, slot) => {
            setHighlightSlots(active);
            setSelectedSlot(slot);
          }}
          onComplete={handleOnboardingComplete}
          onClose={() => {
            setHighlightSlots(false);
            setSelectedSlot(null);
            setShowOnboarding(false);
          }}
        />
      )}

      {/* Step 1: Bottom House Focus Action Bar (shows after clicking a house, before opening detail modal) */}
      {visitingResident && !houseDetailOpen && !playingRitual && (
        <div className="peek-pill house-focus-bar">
          <span className="house-focus-summary">
            <strong>{visitingResident.nickname}</strong> ·{' '}
            {formatCityLabel(visitingResident.checkinCountry, visitingResident.checkinCity)}
          </span>
          <button
            className="btn btn-gold"
            style={{ padding: '6px 14px', fontSize: 12.5, flexShrink: 0 }}
            onClick={handleOpenHouseDetail}
          >
            <Home size={14} />
            查看小屋详情
          </button>
          <button
            className="btn btn-ghost"
            style={{ padding: '6px 11px', fontSize: 12, flexShrink: 0 }}
            onClick={handleCloseHouse}
          >
            返回全景
          </button>
        </div>
      )}

      {/* Step 2: House Visit Scrapbook Modal (opens only when user clicks bottom button) */}
      {visitingResident && houseDetailOpen && !playingRitual && (
        <HouseVisitModal
          resident={visitingResident}
          viewer={me}
          visits={activeData.visits}
          totalResidents={activeData.residents.length}
          onDoorstepInteract={handleDoorstepInteract}
          onPlayRitual={handlePlayHouseRitual}
          onTriggerHouseEffect={(effect) => sceneRef.current?.triggerHouseEffect(visitingResident.id, effect)}
          onUpdated={() => refreshTown()}
          onClose={handleCloseHouse}
        />
      )}

      {/* Auto-Playing Bespoke House Ritual Status Pill */}
      {visitingResident && playingRitual && (
        <div className="peek-pill" style={{ gap: 12, flexWrap: 'nowrap', maxWidth: '94vw' }}>
          <span style={{ color: playingRitual.accentColor, fontWeight: 500 }}>
            正在播放 · {playingRitual.playingText}
          </span>
          <button
            className="btn btn-gold"
            style={{ padding: '5px 12px', fontSize: 12, flexShrink: 0 }}
            onClick={handleReturnFromRitual}
          >
            返回手账
          </button>
        </div>
      )}

      {/* Central Christmas Tree Hub */}
      {treeModalTab && (
        <ChristmasTreeModal
          snapshot={activeData}
          viewer={me}
          isAdmin={isAdmin}
          initialTab={treeModalTab}
          onCaptureScene={() => sceneRef.current?.captureSnapshot() ?? null}
          onTriggerShake={() => sceneRef.current?.triggerShake()}
          onTriggerCelebration={() => sceneRef.current?.triggerCelebration()}
          onSpawnButterflies={() => sceneRef.current?.spawnButterflies()}
          onStartPoolDraw={handleHostDrawPool}
          onViewDrawResults={playPoolRevealSequence}
          onRefresh={refreshTown}
          onClose={handleCloseTree}
        />
      )}

      {/* Pool Draw Celebration Animation Overlay */}
      {poolDrawPlaying && (
        <div className="reunion-banner" style={{ pointerEvents: 'none' }}>
          <h2>正在揭晓圣诞奖池惊喜…</h2>
          <p>烟花与蝶舞正在点亮每一份礼物，马上揭晓结果！</p>
        </div>
      )}

      {/* Pool Draw Results Modal */}
      {showPoolResult && (
        <PoolDrawResultModal
          poolGifts={activeData.gifts.filter((g) => !g.recipientId)}
          viewer={me}
          drawnAt={activeData.town.giftPoolDrawnAt}
          onGuessSender={handleGuessFromResult}
          onOpenGiftTab={() => {
            setShowPoolResult(false);
            handleOpenTree('gifts');
          }}
          onClose={() => {
            setShowPoolResult(false);
            sceneRef.current?.resetCamera();
          }}
        />
      )}

      {/* Galaxy Photo Gallery Viewer Modal */}
      {galaxyViewerIndex !== null && galaxyPhotos.length > 0 && (
        <GalaxyPhotoViewerModal
          photos={galaxyPhotos}
          index={galaxyViewerIndex}
          originRect={galaxyOriginRect}
          getLiveRect={(idx) => sceneRef.current?.getGalaxyPhotoRect(idx) ?? null}
          onChangeIndex={(next) => {
            soundscape.playPhotoFly();
            sceneRef.current?.pulseGalaxyPhoto(next);
            setGalaxyViewerIndex(next);
          }}
          onClose={() => {
            setGalaxyViewerIndex(null);
            setGalaxyOriginRect(null);
          }}
        />
      )}

      {/* Independent Password Mayor Admin Console */}
      {showAdminModal && (
        <MayorAdminModal
          snapshot={activeData}
          isAdmin={isAdmin}
          onAdminChange={setIsAdmin}
          onStartPoolDraw={handleHostDrawPool}
          onViewDrawResults={playPoolRevealSequence}
          onRefresh={refreshTown}
          onToast={pushToast}
          onClose={() => setShowAdminModal(false)}
        />
      )}

      {/* Share Invite Link & Recover Session */}
      {showShareModal && (
        <ShareInviteModal
          masterInviteToken={activeData.masterInviteToken}
          me={me}
          residentCount={activeData.residents.length}
          onRecovered={(resident) => {
            setMe(resident);
            pushToast(`欢迎回来，${resident.nickname}！`);
            refreshTown();
          }}
          onPreviewLetter={(token, note) => {
            setShowShareModal(false);
            setInviteModal({
              token,
              inviterResidentId: me?.id ?? null,
              inviterName: me?.nickname ?? '镇长',
              customNote: note,
              maxUses: 20,
              usedCount: 0,
              expiresAt: null,
              createdAt: new Date().toISOString(),
              townName: activeData.town.name,
              residentCount: activeData.residents.length,
              targetResidentCount: activeData.town.targetResidentCount,
              treeStageName: getTreeStage(activeData.residents.length).name,
            });
          }}
          onClose={() => setShowShareModal(false)}
        />
      )}

      {/* Real-time Toasts */}
      <div className="toast-stack" aria-live="polite">
        {toasts.map((t) => (
          <div key={t.id} className="toast-item">
            {t.text}
          </div>
        ))}
      </div>

      {/* Stage 5/6 Reunion Celebration Banner */}
      {showReunionBanner && (
        <div className="reunion-banner">
          <h2>
            {activeData.residents.length >= TOWN_CONFIG.maxResidents
              ? '璀璨星城 · 20位好友全员集结！'
              : '十全十美 · 永恒圣诞夜'}
          </h2>
          <p>
            {activeData.residents.length >= TOWN_CONFIG.maxResidents
              ? '双环二十盏暖灯全部点亮！愿我们岁岁年年都在这里相聚。'
              : '十盏暖灯全部点亮！愿我们岁岁年年都在这里相聚。'}
          </p>
        </div>
      )}
    </main>
  );
}

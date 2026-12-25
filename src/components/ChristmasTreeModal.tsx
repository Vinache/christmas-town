import { useRef, useState } from 'react';
import {
  Camera,
  Download,
  Gift,
  Heart,
  Lock,
  MapPin,
  MessageSquareHeart,
  Mic,
  Shuffle,
  Sparkles,
  Square,
  Ticket,
  TreePine,
  X,
} from 'lucide-react';
import {
  TOWN_CONFIG,
  formatCnDateTime,
  getBoxStyleMeta,
  getCourtyardDecorMeta,
  getOrnamentMeta,
  getTreeStage,
} from '../config/townConfig';
import { blobToDataUrl, compressImageFile, townApi } from '../api/client';
import { soundscape } from '../audio/soundscape';
import { generateMemorialPoster } from '../utils/posterGenerator';
import { MemoryLocationPicker } from './MemoryLocationPicker';
import { ThreePreviewCanvas } from './ThreePreviewCanvas';
import type {
  BoxStyle,
  CourtyardDecor,
  GiftBox,
  GiftType,
  MemoryItem,
  MemoryLocation,
  OrnamentType,
  Resident,
  TownSnapshot,
  TreeMessage,
} from '../types/town';

interface ChristmasTreeModalProps {
  snapshot: TownSnapshot;
  viewer: Resident | null;
  isAdmin: boolean;
  initialTab: 'messages' | 'gifts' | 'memories';
  onCaptureScene: () => string | null;
  onTriggerShake: () => void;
  onTriggerCelebration: () => void;
  onSpawnButterflies: () => void;
  onStartPoolDraw: () => void;
  onViewDrawResults: () => void;
  onRefresh: () => Promise<void>;
  onClose: () => void;
}

export function ChristmasTreeModal({
  snapshot,
  viewer,
  isAdmin,
  initialTab,
  onCaptureScene,
  onTriggerShake,
  onTriggerCelebration,
  onSpawnButterflies,
  onStartPoolDraw,
  onViewDrawResults,
  onRefresh,
  onClose,
}: ChristmasTreeModalProps) {
  const [tab, setTab] = useState<'messages' | 'gifts' | 'memories'>(initialTab);
  const [feedback, setFeedback] = useState('');
  const [error, setError] = useState('');

  // --- Tab 1: Tree Messages ---
  const [ornamentType, setOrnamentType] = useState<OrnamentType>('snow_globe');
  const [memoryTag, setMemoryTag] = useState(TOWN_CONFIG.memoryTags[0]);
  const [useCustomTag, setUseCustomTag] = useState(false);
  const [customTagInput, setCustomTagInput] = useState('');
  const [msgContent, setMsgContent] = useState('');
  const [msgAuthor, setMsgAuthor] = useState('');
  const [msgPhoto, setMsgPhoto] = useState<string | null>(null);
  const [unlockAt, setUnlockAt] = useState('');
  const [drawnMsg, setDrawnMsg] = useState<TreeMessage | null>(null);
  const [postingMsg, setPostingMsg] = useState(false);

  // --- Tab 2: Gifts ---
  const [giftType, setGiftType] = useState<GiftType>('coupon');
  const [recipientId, setRecipientId] = useState<string>(''); // '' = public blind box
  const [boxStyle, setBoxStyle] = useState<BoxStyle>('crimson');
  const [isAnonymous, setIsAnonymous] = useState(false);
  const [secretHint, setSecretHint] = useState('');
  const [couponTitle, setCouponTitle] = useState(TOWN_CONFIG.couponTemplates[0].title);
  const [couponRule, setCouponRule] = useState(TOWN_CONFIG.couponTemplates[0].rule);
  const [capsuleNote, setCapsuleNote] = useState('');
  const [capsuleSong, setCapsuleSong] = useState('');
  const [capsuleClue, setCapsuleClue] = useState('');
  const [capsuleImage, setCapsuleImage] = useState<string | null>(null);
  const [capsuleAudio, setCapsuleAudio] = useState<string | null>(null);
  const [recording, setRecording] = useState(false);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const [decorType, setDecorType] = useState<CourtyardDecor>('mulled_wine_cart');
  const [decorNote, setDecorNote] = useState('');
  const [packingGift, setPackingGift] = useState(false);

  // --- Tab 3: Memory Wall & Poster ---
  const [memTitle, setMemTitle] = useState('');
  const [memDate, setMemDate] = useState(new Date().toISOString().slice(0, 10));
  const [memStory, setMemStory] = useState('');
  const [memPhoto, setMemPhoto] = useState<string | null>(null);
  const [memLocation, setMemLocation] = useState<MemoryLocation | null>(null);
  const [memCityFilter, setMemCityFilter] = useState<string>('all');
  const [posterUrl, setPosterUrl] = useState<string | null>(null);
  const [makingPoster, setMakingPoster] = useState(false);

  const stage = getTreeStage(snapshot.residents.length);

  const handleShakeTree = () => {
    onTriggerShake();
    soundscape.playGiftOpen();
    const unlocked = snapshot.treeMessages.filter(
      (m) => !m.unlockAt || new Date(m.unlockAt).getTime() <= Date.now()
    );
    if (unlocked.length === 0) {
      setFeedback('树上还没有挂出的回忆挂球，先挂第一颗吧！');
      return;
    }
    const picked = unlocked[Math.floor(Math.random() * unlocked.length)];
    setDrawnMsg(picked);
  };

  const handlePostMessage = async () => {
    if (!msgContent.trim()) {
      setError('写一句你想挂上圣诞树的话吧');
      return;
    }
    setPostingMsg(true);
    setError('');
    try {
      let photoUrl: string | null = null;
      if (msgPhoto) {
        const up = await townApi.uploadDataUrl(msgPhoto);
        photoUrl = up.url;
      }
      const rawCustom = customTagInput.trim().replace(/^#/, '');
      const finalTag = useCustomTag ? (rawCustom ? `#${rawCustom}` : '') : memoryTag;
      await townApi.createTreeMessage({
        authorName: viewer ? undefined : msgAuthor.trim() || '朋友',
        ornamentType,
        memoryTag: finalTag,
        content: msgContent.trim(),
        imageUrl: photoUrl,
        unlockAt: unlockAt ? new Date(unlockAt).toISOString() : null,
      });
      setMsgContent('');
      setCustomTagInput('');
      setUseCustomTag(false);
      setMsgPhoto(null);
      setUnlockAt('');
      setFeedback('已把你的回忆挂球挂上圣诞树！');
      soundscape.playCelebration();
      onTriggerShake();
      await onRefresh();
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setPostingMsg(false);
    }
  };

  const handleReact = async (msgId: string, stickerId: string) => {
    await townApi.reactTreeMessage(msgId, stickerId);
    await onRefresh();
  };

  const toggleVoiceRecord = async () => {
    if (recording && mediaRecorderRef.current) {
      mediaRecorderRef.current.stop();
      setRecording(false);
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mr = new MediaRecorder(stream);
      const chunks: Blob[] = [];
      mr.ondataavailable = (ev) => {
        if (ev.data.size > 0) chunks.push(ev.data);
      };
      mr.onstop = async () => {
        stream.getTracks().forEach((t) => t.stop());
        const blob = new Blob(chunks, { type: mr.mimeType || 'audio/webm' });
        const dataUrl = await blobToDataUrl(blob);
        setCapsuleAudio(dataUrl);
      };
      mediaRecorderRef.current = mr;
      mr.start();
      setRecording(true);
      setTimeout(() => {
        if (mr.state === 'recording') {
          mr.stop();
          setRecording(false);
        }
      }, 15000);
    } catch {
      setError('未能开启麦克风，你可以改用文字/照片/歌曲封存回忆哦');
    }
  };

  const handlePackGift = async () => {
    setPackingGift(true);
    setError('');
    try {
      let payload: GiftBox['payload'] = {};
      if (giftType === 'coupon') {
        payload = { couponTitle: couponTitle.trim(), couponRule: couponRule.trim() };
      } else if (giftType === 'memory_capsule') {
        let imgUrl: string | null = null;
        let audUrl: string | null = null;
        if (capsuleImage) imgUrl = (await townApi.uploadDataUrl(capsuleImage)).url;
        if (capsuleAudio) audUrl = (await townApi.uploadDataUrl(capsuleAudio)).url;
        payload = {
          note: capsuleNote.trim() || '一份封存了共同回忆的圣诞胶囊',
          songTitle: capsuleSong.trim(),
          clue: capsuleClue.trim(),
          imageUrl: imgUrl,
          audioUrl: audUrl,
        };
      } else {
        payload = { decorType, decorNote: decorNote.trim() || '送你一个门前小摆件，祝冬日快乐！' };
      }

      await townApi.createGift({
        recipientId: recipientId || null,
        isAnonymous,
        secretHint: isAnonymous ? secretHint.trim() || '猜猜我是哪一栋小屋的主人？' : undefined,
        boxStyle,
        giftType,
        payload,
      });
      setCapsuleNote('');
      setCapsuleSong('');
      setCapsuleClue('');
      setCapsuleImage(null);
      setCapsuleAudio(null);
      setDecorNote('');
      setSecretHint('');
      setFeedback(recipientId ? '礼盒已经放进圣诞树下啦，等 TA 来拆封！' : '盲盒礼物已投入树下公共交换池！');
      soundscape.playGiftOpen();
      await onRefresh();
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setPackingGift(false);
    }
  };

  const handleOpenGift = async (gift: GiftBox) => {
    setError('');
    try {
      await townApi.openGift(gift.id);
      soundscape.playGiftOpen();
      onSpawnButterflies();
      setFeedback(
        gift.giftType === 'courtyard_decor'
          ? '拆封成功！这件庭院小摆件已经真实摆在你家门口啦！'
          : '礼盒已拆封！蝴蝶正从树下飞出～如果是神秘圣诞老人送的，快来猜猜是谁吧！'
      );
      await onRefresh();
    } catch (err) {
      setError((err as Error).message);
    }
  };

  const handleDrawPool = () => {
    onStartPoolDraw();
  };

  const handleResetPool = async () => {
    setError('');
    try {
      const { town } = await townApi.resetGiftPool();
      setFeedback(`已开启第 ${town.giftPoolRound} 轮公共礼物奖池！`);
      await onRefresh();
    } catch (err) {
      setError((err as Error).message);
    }
  };

  const handleGuessSender = async (giftId: string, guessedId: string) => {
    try {
      const res = await townApi.guessGiftSender(giftId, guessedId);
      if (res.correct) {
        soundscape.playCelebration();
        onTriggerCelebration();
        setFeedback(`猜对啦！果然是「${res.revealedSenderName}」偷偷准备的惊喜！`);
      } else {
        setFeedback(
          `差一点点！其实是「${res.revealedSenderName}」送的啦～${
            res.secretHint ? `（线索：${res.secretHint}）` : ''
          }`
        );
      }
      await onRefresh();
    } catch (err) {
      setError((err as Error).message);
    }
  };

  const handleAddMemory = async () => {
    if (!memTitle.trim()) return;
    setError('');
    try {
      let imgUrl: string | null = null;
      if (memPhoto) imgUrl = (await townApi.uploadDataUrl(memPhoto)).url;
      await townApi.createMemory({
        memoryDate: memDate,
        title: memTitle.trim(),
        story: memStory.trim(),
        imageUrl: imgUrl,
        locationName: memLocation?.locationName || null,
        locationCity: memLocation?.locationCity || null,
        locationLat: memLocation?.locationLat ?? null,
        locationLng: memLocation?.locationLng ?? null,
      });
      setMemTitle('');
      setMemStory('');
      setMemPhoto(null);
      setMemLocation(null);
      setFeedback('已收入小镇共同回忆墙！');
      await onRefresh();
    } catch (err) {
      setError((err as Error).message);
    }
  };

  const handleMakePoster = async () => {
    setMakingPoster(true);
    try {
      const sceneSnap = onCaptureScene();
      const url = await generateMemorialPoster(snapshot, sceneSnap);
      setPosterUrl(url);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setMakingPoster(false);
    }
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-card is-wide" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <div>
            <h2 className="modal-title">
              <TreePine size={19} color="#F6D07A" />
              树下秘密基地 · {stage.name}
            </h2>
            <p className="modal-subtitle">{stage.subtitle}</p>
          </div>
          <button className="modal-close" onClick={onClose} aria-label="关闭">
            <X size={18} />
          </button>
        </div>

        <div className="tabs-bar">
          <button className={`tab-btn ${tab === 'messages' ? 'is-active' : ''}`} onClick={() => setTab('messages')}>
            <MessageSquareHeart size={15} />
            树上留言（{snapshot.treeMessages.length}）
          </button>
          <button className={`tab-btn ${tab === 'gifts' ? 'is-active' : ''}`} onClick={() => setTab('gifts')}>
            <Gift size={15} />
            树下留礼物（{snapshot.gifts.length}）
          </button>
          <button className={`tab-btn ${tab === 'memories' ? 'is-active' : ''}`} onClick={() => setTab('memories')}>
            <Sparkles size={15} />
            共同回忆墙与贺卡
          </button>
        </div>

        <div className="modal-body">
          {feedback && <div className="info-banner">{feedback}</div>}
          {error && <div className="error-banner">{error}</div>}

          {/* TAB 1: TREE MESSAGES & SHAKE GACHA */}
          {tab === 'messages' && (
            <div>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14, gap: 10, flexWrap: 'wrap' }}>
                <span style={{ fontSize: 13, color: 'var(--ink-secondary)' }}>
                  每条留言都会变成一颗真实挂在圣诞树上的闪光挂饰
                </span>
                <button className="btn btn-gold" onClick={handleShakeTree}>
                  <Shuffle size={14} />
                  摇一摇圣诞树（抽回忆盲盒）
                </button>
              </div>

              {drawnMsg && (
                <div
                  className="item-card"
                  style={{ borderColor: 'rgba(246,208,122,0.58)', background: 'rgba(246,208,122,0.08)' }}
                >
                  <div className="item-card-head">
                    <strong style={{ color: 'var(--gold-soft)' }}>
                      摇落了一颗来自「{drawnMsg.authorName}」的{getOrnamentMeta(drawnMsg.ornamentType).label}
                    </strong>
                    <button className="chip" onClick={() => setDrawnMsg(null)}>收起</button>
                  </div>
                  {drawnMsg.memoryTag && (
                    <div style={{ fontSize: 11.5, color: '#9DD6DA', marginBottom: 5 }}>{drawnMsg.memoryTag}</div>
                  )}
                  <p className="item-card-text" style={{ marginBottom: 0 }}>{drawnMsg.content}</p>
                </div>
              )}

              <div className="item-card" style={{ marginBottom: 18 }}>
                <div className="field">
                  <label className="field-label">选择挂饰形状（右侧实时预览真实3D挂饰）</label>
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 156px', gap: 14, alignItems: 'center' }}>
                    <div className="action-chips" style={{ marginBottom: 0 }}>
                      {TOWN_CONFIG.ornamentTypes.map((o) => (
                        <button
                          key={o.id}
                          type="button"
                          className={`chip ${ornamentType === o.id ? 'is-selected' : ''}`}
                          onClick={() => setOrnamentType(o.id)}
                        >
                          <span style={{ width: 8, height: 8, borderRadius: '50%', background: o.color, display: 'inline-block' }} />
                          {o.label}
                        </button>
                      ))}
                    </div>
                    <ThreePreviewCanvas
                      mode="ornament"
                      ornamentType={ornamentType}
                      height={128}
                      label={getOrnamentMeta(ornamentType).label}
                    />
                  </div>
                </div>

                <div className="field">
                  <label className="field-label">共同回忆话题签（可选或自定义）</label>
                  <div className="action-chips" style={{ marginBottom: useCustomTag ? 8 : 0 }}>
                    {TOWN_CONFIG.memoryTags.map((t) => (
                      <button
                        key={t}
                        type="button"
                        className={`chip ${!useCustomTag && memoryTag === t ? 'is-selected' : ''}`}
                        onClick={() => {
                          setUseCustomTag(false);
                          setMemoryTag(memoryTag === t ? '' : t);
                        }}
                      >
                        {t}
                      </button>
                    ))}
                    <button
                      type="button"
                      className={`chip ${useCustomTag ? 'is-selected' : ''}`}
                      onClick={() => setUseCustomTag((v) => !v)}
                    >
                      + 自定义话题
                    </button>
                  </div>
                  {useCustomTag && (
                    <input
                      className="input"
                      maxLength={24}
                      placeholder="输入你的自定义回忆话题，如：那年冬天的火锅局"
                      value={customTagInput}
                      onChange={(e) => setCustomTagInput(e.target.value)}
                    />
                  )}
                </div>

                {!viewer && (
                  <div className="field">
                    <label className="field-label">署名</label>
                    <input className="input" placeholder="你的名字" value={msgAuthor} onChange={(e) => setMsgAuthor(e.target.value)} />
                  </div>
                )}

                <div className="field">
                  <label className="field-label">写下挂在树上的留言</label>
                  <textarea
                    className="textarea"
                    placeholder="吐槽今年最离谱的事、偷偷夸夸某个朋友，或者给2027立个Flag…"
                    value={msgContent}
                    onChange={(e) => setMsgContent(e.target.value)}
                  />
                </div>

                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, alignItems: 'center', justifyContent: 'space-between' }}>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, alignItems: 'center' }}>
                    <label className="chip" style={{ cursor: 'pointer' }}>
                      <Camera size={13} />
                      {msgPhoto ? '已附合照/梗图' : '附合照/梗图'}
                      <input
                        type="file"
                        accept="image/*"
                        hidden
                        onChange={async (e) => {
                          const f = e.target.files?.[0];
                          if (f) setMsgPhoto(await compressImageFile(f, 960, 0.8));
                        }}
                      />
                    </label>
                    <label style={{ display: 'inline-flex', alignItems: 'center', gap: 5, fontSize: 12, color: 'var(--ink-muted)' }}>
                      <Lock size={12} />
                      时光胶囊定时解锁：
                      <input
                        type="datetime-local"
                        className="input"
                        style={{ width: 'auto', padding: '5px 8px', fontSize: 12 }}
                        value={unlockAt}
                        onChange={(e) => setUnlockAt(e.target.value)}
                      />
                    </label>
                  </div>
                  <button className="btn btn-primary" disabled={postingMsg} onClick={handlePostMessage}>
                    挂上圣诞树
                  </button>
                </div>
              </div>

              {snapshot.treeMessages.length === 0 ? (
                <div style={{ textAlign: 'center', color: 'var(--ink-muted)', padding: '24px 0', fontSize: 13 }}>
                  树枝上还空空荡荡，快挂上第一颗回忆挂球吧！
                </div>
              ) : (
                snapshot.treeMessages.map((m) => {
                  const locked = Boolean(m.unlockAt && new Date(m.unlockAt).getTime() > Date.now());
                  const oMeta = getOrnamentMeta(m.ornamentType);
                  return (
                    <div key={m.id} className="item-card">
                      <div className="item-card-head">
                        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                          <span style={{ width: 8, height: 8, borderRadius: '50%', background: oMeta.color }} />
                          <strong style={{ color: 'var(--ink-primary)' }}>{m.authorName}</strong>
                          <span style={{ color: 'var(--ink-muted)' }}>· {oMeta.label}</span>
                          {m.memoryTag && <span style={{ color: '#9DD6DA' }}>{m.memoryTag}</span>}
                        </span>
                        <span style={{ fontSize: 11, color: 'var(--ink-muted)' }}>
                          {formatCnDateTime(m.createdAt).slice(5)}
                        </span>
                      </div>

                      {locked ? (
                        <div style={{ display: 'flex', alignItems: 'center', gap: 8, color: '#A9D6EC', fontSize: 13, padding: '6px 0' }}>
                          <Lock size={14} />
                          时光胶囊封印中，将于 {formatCnDateTime(m.unlockAt!)} 准时解锁揭晓
                        </div>
                      ) : (
                        <>
                          <p className="item-card-text">{m.content}</p>
                          {m.imageUrl && (
                            <img
                              src={m.imageUrl}
                              alt="留言附图"
                              style={{ maxWidth: 260, borderRadius: 10, marginBottom: 10, display: 'block' }}
                            />
                          )}
                          <div className="action-chips" style={{ marginBottom: 0 }}>
                            {TOWN_CONFIG.reactionStickers.map((st) => (
                              <button
                                key={st.id}
                                className="chip"
                                style={{ padding: '4px 9px', fontSize: 11.5 }}
                                onClick={() => handleReact(m.id, st.id)}
                              >
                                <Heart size={11} />
                                {st.label}
                                {m.reactions[st.id] ? ` ${m.reactions[st.id]}` : ''}
                              </button>
                            ))}
                          </div>
                        </>
                      )}
                    </div>
                  );
                })
              )}
            </div>
          )}

          {/* TAB 2: GIFTS & HOST-CONTROLLED SIMULTANEOUS POOL */}
          {tab === 'gifts' && (() => {
            const isHost = Boolean(isAdmin);
            const poolDrawn = Boolean(snapshot.town.giftPoolDrawnAt);
            const poolGifts = snapshot.gifts.filter((g) => !g.recipientId);
            const sealedPoolCount = poolGifts.filter((g) => !g.openedAt).length;
            const targetedGifts = snapshot.gifts.filter((g) => Boolean(g.recipientId));
            return (
              <div>
                {/* Host-Controlled Simultaneous Gift Pool Banner */}
                <div
                  className="item-card"
                  style={{
                    marginBottom: 16,
                    background: 'linear-gradient(135deg, rgba(168,56,70,0.22), rgba(246,208,122,0.12))',
                    borderColor: 'rgba(246,208,122,0.45)',
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
                    <div>
                      <div style={{ fontFamily: 'var(--font-serif)', fontSize: 16, color: 'var(--gold-soft)' }}>
                        公共交换奖池（第 {snapshot.town.giftPoolRound || 1} 轮 · {poolDrawn ? '已统一开奖' : '收集封印中'}）
                      </div>
                      <div style={{ fontSize: 12.5, color: 'var(--ink-secondary)', marginTop: 4 }}>
                        {poolDrawn
                          ? `镇长已于 ${formatCnDateTime(snapshot.town.giftPoolDrawnAt!)} 统一开奖，每位朋友可在下方拆阅自己的惊喜`
                          : `目前已有 ${sealedPoolCount} 份盲盒礼盒等待开奖 · 统一由镇长决定何时一起开奖`}
                      </div>
                    </div>
                    <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                      {isHost && sealedPoolCount > 0 && !poolDrawn && (
                        <button className="btn btn-gold" onClick={handleDrawPool}>
                          <Sparkles size={14} />
                          立即统一开奖！
                        </button>
                      )}
                      {poolDrawn && (
                        <button className="btn btn-gold" onClick={onViewDrawResults}>
                          <Gift size={14} />
                          查看开奖结果
                        </button>
                      )}
                      {isHost && poolDrawn && (
                        <button className="btn btn-ghost" onClick={handleResetPool}>
                          开启新一轮奖池
                        </button>
                      )}
                    </div>
                  </div>
                </div>

                <div className="item-card" style={{ marginBottom: 18 }}>
                  <div style={{ fontFamily: 'var(--font-serif)', fontSize: 16, color: 'var(--gold-soft)', marginBottom: 12 }}>
                    打包一份惊喜放到树下
                  </div>

                  <div className="action-chips">
                    <button className={`chip ${giftType === 'coupon' ? 'is-selected' : ''}`} onClick={() => setGiftType('coupon')}>
                      <Ticket size={13} />
                      现实特权兑换券
                    </button>
                    <button className={`chip ${giftType === 'memory_capsule' ? 'is-selected' : ''}`} onClick={() => setGiftType('memory_capsule')}>
                      <Mic size={13} />
                      共同回忆胶囊（照片/语音/歌）
                    </button>
                    <button className={`chip ${giftType === 'courtyard_decor' ? 'is-selected' : ''}`} onClick={() => setGiftType('courtyard_decor')}>
                      <Sparkles size={13} />
                      庭院3D小摆件
                    </button>
                  </div>

                  {giftType === 'coupon' && (
                    <>
                      <div className="action-chips">
                        {TOWN_CONFIG.couponTemplates.map((tpl) => (
                          <button
                            key={tpl.title}
                            type="button"
                            className="chip"
                            onClick={() => {
                              setCouponTitle(tpl.title);
                              setCouponRule(tpl.rule);
                            }}
                          >
                            {tpl.title}
                          </button>
                        ))}
                      </div>
                      <div className="field">
                        <label className="field-label">兑换券标题</label>
                        <input className="input" value={couponTitle} onChange={(e) => setCouponTitle(e.target.value)} />
                      </div>
                      <div className="field">
                        <label className="field-label">兑换规则 / 俏皮备注</label>
                        <input className="input" value={couponRule} onChange={(e) => setCouponRule(e.target.value)} />
                      </div>
                    </>
                  )}

                  {giftType === 'memory_capsule' && (
                    <>
                      <div className="field">
                        <label className="field-label">回忆留言</label>
                        <textarea className="textarea" value={capsuleNote} onChange={(e) => setCapsuleNote(e.target.value)} placeholder="说说这张合照/这首歌背后只有你们懂的故事…" />
                      </div>
                      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
                        <div className="field">
                          <label className="field-label">推荐一首共同回忆歌（选填）</label>
                          <input className="input" value={capsuleSong} onChange={(e) => setCapsuleSong(e.target.value)} placeholder="例如：《第一天》— 孙燕姿" />
                        </div>
                        <div className="field">
                          <label className="field-label">拆盒前暗语提示（选填）</label>
                          <input className="input" value={capsuleClue} onChange={(e) => setCapsuleClue(e.target.value)} placeholder="比如：那次暴雨夜的KTV" />
                        </div>
                      </div>
                      <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', marginBottom: 12 }}>
                        <label className="chip">
                          <Camera size={13} />
                          {capsuleImage ? '已选老合照' : '封存老合照/黑历史'}
                          <input
                            type="file"
                            accept="image/*"
                            hidden
                            onChange={async (e) => {
                              const f = e.target.files?.[0];
                              if (f) setCapsuleImage(await compressImageFile(f, 960, 0.82));
                            }}
                          />
                        </label>
                        <button type="button" className={`chip ${recording ? 'is-selected' : ''}`} onClick={toggleVoiceRecord}>
                          {recording ? <Square size={12} /> : <Mic size={13} />}
                          {recording ? '录音中（点此停止）' : capsuleAudio ? '已录好语音（点此重录）' : '录制15秒圣诞语音'}
                        </button>
                      </div>
                    </>
                  )}

                  {giftType === 'courtyard_decor' && (
                    <>
                      <div className="action-chips">
                        {TOWN_CONFIG.courtyardDecors.map((d) => (
                          <button
                            key={d.id}
                            type="button"
                            className={`chip ${decorType === d.id ? 'is-selected' : ''}`}
                            onClick={() => setDecorType(d.id)}
                          >
                            {d.label}
                          </button>
                        ))}
                      </div>
                      <div className="field">
                        <label className="field-label">摆件寄语（对方拆开后将永久摆在TA小屋门口！）</label>
                        <input className="input" value={decorNote} onChange={(e) => setDecorNote(e.target.value)} placeholder="送你一车热红酒，冬天不许冷！" />
                      </div>
                    </>
                  )}

                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10, marginTop: 6 }}>
                    <div className="field">
                      <label className="field-label">送给谁？</label>
                      <select className="select" value={recipientId} onChange={(e) => setRecipientId(e.target.value)}>
                        <option value="">投入公共奖池（等镇长统一开奖）</option>
                        {snapshot.residents
                          .filter((r) => !viewer || r.id !== viewer.id)
                          .map((r) => (
                            <option key={r.id} value={r.id}>
                              定向送给：{r.nickname}（{r.checkinCity}）
                            </option>
                          ))}
                      </select>
                    </div>
                    <div className="field">
                      <label className="field-label">包装纸配色</label>
                      <select className="select" value={boxStyle} onChange={(e) => setBoxStyle(e.target.value as BoxStyle)}>
                        {TOWN_CONFIG.boxStyles.map((b) => (
                          <option key={b.id} value={b.id}>
                            {b.label}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13, color: 'var(--gold-soft)', marginBottom: 10, cursor: 'pointer' }}>
                    <input type="checkbox" checked={isAnonymous} onChange={(e) => setIsAnonymous(e.target.checked)} />
                    以「匿名圣诞老人」身份送出（拆封后开启猜猜我是谁小游戏！）
                  </label>
                  {isAnonymous && (
                    <div className="field">
                      <input
                        className="input"
                        placeholder="给TA留一条俏皮线索（比如：我今年在群里发过最多猫猫表情包）"
                        value={secretHint}
                        onChange={(e) => setSecretHint(e.target.value)}
                      />
                    </div>
                  )}

                  <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
                    <button className="btn btn-primary" disabled={packingGift} onClick={handlePackGift}>
                      <Gift size={14} />
                      {packingGift ? '打包中…' : '放到圣诞树下'}
                    </button>
                  </div>
                </div>

                {/* Public Pool Section */}
                <div style={{ fontSize: 13, fontWeight: 600, color: 'var(--gold-soft)', marginBottom: 8 }}>
                  公共奖池礼盒（{poolGifts.length}）
                </div>
                {poolGifts.length === 0 ? (
                  <div style={{ fontSize: 12.5, color: 'var(--ink-muted)', marginBottom: 14 }}>
                    奖池暂时为空，快投入第一份惊喜吧！
                  </div>
                ) : (
                  poolGifts.map((g) => {
                    const box = getBoxStyleMeta(g.boxStyle);
                    return (
                      <div key={g.id} className="item-card">
                        <div className="item-card-head">
                          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
                            <span style={{ width: 14, height: 14, borderRadius: 4, background: box.body, border: `2px solid ${box.ribbon}` }} />
                            <strong>公共奖池礼盒</strong>
                            <span style={{ color: 'var(--ink-muted)' }}>
                              · 来自 {g.isAnonymous && !g.guessResult ? '神秘圣诞老人' : g.senderName}
                            </span>
                          </span>
                          <span style={{ fontSize: 11.5, color: g.openedAt ? '#9EE6C8' : '#A9D6EC' }}>
                            {g.openedAt ? `已开奖 → ${g.claimedByName || '朋友'}` : '等待镇长统一开奖'}
                          </span>
                        </div>
                        {!g.openedAt ? (
                          <div style={{ fontSize: 12.5, color: 'var(--ink-secondary)' }}>
                            {g.payload.clue || g.secretHint || '已安全封存入奖池，等待镇长一键揭晓所有礼物！'}
                          </div>
                        ) : (
                          <div>
                            {g.giftType === 'coupon' && (
                              <div className="voucher-card">
                                <h4 className="voucher-title">{g.payload.couponTitle}</h4>
                                <p className="voucher-rule">{g.payload.couponRule}</p>
                                <div className="voucher-code">
                                  纪念编号：{g.payload.couponCode || 'XMAS-2026'} · {g.isAnonymous && !g.guessResult ? '神秘圣诞老人' : g.senderName} 签署
                                </div>
                              </div>
                            )}
                            {g.giftType === 'memory_capsule' && (
                              <div>
                                <p className="item-card-text">{g.payload.note}</p>
                                {g.payload.songTitle && (
                                  <div style={{ fontSize: 12.5, color: '#B7F0F3', marginBottom: 6 }}>
                                    回忆单曲：{g.payload.songTitle}
                                  </div>
                                )}
                                {g.payload.imageUrl && (
                                  <img src={g.payload.imageUrl} alt="回忆照片" style={{ maxWidth: 260, borderRadius: 10, marginBottom: 8, display: 'block' }} />
                                )}
                                {g.payload.audioUrl && (
                                  <audio controls src={g.payload.audioUrl} style={{ width: '100%', maxWidth: 320 }} />
                                )}
                              </div>
                            )}
                            {g.giftType === 'courtyard_decor' && g.payload.decorType && (
                              <p className="item-card-text">
                                送出一件庭院摆件「<strong>{getCourtyardDecorMeta(g.payload.decorType).label}</strong>」：{g.payload.decorNote}
                              </p>
                            )}
                            {g.isAnonymous && !g.guessResult && g.guessCandidates && g.guessCandidates.length > 0 && (
                              <div style={{ marginTop: 12, paddingTop: 10, borderTop: '1px dashed rgba(246,208,122,0.28)' }}>
                                <div style={{ fontSize: 12.5, color: 'var(--gold-soft)', marginBottom: 8 }}>
                                  猜猜这位神秘圣诞老人是谁？{g.secretHint ? `（线索：${g.secretHint}）` : ''}
                                </div>
                                <div className="action-chips" style={{ marginBottom: 0 }}>
                                  {g.guessCandidates.map((c) => (
                                    <button key={c.id} className="btn btn-ghost" style={{ padding: '6px 12px', fontSize: 12 }} onClick={() => handleGuessSender(g.id, c.id)}>
                                      {c.nickname} · {c.checkinCity}
                                    </button>
                                  ))}
                                </div>
                              </div>
                            )}
                          </div>
                        )}
                      </div>
                    );
                  })
                )}

                {/* Targeted Gifts Section */}
                {targetedGifts.length > 0 && (
                  <>
                    <div style={{ fontSize: 13, fontWeight: 600, color: 'var(--gold-soft)', margin: '16px 0 8px' }}>
                      定向私密礼盒（{targetedGifts.length}）
                    </div>
                    {targetedGifts.map((g) => {
                      const box = getBoxStyleMeta(g.boxStyle);
                      const canOpen = !g.openedAt && viewer && g.recipientId === viewer.id;
                      return (
                        <div key={g.id} className="item-card">
                          <div className="item-card-head">
                            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
                              <span style={{ width: 14, height: 14, borderRadius: 4, background: box.body, border: `2px solid ${box.ribbon}` }} />
                              <strong>送给 {g.recipientName}</strong>
                              <span style={{ color: 'var(--ink-muted)' }}>
                                · 来自 {g.isAnonymous && !g.guessResult ? '神秘圣诞老人' : g.senderName}
                              </span>
                            </span>
                            <span style={{ fontSize: 11.5, color: g.openedAt ? 'var(--ink-muted)' : 'var(--gold-soft)' }}>
                              {g.openedAt ? `已拆封` : '待收礼人拆封'}
                            </span>
                          </div>
                          {!g.openedAt ? (
                            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
                              <span style={{ fontSize: 12.5, color: 'var(--ink-secondary)' }}>
                                {g.payload.clue || g.secretHint || '专属礼物等待收礼人亲自拆封'}
                              </span>
                              {canOpen && (
                                <button className="btn btn-gold" style={{ padding: '6px 14px', fontSize: 12 }} onClick={() => handleOpenGift(g)}>
                                  拆开礼盒
                                </button>
                              )}
                            </div>
                          ) : (
                            <div>
                              {g.giftType === 'coupon' && (
                                <div className="voucher-card">
                                  <h4 className="voucher-title">{g.payload.couponTitle}</h4>
                                  <p className="voucher-rule">{g.payload.couponRule}</p>
                                  <div className="voucher-code">
                                    纪念编号：{g.payload.couponCode || 'XMAS-2026'}
                                  </div>
                                </div>
                              )}
                              {g.giftType === 'courtyard_decor' && g.payload.decorType && (
                                <p className="item-card-text">
                                  送出庭院摆件「<strong>{getCourtyardDecorMeta(g.payload.decorType).label}</strong>」：{g.payload.decorNote}
                                </p>
                              )}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </>
                )}
              </div>
            );
          })()}

          {/* TAB 3: SHARED MEMORY WALL & POSTER */}
          {tab === 'memories' && (
            <div>
              <div
                className="item-card"
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  flexWrap: 'wrap',
                  gap: 12,
                  marginBottom: 18,
                  background: 'linear-gradient(135deg, rgba(246,208,122,0.12), rgba(29,74,67,0.2))',
                }}
              >
                <div>
                  <div style={{ fontFamily: 'var(--font-serif)', fontSize: 16, color: 'var(--gold-soft)' }}>
                    一键生成《2026圣诞小镇纪念海报》
                  </div>
                  <div style={{ fontSize: 12.5, color: 'var(--ink-secondary)', marginTop: 3 }}>
                    汇总小镇全景、世界足迹地图、好友头像与留下的话、趣味颁赏榜单、礼物高光与共同回忆拍立得
                  </div>
                </div>
                <button className="btn btn-gold" disabled={makingPoster} onClick={handleMakePoster}>
                  <Download size={14} />
                  {makingPoster ? '正在合成…' : '生成纪念海报'}
                </button>
              </div>

              {posterUrl && (
                <div className="item-card" style={{ textAlign: 'center', marginBottom: 18 }}>
                  <img src={posterUrl} alt="2026圣诞小镇纪念海报" style={{ maxWidth: 320, width: '100%', borderRadius: 10, marginBottom: 10 }} />
                  <div>
                    <a className="btn btn-primary" href={posterUrl} download="2026-圣诞小镇纪念海报.png">
                      <Download size={14} />
                      下载高清海报 PNG
                    </a>
                  </div>
                </div>
              )}

              <div className="item-card" style={{ marginBottom: 18 }}>
                  <div style={{ fontSize: 13.5, fontWeight: 500, color: 'var(--gold-soft)', marginBottom: 10 }}>
                    往回忆墙添一张今年的共同瞬间
                  </div>
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 150px', gap: 10 }}>
                    <input className="input" placeholder="标题，比如：五一湖边野餐" value={memTitle} onChange={(e) => setMemTitle(e.target.value)} />
                    <input type="date" className="input" value={memDate} onChange={(e) => setMemDate(e.target.value)} />
                  </div>
                  <MemoryLocationPicker
                    value={memLocation}
                    residents={snapshot.residents}
                    onChange={setMemLocation}
                  />
                  <div className="field" style={{ marginTop: 10 }}>
                    <textarea className="textarea" placeholder="写下那天的名场面和故事…" value={memStory} onChange={(e) => setMemStory(e.target.value)} />
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <label className="chip">
                      <Camera size={13} />
                      {memPhoto ? '已选合影' : '上传合影'}
                      <input
                        type="file"
                        accept="image/*"
                        hidden
                        onChange={async (e) => {
                          const f = e.target.files?.[0];
                          if (f) setMemPhoto(await compressImageFile(f, 960, 0.82));
                        }}
                      />
                    </label>
                    <button className="btn btn-primary" disabled={!memTitle.trim()} onClick={handleAddMemory}>
                      添加到回忆墙
                    </button>
                  </div>
                </div>

              {snapshot.memories.length === 0 ? (
                <div style={{ textAlign: 'center', color: 'var(--ink-muted)', padding: '22px 0', fontSize: 13 }}>
                  回忆墙还等着第一张合照，快上传今年最难忘的瞬间吧！
                </div>
              ) : (
                (() => {
                  const uniqueCities = Array.from(
                    new Set(
                      snapshot.memories
                        .map((m) => (m.locationCity || m.locationName || '').trim())
                        .filter(Boolean)
                    )
                  );
                  const visibleMemories =
                    memCityFilter === 'all'
                      ? snapshot.memories
                      : snapshot.memories.filter(
                          (m) => (m.locationCity || m.locationName || '').trim() === memCityFilter
                        );
                  return (
                    <>
                      {uniqueCities.length > 0 && (
                        <div className="memory-filter-bar">
                          <button
                            type="button"
                            className={`chip ${memCityFilter === 'all' ? 'is-selected' : ''}`}
                            style={{ padding: '4px 10px', fontSize: 11.5 }}
                            onClick={() => setMemCityFilter('all')}
                          >
                            全部地点（{snapshot.memories.length}）
                          </button>
                          {uniqueCities.map((city) => (
                            <button
                              key={city}
                              type="button"
                              className={`chip ${memCityFilter === city ? 'is-selected' : ''}`}
                              style={{ padding: '4px 10px', fontSize: 11.5 }}
                              onClick={() => setMemCityFilter(city)}
                            >
                              <MapPin size={11} />
                              {city}
                            </button>
                          ))}
                        </div>
                      )}
                      <div className="memory-grid">
                        {visibleMemories.map((mem: MemoryItem) => (
                          <article key={mem.id} className="memory-card">
                            {mem.imageUrl && <img src={mem.imageUrl} alt={mem.title} />}
                            <div className="memory-card-body">
                              <h4 className="memory-card-title">{mem.title}</h4>
                              {(mem.locationName || mem.locationCity) && (
                                <div className="memory-loc-badge" title={mem.locationName || mem.locationCity || ''}>
                                  <MapPin size={11} />
                                  <span>{mem.locationName || mem.locationCity}</span>
                                </div>
                              )}
                              <p className="memory-card-story">{mem.story}</p>
                              <div className="memory-card-date">
                                {mem.memoryDate} · {mem.authorName} 记录
                              </div>
                            </div>
                          </article>
                        ))}
                      </div>
                    </>
                  );
                })()
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

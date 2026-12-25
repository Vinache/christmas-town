import { useEffect, useRef, useState } from 'react';
import {
  Bell,
  Camera,
  CheckCheck,
  Clock,
  Coffee,
  Edit3,
  Eye,
  EyeOff,
  Feather,
  Fish,
  Flame,
  Flower2,
  Footprints,
  Home,
  Lamp,
  Mail,
  MapPin,
  Music,
  PartyPopper,
  Save,
  Send,
  Shield,
  Snowflake,
  Sparkles,
  Star,
  Users,
  X,
  Zap,
} from 'lucide-react';
import {
  TOWN_CONFIG,
  formatCityLabel,
  formatCnDateTime,
  getCourtyardDecorMeta,
  getHouseStyleMeta,
  haversineKm,
} from '../config/townConfig';
import {
  getHouseRitualBySlot,
  getHouseRituals,
  type HouseRitualDef,
  type HouseRitualIcon,
} from '../config/houseRituals';
import { compressImageFile, townApi } from '../api/client';
import { ThreePreviewCanvas } from './ThreePreviewCanvas';
import type { DoorDecor, DoorstepAction, HouseStyle, Resident, VisitLog } from '../types/town';

interface HouseVisitModalProps {
  resident: Resident;
  viewer: Resident | null;
  visits: VisitLog[];
  totalResidents: number;
  onDoorstepInteract: (action: DoorstepAction | null, note: string) => Promise<void>;
  onPlayRitual: (ritual: HouseRitualDef) => void;
  onTriggerHouseEffect: (effect: 'sweep_snow' | 'add_firewood' | 'footprints' | 'leave_note') => void;
  onUpdated: (updated: Resident) => void;
  onClose: () => void;
}

function renderRitualIcon(icon: HouseRitualIcon, size = 13) {
  switch (icon) {
    case 'flame':
      return <Flame size={size} />;
    case 'footprints':
      return <Footprints size={size} />;
    case 'lantern':
      return <Lamp size={size} />;
    case 'zap':
      return <Zap size={size} />;
    case 'feather':
      return <Feather size={size} />;
    case 'flower':
      return <Flower2 size={size} />;
    case 'party':
      return <PartyPopper size={size} />;
    case 'coffee':
      return <Coffee size={size} />;
    case 'bell':
      return <Bell size={size} />;
    case 'fish':
      return <Fish size={size} />;
    case 'star':
      return <Star size={size} />;
    case 'shield':
      return <Shield size={size} />;
    case 'music':
      return <Music size={size} />;
    case 'snowflake':
      return <Snowflake size={size} />;
    case 'sparkles':
    default:
      return <Sparkles size={size} />;
  }
}

export function HouseVisitModal({
  resident,
  viewer,
  visits,
  totalResidents,
  onDoorstepInteract,
  onPlayRitual,
  onTriggerHouseEffect,
  onUpdated,
  onClose,
}: HouseVisitModalProps) {
  const [zoomPhoto, setZoomPhoto] = useState(false);
  const [noteInput, setNoteInput] = useState('');
  const [acting, setActing] = useState(false);
  const [feedback, setFeedback] = useState('');
  const [peekText, setPeekText] = useState<string | null>(null);
  const peekTimerRef = useRef<number | null>(null);

  // Owner edit mode
  const isOwner = Boolean(viewer && viewer.id === resident.id);
  const [editing, setEditing] = useState(false);
  const [editRealName, setEditRealName] = useState(resident.realName || '');
  const [editStyle, setEditStyle] = useState<HouseStyle>(resident.houseStyle);
  const [editDecor, setEditDecor] = useState<DoorDecor>(resident.frontDecor);
  const [editBio, setEditBio] = useState(resident.bioMessage);
  const [editPosterQuote, setEditPosterQuote] = useState(resident.posterQuote || '');
  const [editCaption, setEditCaption] = useState(resident.photoCaption);
  const [editPhoto, setEditPhoto] = useState<string | null>(resident.photoUrl);
  const [editShowVisitors, setEditShowVisitors] = useState<boolean>(resident.showVisitors !== false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    return () => {
      if (peekTimerRef.current) window.clearTimeout(peekTimerRef.current);
    };
  }, []);

  const styleMeta = getHouseStyleMeta(resident.houseStyle);
  const rituals = getHouseRituals(resident.houseStyle);
  const ds = resident.doorstepState || {
    snowSweptAt: null,
    firewoodAddedAt: null,
    footprintsAt: null,
    mailboxNotes: [],
  };
  const slotDoneAt: Record<DoorstepAction, string | null> = {
    sweep_snow: ds.snowSweptAt,
    add_firewood: ds.firewoodAddedAt,
    footprints: ds.footprintsAt,
  };
  const unreadMailCount = ds.mailboxNotes.filter((n) => !n.read).length;

  // Exclude self-visits explicitly on client too
  const houseVisits = visits.filter(
    (v) => v.houseResidentId === resident.id && !(v.visitorResidentId && v.visitorResidentId === resident.id)
  );
  const totalVisitTimes = houseVisits.reduce((sum, v) => sum + v.visitCount, 0);
  const otherResidentsCount = Math.max(0, totalResidents - 1);

  const crossCityKm =
    viewer && viewer.id !== resident.id && viewer.checkinCity !== resident.checkinCity
      ? haversineKm(viewer.cityLat, viewer.cityLng, resident.cityLat, resident.cityLng)
      : 0;

  const startPeek = (label: string) => {
    setPeekText(label);
    if (peekTimerRef.current) window.clearTimeout(peekTimerRef.current);
    peekTimerRef.current = window.setTimeout(() => setPeekText(null), 2900);
  };

  const handleAction = async (action: DoorstepAction | null, isNote = false) => {
    setActing(true);
    try {
      const note = isNote ? noteInput.trim() : '';
      await onDoorstepInteract(action, note);
      if (action) {
        const ritual = getHouseRitualBySlot(resident.houseStyle, action);
        onTriggerHouseEffect(action);
        startPeek(`正在播放：${ritual.playingText}`);
      } else if (note) {
        onTriggerHouseEffect('leave_note');
        startPeek('便签已飞进门口信箱！');
      }
      setFeedback(
        action
          ? `${getHouseRitualBySlot(resident.houseStyle, action).visitorActionText}！`
          : '便签已投递至门口信箱！'
      );
      if (note) setNoteInput('');
    } finally {
      setActing(false);
    }
  };

  const handleToggleVisitorsVisibility = async () => {
    if (!isOwner) return;
    try {
      const next = !resident.showVisitors;
      const { resident: updated } = await townApi.updateMe({ showVisitors: next });
      setEditShowVisitors(next);
      onUpdated(updated);
      setFeedback(next ? '已公开「谁来看过」访客记录' : '已隐藏「谁来看过」访客记录');
    } catch (err) {
      setFeedback((err as Error).message);
    }
  };

  const handleMarkMailboxRead = async () => {
    if (!isOwner) return;
    try {
      const { resident: updated } = await townApi.markMailboxRead();
      onUpdated(updated);
      setFeedback('门口信箱便签已全部标为已读');
    } catch (err) {
      setFeedback((err as Error).message);
    }
  };

  const handleSaveEdit = async () => {
    setSaving(true);
    try {
      let finalPhoto = editPhoto;
      if (editPhoto && editPhoto.startsWith('data:')) {
        const up = await townApi.uploadDataUrl(editPhoto);
        finalPhoto = up.url;
      }
      const { resident: updated } = await townApi.updateMe({
        realName: editRealName.trim(),
        houseStyle: editStyle,
        frontDecor: editDecor,
        bioMessage: editBio,
        posterQuote: editPosterQuote.trim(),
        photoCaption: editCaption,
        photoUrl: finalPhoto,
        showVisitors: editShowVisitors,
      });
      onUpdated(updated);
      setEditing(false);
      setFeedback('小屋信息已更新');
    } catch (err) {
      setFeedback((err as Error).message);
    } finally {
      setSaving(false);
    }
  };

  const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const compressed = await compressImageFile(file, 960, 0.82);
    setEditPhoto(compressed);
  };

  if (peekText) {
    return (
      <div className="peek-pill">
        <span>{peekText}</span>
        <button className="btn btn-gold" style={{ padding: '4px 12px', fontSize: 12 }} onClick={() => setPeekText(null)}>
          返回小屋手账
        </button>
      </div>
    );
  }

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-card is-wide" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <div>
            <h2 className="modal-title">
              <Home size={18} color="#F6D07A" />
              {resident.nickname} 的小屋
            </h2>
            <p className="modal-subtitle">
              第 {String(resident.residentNumber).padStart(2, '0')} 号居民
              {resident.realName ? ` · 真实姓名\\昵称：${resident.realName}` : ''}
              {resident.inviterName ? ` · 受「${resident.inviterName}」邀请入住` : ''}
            </p>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            {isOwner && !editing && (
              <button className="btn btn-ghost" style={{ padding: '6px 12px', fontSize: 12 }} onClick={() => setEditing(true)}>
                <Edit3 size={13} />
                编辑小屋
              </button>
            )}
            <button className="modal-close" onClick={onClose} aria-label="关闭">
              <X size={18} />
            </button>
          </div>
        </div>

        <div className="modal-body">
          {feedback && <div className="info-banner">{feedback}</div>}

          {editing ? (
            <div>
              <div style={{ marginBottom: 14 }}>
                <ThreePreviewCanvas
                  mode="house"
                  houseStyle={editStyle}
                  doorDecor={editDecor}
                  height={215}
                  label={`${getHouseStyleMeta(editStyle).name} · 可拖动旋转预览`}
                />
              </div>
              <div className="field">
                <label className="field-label">真实姓名\昵称 *</label>
                <div style={{ fontSize: 11.5, color: '#FFD2D8', marginBottom: 4 }}>
                  （如公子、jjgg、大伟哥...等，乱填会销号！！！）
                </div>
                <input
                  className="input"
                  maxLength={24}
                  placeholder="请输入大家平时叫你的真实称呼"
                  value={editRealName}
                  onChange={(e) => setEditRealName(e.target.value)}
                />
              </div>
              <div className="field">
                <label className="field-label">切换房屋风格</label>
                <select className="select" value={editStyle} onChange={(e) => setEditStyle(e.target.value as HouseStyle)}>
                  {TOWN_CONFIG.houseRegionTabs
                    .filter((t) => t.id !== 'all')
                    .map((group) => (
                      <optgroup key={group.id} label={group.label}>
                        {TOWN_CONFIG.houseStyles
                          .filter((s) => s.regionGroup === group.id)
                          .map((s) => (
                            <option key={s.id} value={s.id}>
                              {s.name} · {s.subtitle}
                            </option>
                          ))}
                      </optgroup>
                    ))}
                </select>
              </div>
              <div className="field">
                <label className="field-label">门前小点缀</label>
                <div className="action-chips">
                  {TOWN_CONFIG.doorDecors.map((d) => (
                    <button
                      key={d.id}
                      type="button"
                      className={`chip ${editDecor === d.id ? 'is-selected' : ''}`}
                      onClick={() => setEditDecor(d.id)}
                    >
                      {d.label}
                    </button>
                  ))}
                </div>
              </div>
              <div className="field">
                <label className="field-label">留下一句话吧？！</label>
                <div style={{ fontSize: 11.5, lineHeight: 1.5, color: 'var(--gold-soft)', opacity: 0.92, marginBottom: 4 }}>
                  好好想想说什么！想说什么都可以，但是很重要！关系到总图导出！别担心啦，可以后面再改啦——
                </div>
                <textarea
                  className="textarea"
                  style={{ minHeight: 64, borderColor: 'rgba(246, 208, 122, 0.45)' }}
                  maxLength={80}
                  placeholder="写下一句会印在圣诞小镇总图海报上的话…"
                  value={editPosterQuote}
                  onChange={(e) => setEditPosterQuote(e.target.value)}
                />
              </div>
              <div className="field">
                <label className="field-label">屋主留言</label>
                <textarea className="textarea" value={editBio} onChange={(e) => setEditBio(e.target.value)} />
              </div>
              <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 12.5, color: 'var(--ink-secondary)', marginBottom: 12, cursor: 'pointer' }}>
                <input type="checkbox" checked={editShowVisitors} onChange={(e) => setEditShowVisitors(e.target.checked)} />
                公开展示「谁来看过」访客记录
              </label>
              <div className="field">
                <label className="field-label">拍立得照片与备注</label>
                <div style={{ display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap' }}>
                  <label className="btn btn-ghost">
                    <Camera size={14} />
                    更换照片
                    <input type="file" accept="image/*" hidden onChange={handlePhotoUpload} />
                  </label>
                  <input
                    className="input"
                    style={{ flex: 1, minWidth: 180 }}
                    placeholder="照片底部手写小注"
                    value={editCaption}
                    onChange={(e) => setEditCaption(e.target.value)}
                  />
                </div>
              </div>
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10, marginTop: 14 }}>
                <button className="btn btn-ghost" onClick={() => setEditing(false)}>
                  取消
                </button>
                <button className="btn btn-gold" disabled={saving} onClick={handleSaveEdit}>
                  <Save size={14} />
                  {saving ? '保存中…' : '保存更改'}
                </button>
              </div>
            </div>
          ) : (
            <div className="visit-grid">
              {/* Left: Polaroid Photo */}
              <div>
                <div className="polaroid" onClick={() => resident.photoUrl && setZoomPhoto(true)}>
                  {resident.photoUrl ? (
                    <img src={resident.photoUrl} alt={`${resident.nickname}的照片`} />
                  ) : (
                    <div
                      style={{
                        aspectRatio: '4 / 3',
                        borderRadius: 3,
                        background: 'linear-gradient(155deg, #16243d, #263954)',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        color: '#FCE9B8',
                        fontSize: 13,
                      }}
                    >
                      暂未上传照片
                    </div>
                  )}
                  <div className="polaroid-caption">
                    {resident.photoCaption || `${resident.nickname} · ${resident.checkinCity}`}
                  </div>
                </div>
                {resident.photoUrl && (
                  <div style={{ fontSize: 11, color: 'var(--ink-muted)', textAlign: 'center', marginTop: 8 }}>
                    点击拍立得可查看大图
                  </div>
                )}

                {resident.courtyardDecors.length > 0 && (
                  <div style={{ marginTop: 16 }}>
                    <div style={{ fontSize: 12, color: 'var(--gold-soft)', marginBottom: 6 }}>
                      朋友送来的庭院摆件
                    </div>
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                      {resident.courtyardDecors.map((d, i) => {
                        const meta = getCourtyardDecorMeta(d.type);
                        return (
                          <span key={i} className="stamp-badge" title={`来自 ${d.fromName}`}>
                            {meta.label} · {d.fromName}
                          </span>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>

              {/* Right: House Details & Visitors */}
              <div>
                <div className="visit-meta-row">
                  <span className="stamp-badge is-style">
                    {styleMeta.name} · {styleMeta.shortTag}
                  </span>
                  <span className="stamp-badge is-city">
                    <MapPin size={12} />
                    入住于 {formatCityLabel(resident.checkinCountry, resident.checkinCity)}
                  </span>
                  <span className="stamp-badge">
                    <Clock size={12} />
                    {formatCnDateTime(resident.createdAt)}
                  </span>
                </div>

                {crossCityKm > 0 && (
                  <div style={{ fontSize: 12.5, color: '#B7F0F3', marginBottom: 12 }}>
                    距你入住的城市约 {crossCityKm.toLocaleString()} km，此刻你们在小镇是相邻的屋檐。
                  </div>
                )}

                <div className="visit-bio-box">
                  「{resident.bioMessage || '圣诞快乐！欢迎来我门口喝杯热红酒。'}」
                </div>

                {resident.posterQuote && (
                  <div
                    style={{
                      padding: '10px 14px',
                      borderRadius: 12,
                      marginBottom: 12,
                      background: 'rgba(246, 208, 122, 0.1)',
                      border: '1px solid rgba(246, 208, 122, 0.35)',
                      fontSize: 13,
                      color: 'var(--gold-soft)',
                      fontFamily: 'var(--font-serif)',
                    }}
                  >
                    总图寄语 · 「{resident.posterQuote}」
                  </div>
                )}

                {/* Persistent Regional Ritual Badges */}
                {rituals.some((rt) => Boolean(slotDoneAt[rt.slot])) && (
                  <div className="visit-meta-row" style={{ marginBottom: 12 }}>
                    {rituals.map((rt, idx) =>
                      slotDoneAt[rt.slot] ? (
                        <span
                          key={rt.slot}
                          className={`stamp-badge ${idx === 0 ? 'is-city' : idx === 2 ? 'is-style' : ''}`}
                        >
                          {renderRitualIcon(rt.icon, 11)}
                          {rt.badge}
                        </span>
                      ) : null
                    )}
                  </div>
                )}

                {/* Mailbox Notes Section */}
                {ds.mailboxNotes.length > 0 && (
                  <div className="mailbox-box">
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 12.5, color: 'var(--gold-soft)' }}>
                        <Mail size={13} />
                        门口信箱（{ds.mailboxNotes.length} 封便签
                        {unreadMailCount > 0 ? ` · ${unreadMailCount} 封未读` : ''}）
                      </span>
                      {isOwner && unreadMailCount > 0 && (
                        <button className="chip" style={{ padding: '3px 9px', fontSize: 11 }} onClick={handleMarkMailboxRead}>
                          <CheckCheck size={12} />
                          标为已读
                        </button>
                      )}
                    </div>
                    <div className="visitor-list" style={{ marginTop: 4 }}>
                      {ds.mailboxNotes.slice(0, 5).map((n) => (
                        <div key={n.id} className="visitor-row" style={{ padding: '7px 10px' }}>
                          <div>
                            <div className="visitor-name" style={{ fontSize: 12 }}>
                              {n.authorName}
                              {!n.read && (
                                <span style={{ color: '#F6D07A', fontSize: 10.5, marginLeft: 6 }}>新信纸</span>
                              )}
                            </div>
                            <div className="visitor-sub" style={{ color: 'var(--ink-primary)' }}>
                              「{n.note}」
                            </div>
                          </div>
                          <div className="visitor-sub">{formatCnDateTime(n.createdAt).slice(5)}</div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                <div style={{ marginBottom: 16 }}>
                  <div style={{ fontSize: 12.5, color: 'var(--gold-soft)', marginBottom: 8 }}>
                    小屋专属互动（点击自动播放 3D 动效）
                  </div>
                  <div className="action-chips">
                    {rituals.map((rt) => (
                      <button
                        key={rt.slot}
                        className="chip"
                        disabled={acting}
                        style={{
                          borderColor: `${rt.accentColor}55`,
                        }}
                        onClick={() => onPlayRitual(rt)}
                      >
                        <span style={{ color: rt.accentColor, display: 'inline-flex', alignItems: 'center' }}>
                          {renderRitualIcon(rt.icon, 13)}
                        </span>
                        {rt.label}
                      </button>
                    ))}
                  </div>
                  <div style={{ display: 'flex', gap: 8 }}>
                    <input
                      className="input"
                      maxLength={40}
                      placeholder="往门口信箱塞一张 40 字以内的圣诞便签…"
                      value={noteInput}
                      onChange={(e) => setNoteInput(e.target.value)}
                    />
                    <button
                      className="btn btn-gold"
                      disabled={acting || !noteInput.trim()}
                      onClick={() => handleAction(null, true)}
                      style={{ whiteSpace: 'nowrap' }}
                    >
                      <Send size={13} />
                      投递便签
                    </button>
                  </div>
                </div>

                <div>
                  <div
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      fontSize: 12.5,
                      color: 'var(--gold-soft)',
                      marginBottom: 4,
                      gap: 8,
                      flexWrap: 'wrap',
                    }}
                  >
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                      <Users size={14} />
                      谁来看过
                      {resident.showVisitors !== false &&
                        `（${houseVisits.length} 位访客 · 累计 ${totalVisitTimes} 次）`}
                    </span>
                    <div style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
                      {isOwner && (
                        <button
                          className="chip"
                          style={{ padding: '3px 9px', fontSize: 11 }}
                          onClick={handleToggleVisitorsVisibility}
                        >
                          {resident.showVisitors !== false ? <EyeOff size={11} /> : <Eye size={11} />}
                          {resident.showVisitors !== false ? '隐藏访客记录' : '公开访客记录'}
                        </button>
                      )}
                      {resident.showVisitors !== false && otherResidentsCount > 0 && (
                        <span style={{ color: 'var(--ink-muted)', fontSize: 11.5 }}>
                          {Math.min(houseVisits.length, otherResidentsCount)}/{otherResidentsCount} 位朋友已串门
                        </span>
                      )}
                    </div>
                  </div>
                  <div style={{ fontSize: 11, color: 'var(--ink-muted)', marginBottom: 6 }}>
                    仅记录其他朋友来访，不记录本人，且每人每 1 小时内计 1 次
                  </div>

                  {resident.showVisitors === false ? (
                    <div style={{ fontSize: 12.5, color: 'var(--ink-muted)', padding: '10px 0' }}>
                      {isOwner
                        ? '你已隐藏「谁来看过」访客记录，可随时点击上方按钮重新公开。'
                        : '屋主已设置不展示「谁来看过」。'}
                    </div>
                  ) : houseVisits.length === 0 ? (
                    <div style={{ fontSize: 12.5, color: 'var(--ink-muted)', padding: '12px 0' }}>
                      还没有其他朋友登门，快邀请朋友来串门吧。
                    </div>
                  ) : (
                    <div className="visitor-list">
                      {houseVisits.map((v) => (
                        <div key={v.id} className="visitor-row">
                          <div>
                            <div className="visitor-name">
                              {v.visitorName}
                              {v.visitorCity && (
                                <span style={{ fontSize: 11, color: '#9DD6DA', marginLeft: 6 }}>
                                  {v.visitorCity}
                                </span>
                              )}
                              {v.visitCount > 1 && (
                                <span style={{ fontSize: 11, color: 'var(--gold-soft)', marginLeft: 6 }}>
                                  来过 {v.visitCount} 次
                                </span>
                              )}
                            </div>
                            {(v.doorstepAction || v.doorstepNote) && (
                              <div className="visitor-sub">
                                {v.doorstepAction
                                  ? getHouseRitualBySlot(resident.houseStyle, v.doorstepAction).visitorActionText
                                  : ''}
                                {v.doorstepAction && v.doorstepNote ? ' · ' : ''}
                                {v.doorstepNote ? `「${v.doorstepNote}」` : ''}
                              </div>
                            )}
                          </div>
                          <div className="visitor-sub">{formatCnDateTime(v.lastVisitedAt).slice(5)}</div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

      {zoomPhoto && resident.photoUrl && (
        <div
          className="lightbox"
          onClick={(e) => {
            e.stopPropagation();
            setZoomPhoto(false);
          }}
        >
          <img src={resident.photoUrl} alt={`${resident.nickname}的照片`} />
        </div>
      )}
    </div>
  );
}

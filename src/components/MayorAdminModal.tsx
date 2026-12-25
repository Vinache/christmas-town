import { useMemo, useState } from 'react';
import {
  Crown,
  Download,
  Gift,
  KeyRound,
  Lock,
  LogOut,
  MapPin,
  Megaphone,
  Move,
  RefreshCw,
  Save,
  Shield,
  Sparkles,
  Trash2,
  Unlock,
  Users,
  X,
} from 'lucide-react';
import { TOWN_CONFIG, formatCityLabel, formatCnDateTime, getHouseStyleMeta } from '../config/townConfig';
import { setStoredAdminToken, townApi } from '../api/client';
import type { Resident, TownSnapshot } from '../types/town';

interface MayorAdminModalProps {
  snapshot: TownSnapshot;
  isAdmin: boolean;
  onAdminChange: (next: boolean) => void;
  onStartPoolDraw: () => void;
  onViewDrawResults: () => void;
  onRefresh: () => Promise<void>;
  onToast: (msg: string) => void;
  onClose: () => void;
}

type AdminTab = 'overview' | 'residents' | 'content';

export function MayorAdminModal({
  snapshot,
  isAdmin,
  onAdminChange,
  onStartPoolDraw,
  onViewDrawResults,
  onRefresh,
  onToast,
  onClose,
}: MayorAdminModalProps) {
  const [tab, setTab] = useState<AdminTab>('overview');
  const [password, setPassword] = useState('');
  const [loggingIn, setLoggingIn] = useState(false);
  const [error, setError] = useState('');
  const [feedback, setFeedback] = useState('');

  // Town settings form
  const [townName, setTownName] = useState(snapshot.town.name);
  const [announcement, setAnnouncement] = useState(snapshot.town.announcement || '');
  const [regLocked, setRegLocked] = useState(Boolean(snapshot.town.registrationLocked));
  const [savingTown, setSavingTown] = useState(false);
  const [celebrateMsg, setCelebrateMsg] = useState('镇长点亮了全镇圣诞烟花庆典！');
  const [confirmResetInvite, setConfirmResetInvite] = useState(false);

  // Per-resident inline actions
  const [movingId, setMovingId] = useState<string | null>(null);
  const [targetSlotKey, setTargetSlotKey] = useState('');
  const [pinId, setPinId] = useState<string | null>(null);
  const [newPin, setNewPin] = useState('');
  const [confirmDeleteResId, setConfirmDeleteResId] = useState<string | null>(null);

  // Content cleanup confirmation
  const [confirmDelKey, setConfirmDelKey] = useState<string | null>(null);

  const vacantSlots = useMemo(() => {
    const occupied = new Set(snapshot.residents.map((r) => `${r.ringIndex}-${r.slotIndex}`));
    const list: Array<{ ringIndex: number; slotIndex: number; key: string; label: string }> = [];
    for (let i = 0; i < TOWN_CONFIG.ring1Slots; i++) {
      const key = `0-${i}`;
      if (!occupied.has(key)) list.push({ ringIndex: 0, slotIndex: i, key, label: `内环 #${i + 1}` });
    }
    for (let i = 0; i < TOWN_CONFIG.ring2SlotsPerRing; i++) {
      const key = `1-${i}`;
      if (!occupied.has(key)) list.push({ ringIndex: 1, slotIndex: i, label: `外环 #${i + 1}`, key });
    }
    return list;
  }, [snapshot.residents]);

  const poolGifts = snapshot.gifts.filter((g) => !g.recipientId);
  const sealedPoolCount = poolGifts.filter((g) => !g.openedAt).length;
  const poolDrawn = Boolean(snapshot.town.giftPoolDrawnAt);

  const handleLogin = async () => {
    if (!password.trim()) {
      setError('请输入镇长管理密码');
      return;
    }
    setLoggingIn(true);
    setError('');
    try {
      const { adminToken } = await townApi.adminLogin(password.trim());
      setStoredAdminToken(adminToken);
      onAdminChange(true);
      setPassword('');
      setFeedback('镇长身份验证成功！已解锁全部管理权限。');
      onToast('已进入镇长管理模式');
    } catch (err) {
      setError((err as Error).message || '密码错误');
    } finally {
      setLoggingIn(false);
    }
  };

  const handleLogout = async () => {
    try {
      await townApi.adminLogout();
    } catch {
      // ignore
    }
    setStoredAdminToken('');
    onAdminChange(false);
    setFeedback('');
    setError('');
    onToast('已退出镇长管理模式');
  };

  const handleSaveTown = async () => {
    setSavingTown(true);
    setError('');
    setFeedback('');
    try {
      await townApi.adminUpdateTown({
        name: townName.trim(),
        announcement: announcement.trim(),
        registrationLocked: regLocked,
      });
      await onRefresh();
      setFeedback('小镇设置已保存并同步给所有在线朋友！');
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setSavingTown(false);
    }
  };

  const handleCelebrate = async () => {
    setError('');
    try {
      await townApi.adminCelebrate(celebrateMsg.trim() || '镇长点亮了全镇圣诞烟花庆典！');
      setFeedback('已向全镇在线好友推送烟花庆典！');
    } catch (err) {
      setError((err as Error).message);
    }
  };

  const handleResetPool = async () => {
    setError('');
    try {
      const { town } = await townApi.resetGiftPool();
      await onRefresh();
      setFeedback(`已开启第 ${town.giftPoolRound} 轮公共交换奖池！`);
    } catch (err) {
      setError((err as Error).message);
    }
  };

  const handleResetInvite = async () => {
    setError('');
    try {
      const { invite } = await townApi.adminResetInvite();
      await onRefresh();
      setConfirmResetInvite(false);
      setFeedback(`主邀请链接已重置（旧链接立即作废），新邀请码：${invite.token}`);
    } catch (err) {
      setError((err as Error).message);
    }
  };

  const handleExportBackup = async () => {
    setError('');
    try {
      const data = await townApi.adminExportBackup();
      const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      const stamp = new Date().toISOString().slice(0, 10);
      a.href = url;
      a.download = `christmas-town-backup-${stamp}.json`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      setFeedback('已导出全镇 JSON 备份文件！');
    } catch (err) {
      setError((err as Error).message);
    }
  };

  const handleMoveResident = async (r: Resident) => {
    if (!targetSlotKey) return;
    const [ringStr, slotStr] = targetSlotKey.split('-');
    setError('');
    try {
      await townApi.adminMoveResident(r.id, Number(ringStr), Number(slotStr));
      await onRefresh();
      setMovingId(null);
      setTargetSlotKey('');
      setFeedback(`已将「${r.nickname}」的小屋迁至新地块！`);
    } catch (err) {
      setError((err as Error).message);
    }
  };

  const handleResetPin = async (r: Resident) => {
    const pin = newPin.trim();
    if (pin.length < 4 || pin.length > 12) {
      setError('新暗号长度需在 4 到 12 位之间');
      return;
    }
    setError('');
    try {
      await townApi.adminResetResidentPin(r.id, pin);
      setPinId(null);
      setNewPin('');
      setFeedback(`已为「${r.nickname}」重置找回暗号为：${pin}`);
    } catch (err) {
      setError((err as Error).message);
    }
  };

  const handleDeleteResident = async (r: Resident) => {
    setError('');
    try {
      await townApi.adminDeleteResident(r.id);
      await onRefresh();
      setConfirmDeleteResId(null);
      setFeedback(`已销号「${r.nickname}」并释放地块。`);
    } catch (err) {
      setError((err as Error).message);
    }
  };

  const handleDeleteContent = async (kind: 'message' | 'memory' | 'gift', id: string) => {
    setError('');
    try {
      if (kind === 'message') await townApi.adminDeleteMessage(id);
      if (kind === 'memory') await townApi.adminDeleteMemory(id);
      if (kind === 'gift') await townApi.adminDeleteGift(id);
      await onRefresh();
      setConfirmDelKey(null);
      setFeedback('已清理选定内容。');
    } catch (err) {
      setError((err as Error).message);
    }
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className={`modal-card ${isAdmin ? 'is-wide' : ''}`} onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <div>
            <h2 className="modal-title">
              <Crown size={18} color="#F6D07A" />
              镇长管理控制台
            </h2>
            <p className="modal-subtitle">
              独立管理员密码验证 · 与任何小屋账号完全解绑
            </p>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            {isAdmin && (
              <button
                type="button"
                className="btn btn-ghost"
                style={{ padding: '6px 12px', fontSize: 12 }}
                onClick={handleLogout}
              >
                <LogOut size={13} />
                退出镇长模式
              </button>
            )}
            <button className="modal-close" onClick={onClose} aria-label="关闭">
              <X size={18} />
            </button>
          </div>
        </div>

        <div className="modal-body">
          {error && <div className="error-banner">{error}</div>}
          {feedback && <div className="info-banner">{feedback}</div>}

          {!isAdmin ? (
            <div style={{ maxWidth: 420, margin: '8px auto' }}>
              <div
                className="info-banner"
                style={{
                  borderColor: 'rgba(246, 208, 122, 0.35)',
                  background: 'rgba(246, 208, 122, 0.08)',
                  color: 'var(--gold-soft)',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontWeight: 600, marginBottom: 4 }}>
                  <Shield size={14} />
                  管理员身份说明
                </div>
                镇长权限只认独立管理密码（环境变量 <code>ADMIN_PASSWORD</code>），不管你有没有盖小屋、用哪部手机，输对密码即可管理整座小镇。
              </div>

              <div className="field">
                <label className="field-label">镇长管理密码</label>
                <input
                  type="password"
                  className="input"
                  placeholder="请输入镇长管理密码"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') handleLogin();
                  }}
                  autoFocus
                />
              </div>

              <button
                type="button"
                className="btn btn-gold"
                style={{ width: '100%', padding: '11px 16px' }}
                disabled={loggingIn}
                onClick={handleLogin}
              >
                <Crown size={15} />
                {loggingIn ? '验证中…' : '验证密码进入控制台'}
              </button>
            </div>
          ) : (
            <>
              <div className="tabs">
                <button
                  type="button"
                  className={`tab-btn ${tab === 'overview' ? 'is-active' : ''}`}
                  onClick={() => setTab('overview')}
                >
                  <Shield size={14} />
                  小镇总控
                </button>
                <button
                  type="button"
                  className={`tab-btn ${tab === 'residents' ? 'is-active' : ''}`}
                  onClick={() => setTab('residents')}
                >
                  <Users size={14} />
                  居民管理（{snapshot.residents.length}）
                </button>
                <button
                  type="button"
                  className={`tab-btn ${tab === 'content' ? 'is-active' : ''}`}
                  onClick={() => setTab('content')}
                >
                  <Trash2 size={14} />
                  内容清理
                </button>
              </div>

              {/* TAB 1: OVERVIEW & TOWN CONTROLS */}
              {tab === 'overview' && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                  <div className="item-card">
                    <div className="admin-section-title">
                      <Megaphone size={14} />
                      小镇名称、全镇公告与入驻开关
                    </div>
                    <div className="field">
                      <label className="field-label">小镇名称</label>
                      <input
                        className="input"
                        maxLength={30}
                        value={townName}
                        onChange={(e) => setTownName(e.target.value)}
                      />
                    </div>
                    <div className="field">
                      <label className="field-label">全镇置顶公告（留空即隐藏）</label>
                      <input
                        className="input"
                        maxLength={120}
                        placeholder="例如：今晚 21:00 统一开奖，还没放礼物的朋友抓紧哦！"
                        value={announcement}
                        onChange={(e) => setAnnouncement(e.target.value)}
                      />
                    </div>
                    <label className="admin-toggle-row">
                      <input
                        type="checkbox"
                        checked={regLocked}
                        onChange={(e) => setRegLocked(e.target.checked)}
                      />
                      {regLocked ? <Lock size={14} color="#FFB3BA" /> : <Unlock size={14} color="#9EE6C8" />}
                      <span>
                        {regLocked
                          ? '已暂停新居民入驻（防止链接外传进入陌生人）'
                          : '允许新朋友通过邀请链接安家入驻'}
                      </span>
                    </label>
                    <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: 10 }}>
                      <button
                        type="button"
                        className="btn btn-gold"
                        disabled={savingTown}
                        onClick={handleSaveTown}
                      >
                        <Save size={14} />
                        {savingTown ? '保存中…' : '保存小镇设置'}
                      </button>
                    </div>
                  </div>

                  <div className="item-card">
                    <div className="admin-section-title">
                      <Sparkles size={14} />
                      全镇仪式与公共交换奖池
                    </div>
                    <div style={{ display: 'flex', gap: 8, marginBottom: 12, flexWrap: 'wrap' }}>
                      <input
                        className="input"
                        style={{ flex: 1, minWidth: 200 }}
                        maxLength={60}
                        value={celebrateMsg}
                        onChange={(e) => setCelebrateMsg(e.target.value)}
                      />
                      <button type="button" className="btn btn-primary" onClick={handleCelebrate}>
                        <Sparkles size={14} />
                        全镇放烟花庆典
                      </button>
                    </div>
                    <div className="admin-pool-bar">
                      <div style={{ fontSize: 12.5, color: 'var(--ink-secondary)' }}>
                        公共交换奖池：第 {snapshot.town.giftPoolRound || 1} 轮 ·{' '}
                        {poolDrawn
                          ? `已于 ${formatCnDateTime(snapshot.town.giftPoolDrawnAt!)} 统一开奖`
                          : `待开奖礼盒 ${sealedPoolCount} 份`}
                      </div>
                      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                        {!poolDrawn && sealedPoolCount > 0 && (
                          <button
                            type="button"
                            className="btn btn-gold"
                            style={{ padding: '6px 12px', fontSize: 12 }}
                            onClick={() => {
                              onClose();
                              onStartPoolDraw();
                            }}
                          >
                            <Gift size={13} />
                            立即统一开奖！
                          </button>
                        )}
                        {poolDrawn && (
                          <>
                            <button
                              type="button"
                              className="btn btn-gold"
                              style={{ padding: '6px 12px', fontSize: 12 }}
                              onClick={() => {
                                onClose();
                                onViewDrawResults();
                              }}
                            >
                              <Gift size={13} />
                              查看开奖结果
                            </button>
                            <button
                              type="button"
                              className="btn btn-ghost"
                              style={{ padding: '6px 12px', fontSize: 12 }}
                              onClick={handleResetPool}
                            >
                              开启新一轮奖池
                            </button>
                          </>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="item-card">
                    <div className="admin-section-title">
                      <Download size={14} />
                      安全与数据备份
                    </div>
                    <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'center' }}>
                      {confirmResetInvite ? (
                        <>
                          <span style={{ fontSize: 12.5, color: '#FFD2D8' }}>
                            确定作废所有旧邀请链接？
                          </span>
                          <button
                            type="button"
                            className="btn admin-danger-btn"
                            onClick={handleResetInvite}
                          >
                            确认重置
                          </button>
                          <button
                            type="button"
                            className="btn btn-ghost"
                            style={{ padding: '6px 12px', fontSize: 12 }}
                            onClick={() => setConfirmResetInvite(false)}
                          >
                            取消
                          </button>
                        </>
                      ) : (
                        <button
                          type="button"
                          className="btn btn-ghost"
                          onClick={() => setConfirmResetInvite(true)}
                        >
                          <RefreshCw size={14} />
                          重置主邀请链接（作废旧链接）
                        </button>
                      )}
                      <button type="button" className="btn btn-gold" onClick={handleExportBackup}>
                        <Download size={14} />
                        一键导出全镇数据备份 (JSON)
                      </button>
                    </div>
                    <div style={{ fontSize: 11.5, color: 'var(--ink-muted)', marginTop: 8 }}>
                      当前主邀请码：<code>{snapshot.masterInviteToken}</code>
                    </div>
                  </div>
                </div>
              )}

              {/* TAB 2: RESIDENT MANAGEMENT */}
              {tab === 'residents' && (
                <div>
                  {snapshot.residents.length === 0 ? (
                    <div style={{ textAlign: 'center', color: 'var(--ink-muted)', padding: '24px 0', fontSize: 13 }}>
                      还没有居民入驻。
                    </div>
                  ) : (
                    snapshot.residents.map((r) => {
                      const styleMeta = getHouseStyleMeta(r.houseStyle);
                      const isMoving = movingId === r.id;
                      const isResettingPin = pinId === r.id;
                      const isConfirmDel = confirmDeleteResId === r.id;
                      return (
                        <div key={r.id} className="item-card admin-row">
                          <div className="admin-row-head">
                            <div style={{ minWidth: 0 }}>
                              <div style={{ display: 'flex', alignItems: 'center', gap: 7, flexWrap: 'wrap' }}>
                                <span className="stamp-badge" style={{ padding: '2px 7px', fontSize: 11 }}>
                                  #{String(r.residentNumber).padStart(2, '0')}
                                </span>
                                <strong style={{ fontSize: 14.5, color: 'var(--ink-primary)' }}>
                                  {r.nickname}
                                </strong>
                                {r.realName ? (
                                  <span style={{ fontSize: 12, color: 'var(--gold-soft)' }}>
                                    （{r.realName}）
                                  </span>
                                ) : (
                                  <span style={{ fontSize: 11, color: '#FFBAC2' }}>未填真实姓名</span>
                                )}
                              </div>
                              <div className="admin-row-meta">
                                <span>{styleMeta.name} · {styleMeta.shortTag}</span>
                                <span>
                                  <MapPin size={11} style={{ verticalAlign: -1, marginRight: 2 }} />
                                  {formatCityLabel(r.checkinCountry, r.checkinCity)}
                                </span>
                                <span>{r.ringIndex === 0 ? '内环' : '外环'} #{r.slotIndex + 1}</span>
                              </div>
                            </div>

                            <div className="admin-row-actions">
                              <button
                                type="button"
                                className="chip"
                                onClick={() => {
                                  setMovingId(isMoving ? null : r.id);
                                  setPinId(null);
                                  setConfirmDeleteResId(null);
                                  setTargetSlotKey(vacantSlots[0]?.key || '');
                                }}
                              >
                                <Move size={12} />
                                挪地块
                              </button>
                              <button
                                type="button"
                                className="chip"
                                onClick={() => {
                                  setPinId(isResettingPin ? null : r.id);
                                  setMovingId(null);
                                  setConfirmDeleteResId(null);
                                  setNewPin('');
                                }}
                              >
                                <KeyRound size={12} />
                                重置暗号
                              </button>
                              {isConfirmDel ? (
                                <>
                                  <button
                                    type="button"
                                    className="btn admin-danger-btn"
                                    style={{ padding: '4px 10px', fontSize: 11.5 }}
                                    onClick={() => handleDeleteResident(r)}
                                  >
                                    确认销号？
                                  </button>
                                  <button
                                    type="button"
                                    className="chip"
                                    onClick={() => setConfirmDeleteResId(null)}
                                  >
                                    取消
                                  </button>
                                </>
                              ) : (
                                <button
                                  type="button"
                                  className="chip admin-chip-danger"
                                  onClick={() => {
                                    setConfirmDeleteResId(r.id);
                                    setMovingId(null);
                                    setPinId(null);
                                  }}
                                >
                                  <Trash2 size={12} />
                                  销号
                                </button>
                              )}
                            </div>
                          </div>

                          {isMoving && (
                            <div className="admin-inline-drawer">
                              {vacantSlots.length === 0 ? (
                                <span style={{ fontSize: 12, color: 'var(--ink-muted)' }}>当前没有空闲地块可移动。</span>
                              ) : (
                                <>
                                  <select
                                    className="select"
                                    style={{ width: 'auto', minWidth: 130, padding: '5px 10px', fontSize: 12 }}
                                    value={targetSlotKey}
                                    onChange={(e) => setTargetSlotKey(e.target.value)}
                                  >
                                    {vacantSlots.map((s) => (
                                      <option key={s.key} value={s.key}>
                                        {s.label}
                                      </option>
                                    ))}
                                  </select>
                                  <button
                                    type="button"
                                    className="btn btn-gold"
                                    style={{ padding: '5px 12px', fontSize: 12 }}
                                    onClick={() => handleMoveResident(r)}
                                  >
                                    确认移动
                                  </button>
                                </>
                              )}
                            </div>
                          )}

                          {isResettingPin && (
                            <div className="admin-inline-drawer">
                              <input
                                className="input"
                                style={{ width: 150, padding: '5px 10px', fontSize: 12 }}
                                placeholder="新暗号（4-12位）"
                                maxLength={12}
                                value={newPin}
                                onChange={(e) => setNewPin(e.target.value)}
                              />
                              <button
                                type="button"
                                className="btn btn-gold"
                                style={{ padding: '5px 12px', fontSize: 12 }}
                                onClick={() => handleResetPin(r)}
                              >
                                确认重置
                              </button>
                            </div>
                          )}
                        </div>
                      );
                    })
                  )}
                </div>
              )}

              {/* TAB 3: CONTENT CLEANUP */}
              {tab === 'content' && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
                  <div>
                    <div className="admin-section-title">
                      树上留言挂球（{snapshot.treeMessages.length}）
                    </div>
                    {snapshot.treeMessages.length === 0 ? (
                      <div style={{ fontSize: 12.5, color: 'var(--ink-muted)' }}>暂无留言。</div>
                    ) : (
                      snapshot.treeMessages.map((m) => {
                        const key = `msg-${m.id}`;
                        return (
                          <div key={m.id} className="item-card admin-compact-row">
                            <div style={{ minWidth: 0, flex: 1 }}>
                              <div style={{ fontSize: 12.5, color: 'var(--gold-soft)' }}>
                                {m.authorName} · {m.memoryTag || '留言'}
                              </div>
                              <div style={{ fontSize: 12.5, color: 'var(--ink-primary)', marginTop: 2 }}>
                                {m.content}
                              </div>
                            </div>
                            {confirmDelKey === key ? (
                              <div style={{ display: 'flex', gap: 6 }}>
                                <button
                                  type="button"
                                  className="btn admin-danger-btn"
                                  style={{ padding: '4px 9px', fontSize: 11 }}
                                  onClick={() => handleDeleteContent('message', m.id)}
                                >
                                  确认
                                </button>
                                <button type="button" className="chip" onClick={() => setConfirmDelKey(null)}>
                                  取消
                                </button>
                              </div>
                            ) : (
                              <button
                                type="button"
                                className="chip admin-chip-danger"
                                onClick={() => setConfirmDelKey(key)}
                              >
                                <Trash2 size={12} />
                                删除
                              </button>
                            )}
                          </div>
                        );
                      })
                    )}
                  </div>

                  <div>
                    <div className="admin-section-title">
                      共同回忆墙（{snapshot.memories.length}）
                    </div>
                    {snapshot.memories.length === 0 ? (
                      <div style={{ fontSize: 12.5, color: 'var(--ink-muted)' }}>暂无回忆卡片。</div>
                    ) : (
                      snapshot.memories.map((mem) => {
                        const key = `mem-${mem.id}`;
                        return (
                          <div key={mem.id} className="item-card admin-compact-row">
                            <div style={{ minWidth: 0, flex: 1 }}>
                              <div style={{ fontSize: 13, color: 'var(--ink-primary)', fontWeight: 500 }}>
                                {mem.title}
                              </div>
                              <div style={{ fontSize: 11.5, color: 'var(--ink-muted)', marginTop: 2 }}>
                                {mem.authorName} · {mem.memoryDate}
                                {mem.locationName ? ` · ${mem.locationName}` : ''}
                              </div>
                            </div>
                            {confirmDelKey === key ? (
                              <div style={{ display: 'flex', gap: 6 }}>
                                <button
                                  type="button"
                                  className="btn admin-danger-btn"
                                  style={{ padding: '4px 9px', fontSize: 11 }}
                                  onClick={() => handleDeleteContent('memory', mem.id)}
                                >
                                  确认
                                </button>
                                <button type="button" className="chip" onClick={() => setConfirmDelKey(null)}>
                                  取消
                                </button>
                              </div>
                            ) : (
                              <button
                                type="button"
                                className="chip admin-chip-danger"
                                onClick={() => setConfirmDelKey(key)}
                              >
                                <Trash2 size={12} />
                                删除
                              </button>
                            )}
                          </div>
                        );
                      })
                    )}
                  </div>

                  <div>
                    <div className="admin-section-title">
                      树下礼盒（{snapshot.gifts.length}）
                    </div>
                    {snapshot.gifts.length === 0 ? (
                      <div style={{ fontSize: 12.5, color: 'var(--ink-muted)' }}>暂无礼盒。</div>
                    ) : (
                      snapshot.gifts.map((g) => {
                        const key = `gift-${g.id}`;
                        return (
                          <div key={g.id} className="item-card admin-compact-row">
                            <div style={{ minWidth: 0, flex: 1 }}>
                              <div style={{ fontSize: 12.5, color: 'var(--ink-primary)' }}>
                                {g.senderName} → {g.recipientName || '公共奖池'}（{g.openedAt ? '已拆封/已开奖' : '封印中'}）
                              </div>
                              <div style={{ fontSize: 11.5, color: 'var(--ink-muted)', marginTop: 2 }}>
                                {g.payload.couponTitle || g.payload.note || g.payload.decorNote || g.giftType}
                              </div>
                            </div>
                            {confirmDelKey === key ? (
                              <div style={{ display: 'flex', gap: 6 }}>
                                <button
                                  type="button"
                                  className="btn admin-danger-btn"
                                  style={{ padding: '4px 9px', fontSize: 11 }}
                                  onClick={() => handleDeleteContent('gift', g.id)}
                                >
                                  确认
                                </button>
                                <button type="button" className="chip" onClick={() => setConfirmDelKey(null)}>
                                  取消
                                </button>
                              </div>
                            ) : (
                              <button
                                type="button"
                                className="chip admin-chip-danger"
                                onClick={() => setConfirmDelKey(key)}
                              >
                                <Trash2 size={12} />
                                删除
                              </button>
                            )}
                          </div>
                        );
                      })
                    )}
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}

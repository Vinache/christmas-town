import { useState } from 'react';
import {
  Camera,
  CheckCircle2,
  Compass,
  MapPin,
  Navigation,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  X,
} from 'lucide-react';
import { TOWN_CONFIG, formatCityLabel, getHouseStyleMeta } from '../config/townConfig';
import { compressImageFile, requestBrowserCoords, townApi } from '../api/client';
import { ThreePreviewCanvas } from './ThreePreviewCanvas';
import type { DoorDecor, HouseRegionGroup, HouseStyle, LocationInfo, Resident } from '../types/town';

interface OnboardingWizardProps {
  residents: Resident[];
  inviteToken?: string;
  initialSlot?: { ringIndex: number; slotIndex: number } | null;
  onHighlightSlots: (active: boolean, selectedSlot: { ringIndex: number; slotIndex: number } | null) => void;
  onComplete: (resident: Resident, authToken: string) => void;
  onClose: () => void;
}

function getNextFreeSlot(residents: Resident[]): { ringIndex: number; slotIndex: number } {
  const occupied = new Set(residents.map((r) => `${r.ringIndex}-${r.slotIndex}`));
  for (let i = 0; i < TOWN_CONFIG.ring1Slots; i++) {
    if (!occupied.has(`0-${i}`)) return { ringIndex: 0, slotIndex: i };
  }
  for (let i = 0; i < TOWN_CONFIG.ring2SlotsPerRing; i++) {
    if (!occupied.has(`1-${i}`)) return { ringIndex: 1, slotIndex: i };
  }
  return { ringIndex: 0, slotIndex: 0 };
}

export function OnboardingWizard({
  residents,
  inviteToken,
  initialSlot,
  onHighlightSlots,
  onComplete,
  onClose,
}: OnboardingWizardProps) {
  const [step, setStep] = useState<1 | 2 | 3 | 4>(1);
  const [location, setLocation] = useState<LocationInfo | null>(null);
  const [locLoading, setLocLoading] = useState(false);
  const [locError, setLocError] = useState('');
  const [showManualCity, setShowManualCity] = useState(false);

  const [houseStyle, setHouseStyle] = useState<HouseStyle>('guangdong');
  const [regionFilter, setRegionFilter] = useState<'all' | HouseRegionGroup>('all');
  const [slot, setSlot] = useState<{ ringIndex: number; slotIndex: number }>(
    () => initialSlot ?? getNextFreeSlot(residents)
  );
  const [nickname, setNickname] = useState('');
  const [realName, setRealName] = useState('');
  const [posterQuote, setPosterQuote] = useState('');
  const [bioMessage, setBioMessage] = useState('');
  const [photoDataUrl, setPhotoDataUrl] = useState<string | null>(null);
  const [photoCaption, setPhotoCaption] = useState('');
  const [frontDecor, setFrontDecor] = useState<DoorDecor>('snowman');
  const [recoveryPin, setRecoveryPin] = useState('');
  const [showVisitors, setShowVisitors] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState('');

  const ringIndex = residents.filter((r) => r.ringIndex === 0).length >= TOWN_CONFIG.ring1Slots ? 1 : 0;
  const totalSlots = ringIndex === 0 ? TOWN_CONFIG.ring1Slots : TOWN_CONFIG.ring2SlotsPerRing;
  const isTownFull = residents.length >= TOWN_CONFIG.maxResidents;

  const occupiedMap = new Map<number, Resident>();
  residents.filter((r) => r.ringIndex === ringIndex).forEach((r) => occupiedMap.set(r.slotIndex, r));

  const goStep = (next: 1 | 2 | 3 | 4) => {
    setStep(next);
    if (next === 3) {
      onHighlightSlots(true, slot);
    } else {
      onHighlightSlots(false, null);
    }
  };

  const handleIpLocation = async () => {
    setLocLoading(true);
    setLocError('');
    try {
      const { location: loc } = await townApi.resolveLocationByIp();
      setLocation(loc);
    } catch (err) {
      setLocError((err as Error).message || '自动识别失败，可尝试浏览器定位或手动选择城市');
      setShowManualCity(true);
    } finally {
      setLocLoading(false);
    }
  };

  const handleBrowserLocation = async () => {
    setLocLoading(true);
    setLocError('');
    try {
      const { lat, lng } = await requestBrowserCoords();
      const { location: loc } = await townApi.resolveLocationByCoords(lat, lng);
      setLocation(loc);
    } catch (err) {
      setLocError((err as Error).message || '浏览器定位未能完成');
      setShowManualCity(true);
    } finally {
      setLocLoading(false);
    }
  };

  const handlePhotoChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const compressed = await compressImageFile(file, 960, 0.82);
      setPhotoDataUrl(compressed);
    } catch (err) {
      setSubmitError((err as Error).message);
    }
  };

  const handlePickSlot = (slotIdx: number) => {
    const next = { ringIndex, slotIndex: slotIdx };
    setSlot(next);
    onHighlightSlots(true, next);
  };

  const handleSubmit = async () => {
    if (!location) {
      goStep(1);
      return;
    }
    if (!nickname.trim()) {
      setSubmitError('先给自己取一个朋友能认出来的昵称吧');
      return;
    }
    if (!realName.trim()) {
      setSubmitError('请填写真实姓名\\昵称（如公子、jjgg、大伟哥...等，乱填会销号！！！）');
      return;
    }
    setSubmitting(true);
    setSubmitError('');
    try {
      let hostedPhotoUrl: string | null = null;
      if (photoDataUrl) {
        const up = await townApi.uploadDataUrl(photoDataUrl);
        hostedPhotoUrl = up.url;
      }
      const { resident, authToken } = await townApi.createResident({
        nickname: nickname.trim(),
        realName: realName.trim(),
        houseStyle,
        ringIndex: slot.ringIndex,
        slotIndex: slot.slotIndex,
        frontDecor,
        photoUrl: hostedPhotoUrl,
        photoCaption: photoCaption.trim(),
        bioMessage: bioMessage.trim() || '圣诞夜快乐！欢迎随时来我的小屋坐坐。',
        posterQuote: posterQuote.trim(),
        location,
        recoveryPin: recoveryPin.trim() || undefined,
        inviteToken,
        showVisitors,
      });
      onHighlightSlots(false, null);
      onComplete(resident, authToken);
    } catch (err) {
      setSubmitError((err as Error).message || '入住失败，请稍后重试');
    } finally {
      setSubmitting(false);
    }
  };

  const stepLabels = ['共享城市', '房屋风格', '选定地块', '居民档案'];

  return (
    <div className="modal-backdrop">
      <div className="modal-card">
        <div className="modal-header">
          <div>
            <h2 className="modal-title">
              <Sparkles size={18} color="#F6D07A" />
              在圣诞小镇安家
            </h2>
            <p className="modal-subtitle">
              {residents.length === 0
                ? '你将成为小镇的第 1 位点灯人'
                : `已有 ${residents.length} 位朋友围树而居`}
            </p>
          </div>
          <button
            className="modal-close"
            onClick={() => {
              onHighlightSlots(false, null);
              onClose();
            }}
            aria-label="关闭"
          >
            <X size={18} />
          </button>
        </div>

        <div className="modal-body">
          <div className="stepper">
            {stepLabels.map((lbl, idx) => {
              const s = idx + 1;
              return (
                <div key={lbl} className="stepper-item">
                  <div className={`stepper-bar ${step > s ? 'is-done' : step === s ? 'is-active' : ''}`} />
                  <span className={`stepper-label ${step === s ? 'is-active' : ''}`}>{lbl}</span>
                </div>
              );
            })}
          </div>

          {isTownFull && (
            <div className="info-banner" style={{ marginBottom: 14, borderColor: 'rgba(246, 208, 122, 0.45)', background: 'rgba(246, 208, 122, 0.1)' }}>
              圣诞小镇 20 栋小屋已经全部住满啦！感谢每一位点亮灯火的朋友，你依然可以继续逛逛小镇、串门留便签与参加树下互动。
            </div>
          )}

          {step === 1 && (
            <div>
              <div className="info-banner">
                <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 4, fontWeight: 600 }}>
                  <ShieldCheck size={15} />
                  仅记录精确到「市」的位置信息
                </div>
                共享你的所在城市，小镇将为你盖上一枚出发城市邮戳，并统计朋友们跨越多少公里围坐在同一棵圣诞树旁。我们<strong>绝不保存</strong>街道地址或精确坐标。
              </div>

              {location ? (
                <div
                  style={{
                    padding: '18px 20px',
                    borderRadius: 16,
                    background: 'rgba(110, 211, 216, 0.12)',
                    border: '1px solid rgba(110, 211, 216, 0.42)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: 12,
                    marginBottom: 16,
                  }}
                >
                  <div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 6, color: '#B7F0F3', fontSize: 12 }}>
                      <CheckCircle2 size={14} />
                      已记录入住城市（
                      {location.source === 'browser'
                        ? '浏览器定位校准'
                        : location.source === 'manual'
                        ? '手动选择'
                        : 'IP 智能识别'}
                      ）
                    </div>
                    <div style={{ fontSize: 20, fontFamily: 'var(--font-serif)', marginTop: 4, color: '#FFF8EE' }}>
                      {formatCityLabel(location.country, location.city)}
                    </div>
                  </div>
                  <button className="btn btn-ghost" onClick={handleIpLocation} disabled={locLoading}>
                    <RefreshCw size={14} />
                    重新识别
                  </button>
                </div>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 10, marginBottom: 14 }}>
                  <button
                    className="btn btn-primary"
                    style={{ width: '100%', padding: '13px 18px', fontSize: 14.5 }}
                    onClick={handleIpLocation}
                    disabled={locLoading}
                  >
                    <MapPin size={16} />
                    {locLoading ? '正在识别你所在的城市…' : '共享我的 IP 所在城市'}
                  </button>
                  <button
                    className="btn btn-ghost"
                    style={{ width: '100%' }}
                    onClick={handleBrowserLocation}
                    disabled={locLoading}
                  >
                    <Navigation size={15} />
                    使用浏览器定位进一步校准城市
                  </button>
                </div>
              )}

              {locError && <div className="error-banner">{locError}</div>}

              {location && (
                <div style={{ display: 'flex', gap: 8, marginBottom: 10 }}>
                  <button className="chip" onClick={handleBrowserLocation} disabled={locLoading}>
                    <Navigation size={12} />
                    城市不准？用浏览器定位校准
                  </button>
                  <button className="chip" onClick={() => setShowManualCity((v) => !v)}>
                    手动切换城市
                  </button>
                </div>
              )}

              {showManualCity && (
                <div className="field" style={{ marginTop: 10 }}>
                  <label className="field-label">手动选择城市</label>
                  <select
                    className="select"
                    value={location?.city || ''}
                    onChange={(e) => {
                      const found = TOWN_CONFIG.fallbackCities.find((c) => c.city === e.target.value);
                      if (found) {
                        setLocation({ ...found, source: 'manual' });
                        setLocError('');
                      }
                    }}
                  >
                    <option value="">请选择你当前所在的城市…</option>
                    {TOWN_CONFIG.fallbackCities.map((c) => (
                      <option key={`${c.country}-${c.city}`} value={c.city}>
                        {formatCityLabel(c.country, c.city)}
                      </option>
                    ))}
                  </select>
                </div>
              )}
            </div>
          )}

          {step === 2 && (
            <div>
              <div style={{ marginBottom: 14 }}>
                <ThreePreviewCanvas
                  mode="house"
                  houseStyle={houseStyle}
                  doorDecor={frontDecor}
                  height={210}
                  label={`${getHouseStyleMeta(houseStyle).name} · 可拖动旋转预览真实3D小屋`}
                />
              </div>
              <p style={{ margin: '0 0 10px', fontSize: 13, color: 'var(--ink-secondary)' }}>
                按地区筛选并点击任意风格（共 {TOWN_CONFIG.houseStyles.length} 款），上方实时切换真实 3D 房屋造型：
              </p>
              <div className="region-filter-row" style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginBottom: 10 }}>
                {TOWN_CONFIG.houseRegionTabs.map((tab) => {
                  const count =
                    tab.id === 'all'
                      ? TOWN_CONFIG.houseStyles.length
                      : TOWN_CONFIG.houseStyles.filter((s) => s.regionGroup === tab.id).length;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      className={`chip ${regionFilter === tab.id ? 'is-active' : ''}`}
                      onClick={() => setRegionFilter(tab.id)}
                    >
                      {tab.label} ({count})
                    </button>
                  );
                })}
              </div>
              <div className="style-grid-scroll">
                <div className="style-grid">
                  {TOWN_CONFIG.houseStyles
                    .filter((s) => regionFilter === 'all' || s.regionGroup === regionFilter)
                    .map((s) => (
                      <button
                        key={s.id}
                        type="button"
                        className={`style-option ${houseStyle === s.id ? 'is-selected' : ''}`}
                        onClick={() => setHouseStyle(s.id)}
                      >
                        <div className="style-option-head">
                          <span className="style-dot" style={{ background: s.accent }} />
                          <span className="style-name">{s.name}</span>
                        </div>
                        <div className="style-sub">{s.subtitle}</div>
                        <div className="style-desc">{s.detail}</div>
                      </button>
                    ))}
                </div>
              </div>
            </div>
          )}

          {step === 3 && (
            <div style={{ textAlign: 'center' }}>
              <p style={{ margin: '0 0 8px', fontSize: 13, color: 'var(--ink-secondary)' }}>
                {ringIndex === 1
                  ? `第 1 环已住满，已为你开启第 2 环雪道 · 当前第 2 环 ${slot.slotIndex + 1} 号地块：`
                  : `围着中央圣诞树画一圈，选一块心仪的空地安家（当前第 ${slot.ringIndex + 1} 环 · ${slot.slotIndex + 1} 号地块）：`}
              </p>

              <div className="slot-radar">
                <div className="slot-radar-center">
                  <Sparkles size={16} />
                  <span>圣诞树</span>
                </div>
                {Array.from({ length: totalSlots }).map((_, i) => {
                  const angle = (i / totalSlots) * Math.PI * 2 - Math.PI / 2;
                  const x = 140 + Math.cos(angle) * 108;
                  const y = 140 + Math.sin(angle) * 108;
                  const occupant = occupiedMap.get(i);
                  const isSel = slot.ringIndex === ringIndex && slot.slotIndex === i;
                  return (
                    <button
                      key={i}
                      type="button"
                      disabled={Boolean(occupant)}
                      className={`slot-node ${occupant ? 'is-occupied' : isSel ? 'is-selected' : ''}`}
                      style={{ left: x, top: y }}
                      onClick={() => handlePickSlot(i)}
                      title={occupant ? `${occupant.nickname} · ${occupant.checkinCity}` : `${i + 1} 号空地`}
                    >
                      {occupant ? (
                        <span style={{ fontSize: 10 }}>{occupant.nickname.slice(0, 2)}</span>
                      ) : (
                        <span>{i + 1}</span>
                      )}
                    </button>
                  );
                })}
              </div>

              <button
                type="button"
                className="btn btn-ghost"
                onClick={() => {
                  const free = Array.from({ length: totalSlots })
                    .map((_, i) => i)
                    .filter((i) => !occupiedMap.has(i));
                  if (free.length > 0) {
                    handlePickSlot(free[Math.floor(Math.random() * free.length)]);
                  }
                }}
              >
                <Compass size={14} />
                帮我随机挑个好位置
              </button>
            </div>
          )}

          {step === 4 && (
            <div>
              {submitError && <div className="error-banner">{submitError}</div>}
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 165px', gap: 18, alignItems: 'start' }}>
                <div>
                  <div className="field">
                    <label className="field-label">你的昵称 *</label>
                    <input
                      className="input"
                      maxLength={18}
                      placeholder="比如：阿满、小北、Yuki"
                      value={nickname}
                      onChange={(e) => setNickname(e.target.value)}
                    />
                  </div>
                  <div className="field">
                    <label className="field-label">真实姓名\昵称 *</label>
                    <div
                      style={{
                        fontSize: 11.5,
                        lineHeight: 1.5,
                        color: '#FFD2D8',
                        marginBottom: 4,
                      }}
                    >
                      （如公子、jjgg、大伟哥...等，乱填会销号！！！）
                    </div>
                    <input
                      className="input"
                      required
                      maxLength={24}
                      placeholder="必填！请输入大家平时叫你的真实称呼"
                      value={realName}
                      onChange={(e) => setRealName(e.target.value)}
                      style={{ borderColor: 'rgba(201, 91, 99, 0.5)' }}
                    />
                  </div>
                  <div className="field">
                    <label className="field-label">留下一句话吧？！</label>
                    <div
                      style={{
                        fontSize: 11.5,
                        lineHeight: 1.55,
                        color: 'var(--gold-soft)',
                        opacity: 0.92,
                        marginBottom: 4,
                      }}
                    >
                      好好想想说什么！想说什么都可以，但是很重要！关系到总图导出！别担心啦，可以后面再改啦——
                    </div>
                    <textarea
                      className="textarea"
                      style={{
                        minHeight: 68,
                        borderColor: 'rgba(246, 208, 122, 0.45)',
                        background: 'rgba(246, 208, 122, 0.06)',
                      }}
                      maxLength={80}
                      placeholder="写下一句会印在圣诞小镇总图海报上的话…"
                      value={posterQuote}
                      onChange={(e) => setPosterQuote(e.target.value)}
                    />
                  </div>
                  <div className="field">
                    <label className="field-label">留给来访朋友的一句话</label>
                    <textarea
                      className="textarea"
                      maxLength={200}
                      placeholder="写一句圣诞祝福、今年近况或欢迎语…"
                      value={bioMessage}
                      onChange={(e) => setBioMessage(e.target.value)}
                    />
                  </div>
                  <div className="field">
                    <label className="field-label">门前小点缀（实时预览真实3D样式）</label>
                    <div style={{ marginBottom: 10 }}>
                      <ThreePreviewCanvas
                        mode="decor"
                        doorDecor={frontDecor}
                        height={138}
                        label={`${TOWN_CONFIG.doorDecors.find((d) => d.id === frontDecor)?.label || ''} · 可拖动旋转`}
                      />
                    </div>
                    <div className="action-chips" style={{ marginBottom: 0 }}>
                      {TOWN_CONFIG.doorDecors.map((d) => (
                        <button
                          key={d.id}
                          type="button"
                          className={`chip ${frontDecor === d.id ? 'is-selected' : ''}`}
                          onClick={() => setFrontDecor(d.id)}
                        >
                          <span>{d.label}</span>
                        </button>
                      ))}
                    </div>
                  </div>
                  <label
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: 8,
                      fontSize: 12.5,
                      color: 'var(--ink-secondary)',
                      marginTop: 12,
                      cursor: 'pointer',
                    }}
                  >
                    <input
                      type="checkbox"
                      checked={showVisitors}
                      onChange={(e) => setShowVisitors(e.target.checked)}
                    />
                    公开展示「谁来看过」访客记录（不记录本人，每 1 小时记 1 次）
                  </label>
                  <div className="field" style={{ marginTop: 12 }}>
                    <label className="field-label">4位找回暗号（选填，方便换设备编辑小屋）</label>
                    <input
                      className="input"
                      maxLength={6}
                      placeholder="例如：1225"
                      value={recoveryPin}
                      onChange={(e) => setRecoveryPin(e.target.value)}
                    />
                  </div>
                </div>

                <div>
                  <div className="polaroid" style={{ cursor: 'default', marginBottom: 10 }}>
                    {photoDataUrl ? (
                      <img src={photoDataUrl} alt="预览照片" />
                    ) : (
                      <div
                        style={{
                          aspectRatio: '4 / 3',
                          borderRadius: 3,
                          background: 'linear-gradient(155deg, #16243d, #263954)',
                          display: 'flex',
                          flexDirection: 'column',
                          alignItems: 'center',
                          justifyContent: 'center',
                          color: '#fce9b8',
                          gap: 6,
                          fontSize: 12,
                        }}
                      >
                        <Camera size={22} />
                        <span>上传你的照片</span>
                      </div>
                    )}
                    <div className="polaroid-caption">{photoCaption || (nickname || '我的拍立得')}</div>
                  </div>
                  <label
                    className="btn btn-ghost"
                    style={{ width: '100%', padding: '8px 10px', fontSize: 12, marginBottom: 8 }}
                  >
                    <Camera size={13} />
                    {photoDataUrl ? '更换照片' : '选择照片'}
                    <input type="file" accept="image/*" hidden onChange={handlePhotoChange} />
                  </label>
                  <input
                    className="input"
                    style={{ fontSize: 12, padding: '7px 10px' }}
                    maxLength={40}
                    placeholder="照片手写小注（选填）"
                    value={photoCaption}
                    onChange={(e) => setPhotoCaption(e.target.value)}
                  />
                </div>
              </div>
            </div>
          )}
        </div>

        <div className="modal-footer">
          <button
            className="btn btn-ghost"
            onClick={() => (step === 1 ? onClose() : goStep((step - 1) as 1 | 2 | 3 | 4))}
          >
            {step === 1 ? '稍后再说' : '上一步'}
          </button>

          {step < 4 ? (
            <button
              className="btn btn-gold"
              disabled={isTownFull || (step === 1 && !location)}
              onClick={() => goStep((step + 1) as 2 | 3 | 4)}
            >
              下一步
            </button>
          ) : (
            <button className="btn btn-primary" disabled={submitting || isTownFull} onClick={handleSubmit}>
              <Sparkles size={15} />
              {isTownFull ? '小镇已住满' : submitting ? '正在点亮小屋…' : '点亮小屋，正式安家'}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

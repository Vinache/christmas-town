import { Gift, Sparkles, X } from 'lucide-react';
import { getBoxStyleMeta, getCourtyardDecorMeta } from '../config/townConfig';
import type { GiftBox, Resident } from '../types/town';

interface PoolDrawResultModalProps {
  poolGifts: GiftBox[];
  viewer: Resident | null;
  drawnAt: string | null;
  onGuessSender: (giftId: string, guessedResidentId: string) => Promise<void>;
  onOpenGiftTab: () => void;
  onClose: () => void;
}

function giftSummary(g: GiftBox): string {
  if (g.giftType === 'coupon') return g.payload.couponTitle || '现实特权兑换券';
  if (g.giftType === 'courtyard_decor' && g.payload.decorType) {
    return `庭院摆件「${getCourtyardDecorMeta(g.payload.decorType).label}」`;
  }
  return g.payload.songTitle ? `共同回忆胶囊（${g.payload.songTitle}）` : '共同回忆胶囊';
}

export function PoolDrawResultModal({
  poolGifts,
  viewer,
  drawnAt,
  onGuessSender,
  onOpenGiftTab,
  onClose,
}: PoolDrawResultModalProps) {
  const openedPool = poolGifts.filter((g) => Boolean(g.openedAt));
  const myGift = viewer ? openedPool.find((g) => g.claimedById === viewer.id) : null;

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-card is-wide" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <div>
            <h2 className="modal-title">
              <Sparkles size={19} color="#F6D07A" />
              圣诞奖池开奖结果揭晓
            </h2>
            <p className="modal-subtitle">
              {drawnAt
                ? `共揭晓 ${openedPool.length} 份公共奖池礼物 · 祝大家圣诞快乐！`
                : `共 ${openedPool.length} 份奖池礼物`}
            </p>
          </div>
          <button className="modal-close" onClick={onClose} aria-label="关闭">
            <X size={18} />
          </button>
        </div>

        <div className="modal-body">
          {myGift && (
            <div
              className="item-card"
              style={{
                marginBottom: 18,
                background: 'linear-gradient(135deg, rgba(246,208,122,0.16), rgba(168,56,70,0.2))',
                borderColor: 'rgba(246,208,122,0.6)',
              }}
            >
              <div style={{ fontFamily: 'var(--font-serif)', fontSize: 17, color: 'var(--gold-soft)', marginBottom: 10 }}>
                🎉 你抽中了来自「{myGift.isAnonymous && !myGift.guessResult ? '神秘圣诞老人' : myGift.senderName}」的惊喜！
              </div>

              {myGift.giftType === 'coupon' && (
                <div className="voucher-card">
                  <h4 className="voucher-title">{myGift.payload.couponTitle}</h4>
                  <p className="voucher-rule">{myGift.payload.couponRule}</p>
                  <div className="voucher-code">
                    编号：{myGift.payload.couponCode || 'XMAS-2026'}
                  </div>
                </div>
              )}
              {myGift.giftType === 'memory_capsule' && (
                <div>
                  <p className="item-card-text">{myGift.payload.note}</p>
                  {myGift.payload.songTitle && (
                    <div style={{ fontSize: 12.5, color: '#B7F0F3', marginBottom: 6 }}>
                      回忆单曲：{myGift.payload.songTitle}
                    </div>
                  )}
                  {myGift.payload.imageUrl && (
                    <img src={myGift.payload.imageUrl} alt="回忆照片" style={{ maxWidth: 260, borderRadius: 10, marginBottom: 8, display: 'block' }} />
                  )}
                  {myGift.payload.audioUrl && (
                    <audio controls src={myGift.payload.audioUrl} style={{ width: '100%', maxWidth: 320 }} />
                  )}
                </div>
              )}
              {myGift.giftType === 'courtyard_decor' && myGift.payload.decorType && (
                <p className="item-card-text">
                  已为你摆放到小屋门口：<strong>{getCourtyardDecorMeta(myGift.payload.decorType).label}</strong> — {myGift.payload.decorNote}
                </p>
              )}

              {myGift.isAnonymous && !myGift.guessResult && myGift.guessCandidates && myGift.guessCandidates.length > 0 && (
                <div style={{ marginTop: 12, paddingTop: 10, borderTop: '1px dashed rgba(246,208,122,0.35)' }}>
                  <div style={{ fontSize: 12.5, color: 'var(--gold-soft)', marginBottom: 8 }}>
                    猜猜这位神秘圣诞老人是谁？{myGift.secretHint ? `（线索：${myGift.secretHint}）` : ''}
                  </div>
                  <div className="action-chips" style={{ marginBottom: 0 }}>
                    {myGift.guessCandidates.map((c) => (
                      <button
                        key={c.id}
                        className="btn btn-ghost"
                        style={{ padding: '6px 12px', fontSize: 12 }}
                        onClick={() => onGuessSender(myGift.id, c.id)}
                      >
                        {c.nickname} · {c.checkinCity}
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          <div style={{ fontSize: 13, fontWeight: 600, color: 'var(--gold-soft)', marginBottom: 10 }}>
            全部开奖名单
          </div>

          {openedPool.length === 0 ? (
            <div style={{ textAlign: 'center', fontSize: 13, color: 'var(--ink-muted)', padding: '24px 0' }}>
              暂无已开奖的奖池礼盒
            </div>
          ) : (
            openedPool.map((g, idx) => {
              const box = getBoxStyleMeta(g.boxStyle);
              const fromLabel = g.isAnonymous && !g.guessResult ? '神秘圣诞老人' : g.senderName;
              const delays = [0, 45, 85, 120, 150, 175];
              const delayMs = delays[Math.min(idx, delays.length - 1)];
              return (
                <div
                  key={g.id}
                  className="item-card stagger-reveal"
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: 12,
                    flexWrap: 'wrap',
                    animationDelay: `${delayMs}ms`,
                  }}
                >
                  <div style={{ display: 'inline-flex', alignItems: 'center', gap: 10 }}>
                    <span
                      style={{
                        width: 18,
                        height: 18,
                        borderRadius: 5,
                        background: box.body,
                        border: `2px solid ${box.ribbon}`,
                        flexShrink: 0,
                      }}
                    />
                    <div>
                      <div style={{ fontSize: 13.5, color: 'var(--ink-primary)', fontWeight: 500 }}>
                        <Gift size={13} style={{ marginRight: 5, verticalAlign: '-2px', color: '#F6D07A' }} />
                        {g.claimedByName || '幸运朋友'} 抽中了「{giftSummary(g)}」
                      </div>
                      <div style={{ fontSize: 12, color: 'var(--ink-muted)', marginTop: 2 }}>
                        来自：{fromLabel}
                        {g.guessResult ? `（竞猜${g.guessResult.correct ? '命中' : '已揭晓'}）` : ''}
                      </div>
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>

        <div className="modal-footer">
          <button className="btn btn-ghost" onClick={onOpenGiftTab}>
            前往树下礼物角
          </button>
          <button className="btn btn-gold" onClick={onClose}>
            太开心啦，关闭
          </button>
        </div>
      </div>
    </div>
  );
}

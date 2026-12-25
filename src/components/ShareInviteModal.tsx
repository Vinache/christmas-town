import { useState } from 'react';
import { Check, Copy, Eye, KeyRound, Mail, X } from 'lucide-react';
import { setStoredToken, townApi } from '../api/client';
import type { Resident } from '../types/town';

interface ShareInviteModalProps {
  masterInviteToken: string;
  me: Resident | null;
  residentCount: number;
  onRecovered: (resident: Resident, authToken: string) => void;
  onPreviewLetter: (token: string, customNote: string) => void;
  onClose: () => void;
}

export function ShareInviteModal({
  masterInviteToken,
  me,
  residentCount,
  onRecovered,
  onPreviewLetter,
  onClose,
}: ShareInviteModalProps) {
  const [tab, setTab] = useState<'invite' | 'recover'>('invite');
  const [customNote, setCustomNote] = useState('我在圣诞树旁边给你留了一盏暖暖的灯，快来放一栋属于你的小屋吧！');
  const [generatedToken, setGeneratedToken] = useState(masterInviteToken);
  const [generating, setGenerating] = useState(false);
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState('');

  // Recover tab
  const [nickname, setNickname] = useState('');
  const [pin, setPin] = useState('');
  const [recovering, setRecovering] = useState(false);

  const shareUrl = `${window.location.origin}/?invite=${encodeURIComponent(generatedToken)}`;

  const handleGenerate = async () => {
    setGenerating(true);
    setError('');
    try {
      const { invite } = await townApi.createInvite(customNote.trim());
      setGeneratedToken(invite.token);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setGenerating(false);
    }
  };

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setError('复制失败，请手动选中链接复制');
    }
  };

  const handleRecover = async () => {
    if (!nickname.trim() || !pin.trim()) return;
    setRecovering(true);
    setError('');
    try {
      const { resident, authToken } = await townApi.recoverByPin(nickname.trim(), pin.trim());
      setStoredToken(authToken);
      onRecovered(resident, authToken);
      onClose();
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setRecovering(false);
    }
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-card" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <div>
            <h2 className="modal-title">
              <Mail size={18} color="#F6D07A" />
              邀请好友加入小镇
            </h2>
            <p className="modal-subtitle">
              好友打开链接拆封后，第一眼将看到「你被邀请了！」火漆信笺
            </p>
          </div>
          <button className="modal-close" onClick={onClose} aria-label="关闭">
            <X size={18} />
          </button>
        </div>

        <div className="tabs-bar">
          <button className={`tab-btn ${tab === 'invite' ? 'is-active' : ''}`} onClick={() => setTab('invite')}>
            <Mail size={14} />
            生成邀请链接
          </button>
          <button className={`tab-btn ${tab === 'recover' ? 'is-active' : ''}`} onClick={() => setTab('recover')}>
            <KeyRound size={14} />
            老居民换设备找回
          </button>
        </div>

        <div className="modal-body">
          {error && <div className="error-banner">{error}</div>}

          {tab === 'invite' ? (
            <div>
              <div className="field">
                <label className="field-label">写在邀请信里的欢迎语</label>
                <textarea
                  className="textarea"
                  maxLength={120}
                  value={customNote}
                  onChange={(e) => setCustomNote(e.target.value)}
                />
              </div>

              {(me || residentCount === 0) && (
                <div style={{ marginBottom: 14 }}>
                  <button className="btn btn-gold" disabled={generating} onClick={handleGenerate}>
                    {generating ? '生成中…' : '生成附带此欢迎语的专属链接'}
                  </button>
                </div>
              )}

              <div className="field">
                <label className="field-label">邀请链接（发给朋友或微信群）</label>
                <div style={{ display: 'flex', gap: 8 }}>
                  <input className="input" readOnly value={shareUrl} onFocus={(e) => e.currentTarget.select()} />
                  <button className="btn btn-primary" onClick={handleCopy} style={{ whiteSpace: 'nowrap' }}>
                    {copied ? <Check size={14} /> : <Copy size={14} />}
                    {copied ? '已复制' : '复制'}
                  </button>
                </div>
              </div>

              <button
                className="btn btn-ghost"
                style={{ width: '100%', marginTop: 6 }}
                onClick={() => onPreviewLetter(generatedToken, customNote)}
              >
                <Eye size={14} />
                预览好友打开信封看到的效果
              </button>
            </div>
          ) : (
            <div>
              <p style={{ fontSize: 13, color: 'var(--ink-secondary)', marginTop: 0 }}>
                如果你曾在其他手机或电脑入住过小镇，输入你的昵称和当时设置的 4 位暗号即可重新连接自己的小屋。
              </p>
              <div className="field">
                <label className="field-label">你的昵称</label>
                <input className="input" value={nickname} onChange={(e) => setNickname(e.target.value)} placeholder="入住时的昵称" />
              </div>
              <div className="field">
                <label className="field-label">找回暗号</label>
                <input className="input" value={pin} onChange={(e) => setPin(e.target.value)} placeholder="比如：1225" />
              </div>
              <button className="btn btn-primary" disabled={recovering} onClick={handleRecover}>
                {recovering ? '正在找回…' : '找回我的小屋'}
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

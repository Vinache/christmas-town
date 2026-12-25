import { useState } from 'react';
import { Sparkles, Users } from 'lucide-react';
import type { InviteInfo } from '../types/town';
import { soundscape } from '../audio/soundscape';

interface InviteLetterModalProps {
  invite: InviteInfo;
  onAccept: () => void;
  onBrowseOnly: () => void;
}

export function InviteLetterModal({ invite, onAccept, onBrowseOnly }: InviteLetterModalProps) {
  const [opened, setOpened] = useState(false);

  const handleOpenSeal = () => {
    soundscape.playWaxSeal();
    setOpened(true);
  };

  if (!opened) {
    return (
      <div className="modal-backdrop">
        <div className="invite-envelope-shell">
          <h2 className="invite-envelope-title">Christmas Town Invitation</h2>
          <p className="invite-envelope-desc">
            你收到了一封来自 <strong>{invite.inviterName}</strong> 的雪夜圣诞邀请信
          </p>
          <button className="wax-seal-btn" onClick={handleOpenSeal}>
            点击拆封
          </button>
          <div style={{ fontSize: 12, color: 'var(--ink-muted)' }}>
            点击火漆印章展开信笺（同时轻启冬夜八音盒）
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="modal-backdrop">
      <div className="letter-hero-card">
        {/* Mandatory first sentence verbatim per user requirement */}
        <h1 className="letter-first-sentence">你被邀请了！</h1>
        <div className="letter-divider" />
        <p className="letter-note">
          「{invite.customNote || '我在圣诞树旁边给你留了一盏暖暖的灯，快来放置一栋属于你的小屋吧！'}」
        </p>
        <div className="letter-meta">
          <Users size={14} />
          <span>
            {invite.townName || '我们的圣诞小镇'} · 已有 {invite.residentCount ?? 0} 位朋友点亮灯火
          </span>
          {invite.treeStageName && <span>· {invite.treeStageName}</span>}
        </div>
        <p className="letter-from">
          邀请人：<strong>{invite.inviterName}</strong>
        </p>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12, alignItems: 'center' }}>
          <button
            className="btn btn-primary"
            style={{ width: '100%', padding: '13px 20px', fontSize: 15 }}
            onClick={onAccept}
          >
            <Sparkles size={16} />
            接受邀请，前往圣诞小镇
          </button>
          <button className="btn-link" onClick={onBrowseOnly}>
            先逛逛小镇再安家
          </button>
        </div>
      </div>
    </div>
  );
}

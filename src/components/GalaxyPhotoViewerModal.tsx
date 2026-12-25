import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, MapPin, User, X } from 'lucide-react';
import type { GalaxyPhotoItem, PhotoScreenRect } from '../types/town';

interface GalaxyPhotoViewerModalProps {
  photos: GalaxyPhotoItem[];
  index: number;
  originRect: PhotoScreenRect | null;
  getLiveRect?: (photoIndex: number) => PhotoScreenRect | null;
  onChangeIndex: (nextIndex: number) => void;
  onClose: () => void;
}

type ViewerPhase = 'opening' | 'open' | 'closing';

interface OutgoingGhost {
  id: number;
  imageUrl: string;
  title: string;
  startRect: DOMRect;
  destRect: PhotoScreenRect | null;
  dir: 'next' | 'prev';
}

const EASE_OUT = 'cubic-bezier(0.23, 1, 0.32, 1)';
const ENTER_MS = 440;
const SWITCH_MS = 420;
const EXIT_MS = 280;

function prefersReducedMotion(): boolean {
  if (typeof window === 'undefined' || !window.matchMedia) return false;
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

export function GalaxyPhotoViewerModal({
  photos,
  index,
  originRect,
  getLiveRect,
  onChangeIndex,
  onClose,
}: GalaxyPhotoViewerModalProps) {
  const touchStartRef = useRef<{ x: number; t: number } | null>(null);
  const polaroidRef = useRef<HTMLDivElement | null>(null);
  const ghostRef = useRef<HTMLDivElement | null>(null);
  const closingRef = useRef(false);
  const hasOpenedRef = useRef(false);
  const closeTimerRef = useRef<number | null>(null);
  const ghostTimerRef = useRef<number | null>(null);
  const auraTimerRef = useRef<number | null>(null);
  const pendingSwitchRef = useRef<{
    dir: 'next' | 'prev';
    originRect: PhotoScreenRect | null;
  } | null>(null);

  const [phase, setPhase] = useState<ViewerPhase>('opening');
  const [isFlying, setIsFlying] = useState(true);
  const [outgoingGhost, setOutgoingGhost] = useState<OutgoingGhost | null>(null);

  const total = photos.length;
  const safeIndex = total > 0 ? ((index % total) + total) % total : 0;
  const item = photos[safeIndex];

  const computeDelta = (rect: PhotoScreenRect, target: DOMRect) => {
    const origCx = rect.x + rect.width / 2;
    const origCy = rect.y + rect.height / 2;
    const targetCx = target.left + target.width / 2;
    const targetCy = target.top + target.height / 2;
    const dx = origCx - targetCx;
    const dy = origCy - targetCy;
    const scale = Math.max(0.16, Math.min(0.85, rect.width / Math.max(1, target.width)));
    const rotateDeg = Math.max(-22, Math.min(22, rect.rotateDeg));
    const rotateY = dx >= 0 ? -18 : 18;
    return { dx, dy, scale, rotateDeg, rotateY };
  };

  const pulseAura = (durationMs: number) => {
    setIsFlying(true);
    if (auraTimerRef.current) window.clearTimeout(auraTimerRef.current);
    auraTimerRef.current = window.setTimeout(() => {
      setIsFlying(false);
      auraTimerRef.current = null;
    }, Math.max(140, durationMs - 60));
  };

  // Mount FLIP: fly directly from clicked 3D orbiting photo screen rect to screen center
  useLayoutEffect(() => {
    if (hasOpenedRef.current) return;
    const el = polaroidRef.current;
    if (!el) return;
    hasOpenedRef.current = true;

    const reduced = prefersReducedMotion();
    const target = el.getBoundingClientRect();
    let raf1 = 0;
    let raf2 = 0;

    if (reduced) {
      el.style.transition = 'none';
      el.style.opacity = '0';
      el.style.transform = 'none';
      setIsFlying(false);
    } else if (originRect && target.width > 10 && target.height > 10) {
      const { dx, dy, scale, rotateDeg, rotateY } = computeDelta(originRect, target);
      el.style.transition = 'none';
      el.style.opacity = '0.96';
      el.style.transform = `translate3d(${dx}px, ${dy}px, 0) scale(${scale}) rotate(${rotateDeg}deg) perspective(1100px) rotateY(${rotateY}deg)`;
      pulseAura(ENTER_MS);
    } else {
      el.style.transition = 'none';
      el.style.opacity = '0';
      el.style.transform = 'translate3d(0, 18px, 0) scale(0.9)';
      pulseAura(ENTER_MS);
    }

    el.getBoundingClientRect();

    raf1 = requestAnimationFrame(() => {
      raf2 = requestAnimationFrame(() => {
        if (closingRef.current) return;
        setPhase('open');
        if (reduced) {
          el.style.transition = 'opacity 180ms ease';
          el.style.opacity = '1';
        } else {
          el.style.transition = `transform ${ENTER_MS}ms ${EASE_OUT}, opacity 240ms ${EASE_OUT}`;
          el.style.opacity = '1';
          el.style.transform =
            'translate3d(0, 0, 0) scale(1) rotate(0deg) perspective(1100px) rotateY(0deg)';
        }
      });
    });

    return () => {
      cancelAnimationFrame(raf1);
      cancelAnimationFrame(raf2);
    };
  }, [originRect]);

  // Switch FLIP: incoming next/prev photo flies from its live 3D spot (or starfield wing) to center
  useLayoutEffect(() => {
    if (!hasOpenedRef.current || !pendingSwitchRef.current) return;
    const { dir, originRect: inRect } = pendingSwitchRef.current;
    pendingSwitchRef.current = null;

    const el = polaroidRef.current;
    if (!el || closingRef.current) return;

    const reduced = prefersReducedMotion();
    if (reduced) {
      el.style.transition = 'none';
      el.style.opacity = '0.25';
      el.style.transform = 'none';
      el.getBoundingClientRect();
      requestAnimationFrame(() => {
        el.style.transition = 'opacity 180ms ease';
        el.style.opacity = '1';
      });
      return;
    }

    const target = el.getBoundingClientRect();
    let dx: number;
    let dy: number;
    let scale: number;
    let rotateDeg: number;
    let rotateY: number;

    if (inRect && target.width > 10 && target.height > 10) {
      ({ dx, dy, scale, rotateDeg, rotateY } = computeDelta(inRect, target));
    } else {
      const wing = Math.min(window.innerWidth * 0.42, 420);
      dx = dir === 'next' ? wing : -wing;
      dy = -window.innerHeight * 0.14;
      scale = 0.3;
      rotateDeg = dir === 'next' ? 14 : -14;
      rotateY = dir === 'next' ? -22 : 22;
    }

    el.style.transition = 'none';
    el.style.opacity = '0.94';
    el.style.transform = `translate3d(${dx}px, ${dy}px, 0) scale(${scale}) rotate(${rotateDeg}deg) perspective(1100px) rotateY(${rotateY}deg)`;
    pulseAura(SWITCH_MS);

    el.getBoundingClientRect();

    let raf1 = 0;
    let raf2 = 0;
    raf1 = requestAnimationFrame(() => {
      raf2 = requestAnimationFrame(() => {
        if (closingRef.current) return;
        el.style.transition = `transform ${SWITCH_MS}ms ${EASE_OUT}, opacity 200ms ${EASE_OUT}`;
        el.style.opacity = '1';
        el.style.transform =
          'translate3d(0, 0, 0) scale(1) rotate(0deg) perspective(1100px) rotateY(0deg)';
      });
    });

    return () => {
      cancelAnimationFrame(raf1);
      cancelAnimationFrame(raf2);
    };
  }, [safeIndex]);

  // Animate outgoing ghost flying smoothly back toward its 3D galaxy spot (asymmetric snappier exit)
  useLayoutEffect(() => {
    const g = outgoingGhost;
    const el = ghostRef.current;
    if (!g || !el) return;

    el.style.transition = 'none';
    el.style.opacity = '0.96';
    el.style.transform =
      'translate3d(0, 0, 0) scale(1) rotate(0deg) perspective(1100px) rotateY(0deg)';

    el.getBoundingClientRect();

    const raf = requestAnimationFrame(() => {
      if (g.destRect) {
        const { dx, dy, scale, rotateDeg, rotateY } = computeDelta(g.destRect, g.startRect);
        el.style.transition = `transform ${EXIT_MS}ms ${EASE_OUT}, opacity ${EXIT_MS - 20}ms ${EASE_OUT}`;
        el.style.transform = `translate3d(${dx}px, ${dy}px, 0) scale(${scale}) rotate(${rotateDeg}deg) perspective(1100px) rotateY(${rotateY}deg)`;
        el.style.opacity = '0.08';
      } else {
        const exitX = g.dir === 'next' ? -360 : 360;
        const exitRot = g.dir === 'next' ? -14 : 14;
        el.style.transition = `transform ${EXIT_MS}ms ${EASE_OUT}, opacity 230ms ${EASE_OUT}`;
        el.style.transform = `translate3d(${exitX}px, -80px, 0) scale(0.32) rotate(${exitRot}deg)`;
        el.style.opacity = '0';
      }
    });

    return () => cancelAnimationFrame(raf);
  }, [outgoingGhost]);

  useEffect(() => {
    return () => {
      if (closeTimerRef.current) window.clearTimeout(closeTimerRef.current);
      if (ghostTimerRef.current) window.clearTimeout(ghostTimerRef.current);
      if (auraTimerRef.current) window.clearTimeout(auraTimerRef.current);
    };
  }, []);

  const requestClose = useCallback(() => {
    if (closingRef.current) return;
    closingRef.current = true;
    setPhase('closing');
    setOutgoingGhost(null);
    if (ghostTimerRef.current) {
      window.clearTimeout(ghostTimerRef.current);
      ghostTimerRef.current = null;
    }

    const el = polaroidRef.current;
    const reduced = prefersReducedMotion();
    if (reduced && el) {
      el.style.transition = 'opacity 180ms ease';
      el.style.opacity = '0';
      closeTimerRef.current = window.setTimeout(onClose, 190);
      return;
    }

    const dest = getLiveRect?.(safeIndex) ?? originRect;
    if (el && dest) {
      const currentRect = el.getBoundingClientRect();
      const { dx, dy, scale, rotateDeg, rotateY } = computeDelta(dest, currentRect);
      setIsFlying(true);
      el.style.transition = `transform ${EXIT_MS}ms ${EASE_OUT}, opacity ${EXIT_MS - 20}ms ${EASE_OUT}`;
      el.style.transform = `translate3d(${dx}px, ${dy}px, 0) scale(${scale}) rotate(${rotateDeg}deg) perspective(1100px) rotateY(${rotateY}deg)`;
      el.style.opacity = '0.16';
      closeTimerRef.current = window.setTimeout(onClose, EXIT_MS + 15);
    } else if (el) {
      el.style.transition = `transform 200ms ${EASE_OUT}, opacity 200ms ${EASE_OUT}`;
      el.style.transform = 'translate3d(0, 14px, 0) scale(0.92)';
      el.style.opacity = '0';
      closeTimerRef.current = window.setTimeout(onClose, 210);
    } else {
      onClose();
    }
  }, [getLiveRect, onClose, originRect, safeIndex]);

  const switchPhoto = useCallback(
    (dir: 'next' | 'prev') => {
      if (total <= 1 || closingRef.current || !item) return;
      const nextIdx =
        dir === 'next' ? (safeIndex + 1) % total : (safeIndex - 1 + total) % total;

      const startRect = polaroidRef.current?.getBoundingClientRect() ?? null;
      const destRect = getLiveRect?.(safeIndex) ?? null;
      const inRect = getLiveRect?.(nextIdx) ?? null;

      pendingSwitchRef.current = { dir, originRect: inRect };

      if (!prefersReducedMotion() && startRect && startRect.width > 10 && startRect.height > 10) {
        if (ghostTimerRef.current) window.clearTimeout(ghostTimerRef.current);
        setOutgoingGhost({
          id: Date.now() + Math.floor(Math.random() * 1000),
          imageUrl: item.imageUrl,
          title: item.title,
          startRect,
          destRect,
          dir,
        });
        ghostTimerRef.current = window.setTimeout(() => {
          setOutgoingGhost(null);
          ghostTimerRef.current = null;
        }, EXIT_MS + 20);
      }

      onChangeIndex(nextIdx);
    },
    [getLiveRect, item, onChangeIndex, safeIndex, total]
  );

  const goPrev = useCallback(() => switchPhoto('prev'), [switchPhoto]);
  const goNext = useCallback(() => switchPhoto('next'), [switchPhoto]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'ArrowLeft') goPrev();
      else if (e.key === 'ArrowRight') goNext();
      else if (e.key === 'Escape') requestClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [goNext, goPrev, requestClose]);

  if (!item) return null;

  const isChromeVisible = phase === 'open';

  return (
    <div
      className={`galaxy-viewer-backdrop ${phase === 'open' ? 'is-open' : phase === 'closing' ? 'is-closing' : ''}`}
      onTouchStart={(e) => {
        const x = e.touches[0]?.clientX;
        if (x !== undefined) touchStartRef.current = { x, t: performance.now() };
      }}
      onTouchEnd={(e) => {
        const start = touchStartRef.current;
        if (!start) return;
        touchStartRef.current = null;
        const endX = e.changedTouches[0]?.clientX ?? start.x;
        const dx = endX - start.x;
        const dt = Math.max(1, performance.now() - start.t);
        const velocity = Math.abs(dx) / dt;
        // Velocity-aware swipe (fast flicks or sustained drags both work cleanly)
        if (velocity > 0.14 || Math.abs(dx) > 50) {
          if (dx > 0) goPrev();
          else goNext();
        }
      }}
    >
      {/* GPU-composited scrim: fixed blur, animated pure opacity */}
      <div className="galaxy-viewer-scrim" onClick={requestClose} />

      {/* Outgoing Polaroid ghost flying back toward its 3D galaxy position */}
      {outgoingGhost && (
        <div
          key={outgoingGhost.id}
          ref={ghostRef}
          className="galaxy-viewer-ghost is-flying"
          style={{
            left: outgoingGhost.startRect.left,
            top: outgoingGhost.startRect.top,
            width: outgoingGhost.startRect.width,
            height: outgoingGhost.startRect.height,
          }}
        >
          <div className="galaxy-viewer-img-wrap" style={{ height: '100%' }}>
            <img
              src={outgoingGhost.imageUrl}
              alt={outgoingGhost.title || '星海回忆照片'}
              className="galaxy-viewer-img"
            />
          </div>
        </div>
      )}

      <div className="galaxy-viewer-stage" onClick={(e) => e.stopPropagation()}>
        {/* Top floating bar */}
        <div
          className={`galaxy-viewer-chrome galaxy-viewer-header ${isChromeVisible ? 'is-visible' : ''}`}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap', minWidth: 0 }}>
            <h2 className="modal-title" style={{ fontSize: 18, margin: 0 }}>
              {item.title || '星海回忆照片'}
            </h2>
            <span className="stamp-badge">{item.sourceLabel}</span>
            <span style={{ fontSize: 12, color: 'var(--ink-muted)' }}>
              {safeIndex + 1} / {total}
            </span>
          </div>
          <button className="modal-close" onClick={requestClose} aria-label="关闭">
            <X size={18} />
          </button>
        </div>

        {/* Center flying Polaroid row */}
        <div className="galaxy-viewer-center-row">
          {total > 1 && (
            <button
              type="button"
              className={`hud-icon-btn galaxy-viewer-arrow is-left galaxy-viewer-chrome ${isChromeVisible ? 'is-visible' : ''}`}
              onClick={goPrev}
              aria-label="上一张"
              title="上一张"
            >
              <ChevronLeft size={22} color="#FCE9B8" />
            </button>
          )}

          <div
            ref={polaroidRef}
            className={`galaxy-viewer-polaroid ${isFlying ? 'is-flying' : ''}`}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="galaxy-viewer-img-wrap">
              <img
                src={item.imageUrl}
                alt={item.title || '星海回忆照片'}
                className="galaxy-viewer-img"
              />
            </div>
          </div>

          {total > 1 && (
            <button
              type="button"
              className={`hud-icon-btn galaxy-viewer-arrow is-right galaxy-viewer-chrome ${isChromeVisible ? 'is-visible' : ''}`}
              onClick={goNext}
              aria-label="下一张"
              title="下一张"
            >
              <ChevronRight size={22} color="#FCE9B8" />
            </button>
          )}
        </div>

        {/* Bottom frosted caption card */}
        <div
          className={`galaxy-viewer-chrome galaxy-viewer-caption ${isChromeVisible ? 'is-visible' : ''}`}
        >
          <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 10, marginBottom: 6, fontSize: 12.5 }}>
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5, color: '#FCE9B8', fontWeight: 500 }}>
              <User size={13} />
              放置人：{item.authorName}
              {item.authorRealName ? `（${item.authorRealName}）` : ''}
            </span>
            {item.city && (
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4, color: '#9DD6DA' }}>
                <MapPin size={12} />
                {item.city}
              </span>
            )}
            {item.date && <span style={{ color: 'var(--ink-muted)' }}>{item.date}</span>}
          </div>
          <p
            style={{
              margin: 0,
              fontSize: 14.5,
              lineHeight: 1.65,
              color: 'var(--ink-primary)',
              fontFamily: 'var(--font-serif)',
            }}
          >
            「{item.caption || item.title || '一张珍贵的圣诞回忆。'}」
          </p>
        </div>
      </div>
    </div>
  );
}

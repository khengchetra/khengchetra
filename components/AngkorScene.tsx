'use client';

import { useEffect, useRef, useState } from 'react';
import type { HudState } from '@/lib/angkor3d/engine';

type Engine = {
  togglePause: () => boolean;
  setActive: (on: boolean) => void;
  dispose: () => void;
};

/**
 * Live 3D Angkor Wat sunrise (three.js engine in lib/angkor3d).
 * `embedded` = page background: no orbit/zoom, pointer parallax, and rendering
 * stops whenever the scene is scrolled out of view.
 */
export default function AngkorScene({
  embedded = false,
  className = '',
  onHint,
}: {
  embedded?: boolean;
  className?: string;
  onHint?: (show: boolean) => void;
}) {
  const hostRef = useRef<HTMLDivElement>(null);
  const [ready, setReady] = useState(false);
  const [error, setError] = useState(false);
  const hintRef = useRef(onHint);
  hintRef.current = onHint;

  useEffect(() => {
    let cancelled = false;
    let engine: Engine | null = null;
    let io: IntersectionObserver | null = null;
    let lastHint = false;

    const onHud = (s: HudState) => {
      if (s.showHint !== lastHint) {
        lastHint = s.showHint;
        hintRef.current?.(s.showHint);
      }
    };

    import('@/lib/angkor3d/engine')
      .then(({ createAngkor3D, T_END }) => {
        const host = hostRef.current;
        if (cancelled || !host) return;
        const params = new URLSearchParams(location.search);
        const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
        // reduced motion: skip the construction flyover and open on the finished sunrise view
        const startAt = parseFloat(params.get('t') || '') || (reduced ? T_END + 4 : 0);
        engine = createAngkor3D(host, onHud, startAt, { embedded });
        setReady(true);

        if (embedded) {
          io = new IntersectionObserver(([e]) => engine?.setActive(e.isIntersecting), { threshold: 0 });
          io.observe(host);
        }
      })
      .catch(() => setError(true));

    const onKey = (e: KeyboardEvent) => {
      if (!embedded && e.code === 'Space' && engine) {
        e.preventDefault();
        engine.togglePause();
      }
    };
    window.addEventListener('keydown', onKey);

    return () => {
      cancelled = true;
      window.removeEventListener('keydown', onKey);
      io?.disconnect();
      engine?.dispose();
    };
  }, [embedded]);

  return (
    <div className={`overflow-hidden bg-black ${className || 'relative'}`}>
      <div
        ref={hostRef}
        className={`absolute inset-0 [&>canvas]:block ${embedded ? 'pointer-events-none' : ''}`}
      />
      {/* fade in from black once the engine is running */}
      <div
        className={`absolute inset-0 bg-black pointer-events-none transition-opacity duration-[2500ms] ${
          ready ? 'opacity-0' : 'opacity-100'
        }`}
      />
      {error && (
        <div className="absolute inset-0 grid place-items-center text-sm text-white/60">
          3D is not supported on this device.
        </div>
      )}
    </div>
  );
}

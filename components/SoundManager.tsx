'use client';

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { FaVolumeMute, FaVolumeUp } from 'react-icons/fa';

interface SoundApi {
  enabled: boolean;
  toggle: () => void;
  playClick: () => void;
  playHover: () => void;
  playWhoosh: () => void;
}

const noop = () => {};
const SoundContext = createContext<SoundApi>({
  enabled: false,
  toggle: noop,
  playClick: noop,
  playHover: noop,
  playWhoosh: noop,
});

export function useSound() {
  return useContext(SoundContext);
}

/**
 * Small synth engine built on the Web Audio API (oscillators only — no
 * shipped audio files). The AudioContext and the ambient pad are created
 * lazily on the first user gesture (any click/key/touch on the page, or the
 * toggle button), which satisfies browser autoplay restrictions while still
 * feeling automatic to the user.
 */
export function SoundProvider({ children }: { children: React.ReactNode }) {
  const [enabled, setEnabled] = useState(false);
  const enabledRef = useRef(false);
  const ctxRef = useRef<AudioContext | null>(null);
  const masterRef = useRef<GainNode | null>(null);

  const ensureEngine = useCallback(() => {
    if (ctxRef.current) return ctxRef.current;

    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    const ctx = new AudioCtx();

    const master = ctx.createGain();
    master.gain.value = 0;
    master.connect(ctx.destination);

    // Ambient sci-fi hum: two slightly detuned low oscillators through a
    // lowpass filter, slowly swept by an LFO. Left running forever once
    // created — only the master gain is ramped to mute/unmute.
    const ambientGain = ctx.createGain();
    ambientGain.gain.value = 0.05;
    ambientGain.connect(master);

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 700;
    filter.connect(ambientGain);

    [110, 110.6].forEach((freq) => {
      const osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.value = freq;
      osc.connect(filter);
      osc.start();
    });

    const lfo = ctx.createOscillator();
    lfo.frequency.value = 0.06;
    const lfoGain = ctx.createGain();
    lfoGain.gain.value = 260;
    lfo.connect(lfoGain);
    lfoGain.connect(filter.frequency);
    lfo.start();

    ctxRef.current = ctx;
    masterRef.current = master;
    return ctx;
  }, []);

  const setSound = useCallback(
    (next: boolean) => {
      const ctx = ensureEngine();
      if (ctx.state === 'suspended') ctx.resume();
      const master = masterRef.current!;
      const now = ctx.currentTime;
      master.gain.cancelScheduledValues(now);
      master.gain.linearRampToValueAtTime(next ? 0.7 : 0, now + 0.35);
      enabledRef.current = next;
      setEnabled(next);
    },
    [ensureEngine]
  );

  const toggle = useCallback(() => {
    setSound(!enabledRef.current);
  }, [setSound]);

  // Browsers block audio until a user gesture happens, so we can't truly
  // autoplay on mount. Instead, the very first click/key/touch anywhere on
  // the page silently turns sound on, so the user never has to find and
  // press the toggle button themselves.
  useEffect(() => {
    let armed = true;
    const enableOnFirstInteraction = () => {
      if (!armed) return;
      armed = false;
      setSound(true);
    };
    const events: (keyof WindowEventMap)[] = ['pointerdown', 'keydown', 'touchstart'];
    events.forEach((evt) => window.addEventListener(evt, enableOnFirstInteraction, { once: true }));
    return () => {
      armed = false;
      events.forEach((evt) => window.removeEventListener(evt, enableOnFirstInteraction));
    };
  }, [setSound]);

  const blip = useCallback(
    (freqStart: number, freqEnd: number, duration: number, gain: number, type: OscillatorType = 'sine') => {
      const ctx = ctxRef.current;
      const master = masterRef.current;
      if (!enabled || !ctx || !master) return;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      const now = ctx.currentTime;
      osc.type = type;
      osc.frequency.setValueAtTime(freqStart, now);
      osc.frequency.exponentialRampToValueAtTime(Math.max(freqEnd, 1), now + duration);
      g.gain.setValueAtTime(0, now);
      g.gain.linearRampToValueAtTime(gain, now + 0.01);
      g.gain.exponentialRampToValueAtTime(0.0001, now + duration);
      osc.connect(g);
      g.connect(master);
      osc.start(now);
      osc.stop(now + duration + 0.02);
    },
    [enabled]
  );

  const playClick = useCallback(() => blip(680, 480, 0.08, 0.2), [blip]);
  const playHover = useCallback(() => blip(1100, 1300, 0.035, 0.05), [blip]);
  const playWhoosh = useCallback(() => blip(520, 160, 0.4, 0.13, 'triangle'), [blip]);

  const api = useMemo<SoundApi>(
    () => ({ enabled, toggle, playClick, playHover, playWhoosh }),
    [enabled, toggle, playClick, playHover, playWhoosh]
  );

  return <SoundContext.Provider value={api}>{children}</SoundContext.Provider>;
}

export function SoundToggle() {
  const { enabled, toggle } = useSound();
  return (
    <button
      type="button"
      onClick={toggle}
      aria-label={enabled ? 'Mute sound' : 'Enable sound'}
      aria-pressed={enabled}
      className="fixed bottom-5 right-5 z-[60] w-12 h-12 rounded-full glass-nav flex items-center justify-center text-white/80 hover:text-cyan-300 transition-colors shadow-[0_8px_32px_-8px_rgba(0,0,0,0.7)]"
    >
      {enabled ? <FaVolumeUp /> : <FaVolumeMute />}
    </button>
  );
}

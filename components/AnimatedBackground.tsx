'use client';

import React from 'react';
import { motion } from 'framer-motion';

const STAR_COUNT_DESKTOP = 60;
const STAR_COUNT_MOBILE = 28;

const Star = ({ top, left, scale }: { top: string; left: string; scale: number }) => (
  <motion.div
    className="absolute w-1 h-1 rounded-full bg-cyan-100"
    style={{ top, left }}
    initial={{ opacity: 0.1 }}
    animate={{ opacity: [0.1, 0.9, 0.1] }}
    transition={{
      duration: Math.random() * 3 + 2,
      repeat: Infinity,
      ease: 'easeInOut',
      delay: Math.random() * 2,
    }}
  >
    <div style={{ transform: `scale(${scale})` }} className="w-full h-full rounded-full bg-inherit" />
  </motion.div>
);

export default function AnimatedBackground() {
  // Star positions are randomized client-side only (after mount) so the
  // server-rendered markup — which can't know window size or use Math.random
  // without diverging from the client — always matches on hydration.
  const [stars, setStars] = React.useState<{ id: number; top: string; left: string; scale: number }[]>([]);

  React.useEffect(() => {
    const count = window.innerWidth < 640 ? STAR_COUNT_MOBILE : STAR_COUNT_DESKTOP;
    setStars(
      Array.from({ length: count }, (_, i) => ({
        id: i,
        top: `${Math.random() * 100}%`,
        left: `${Math.random() * 100}%`,
        scale: Math.random() * 0.8 + 0.3,
      }))
    );
  }, []);

  return (
    <div className="fixed inset-0 overflow-hidden pointer-events-none z-[-1] bg-[#030305]">
      {/* Personal heritage motif — Angkor Wat silhouette, kept subtle behind the tech grid */}
      <img
        src="/aw.png"
        alt=""
        aria-hidden="true"
        className="absolute inset-0 w-full h-full object-cover opacity-[0.06] grayscale"
        style={{ mixBlendMode: 'screen' }}
      />

      {/* Mesh-gradient glows */}
      <div
        className="absolute -top-40 -left-40 w-[60vw] h-[60vw] max-w-[700px] max-h-[700px] rounded-full opacity-40 blur-[100px] animate-drift-a"
        style={{ background: 'radial-gradient(circle, rgba(34,211,238,0.55) 0%, transparent 70%)' }}
      />
      <div
        className="absolute top-1/3 -right-40 w-[55vw] h-[55vw] max-w-[650px] max-h-[650px] rounded-full opacity-30 blur-[100px] animate-drift-b"
        style={{ background: 'radial-gradient(circle, rgba(236,72,153,0.5) 0%, transparent 70%)' }}
      />
      <div
        className="absolute bottom-0 left-1/4 w-[50vw] h-[50vw] max-w-[600px] max-h-[600px] rounded-full opacity-30 blur-[100px] animate-drift-c"
        style={{ background: 'radial-gradient(circle, rgba(168,85,247,0.5) 0%, transparent 70%)' }}
      />

      {/* High-tech grid */}
      <div className="absolute inset-0 bg-grid" />

      {/* Base vignette */}
      <div className="absolute inset-0 bg-gradient-to-b from-transparent via-transparent to-black/60" />

      {stars.map((star) => (
        <Star key={star.id} top={star.top} left={star.left} scale={star.scale} />
      ))}
    </div>
  );
}

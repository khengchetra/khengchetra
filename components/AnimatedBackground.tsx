// components/AnimatedBackground.tsx
'use client';

import React from 'react';
import { motion } from 'framer-motion';

const Star = ({ top, left, scale = 1 }: { top: string; left: string; scale?: number }) => (
  <motion.div
    className="absolute w-1 h-1 bg-white rounded-full"
    style={{ top, left }}
    initial={{ opacity: 0.1, scale }}
    animate={{
      opacity: [0.1, 1, 0.1],
      scale: [scale, scale * 1.2, scale],
    }}
    transition={{
      duration: Math.random() * 3 + 2,
      repeat: Infinity,
      ease: 'easeInOut',
    }}
  />
);

const ShootingStar = () => {
  const startX = Math.random() * 100;
  const startY = Math.random() * 50;

  return (
    <motion.div
      className="absolute w-24 h-1 bg-gradient-to-r from-cyan-400/0 via-cyan-300 to-cyan-400/0"
      style={{
        top: `${startY}%`,
        left: `${startX}%`,
        rotate: Math.random() * 30 + 15,
      }}
      initial={{ opacity: 0, x: -100, y: -100 }}
      animate={{
        opacity: [0, 1, 0],
        x: 2000,
        y: 2000,
      }}
      transition={{
        duration: Math.random() * 2 + 1,
        repeat: Infinity,
        repeatDelay: Math.random() * 10 + 5,
        ease: 'easeOut',
      }}
    />
  );
};

const Planet = ({
  top,
  left,
  size,
  color,
  rings = false,
  glowColor,
}: {
  top: string;
  left: string;
  size: number;
  color: string;
  rings?: boolean;
  glowColor: string;
}) => (
  <motion.div
    className="absolute rounded-full"
    style={{
      top,
      left,
      width: size,
      height: size,
      background: color,
      boxShadow: `0 0 40px 20px ${glowColor}`,
    }}
    initial={{ scale: 0, rotate: 0 }}
    animate={{
      scale: [1, 1.05, 1],
      rotate: 360,
    }}
    transition={{
      scale: {
        duration: 4,
        repeat: Infinity,
        ease: 'easeInOut',
      },
      rotate: {
        duration: Math.random() * 100 + 50,
        repeat: Infinity,
        ease: 'linear',
      },
    }}
  >
    {rings && (
      <motion.div
        className="absolute inset-0 border-2 border-white/30 rounded-full"
        style={{
          top: '-30%',
          left: '-30%',
          width: '160%',
          height: '160%',
        }}
        animate={{
          rotate: -360,
        }}
        transition={{
          duration: 80,
          repeat: Infinity,
          ease: 'linear',
        }}
      />
    )}
  </motion.div>
);

const Galaxy = ({ top, left, size }: { top: string; left: string; size: number }) => (
  <motion.div
    className="absolute rounded-full opacity-40"
    style={{
      top,
      left,
      width: size,
      height: size,
      background: 'radial-gradient(circle at 30% 30%, rgba(138,43,226,0.8), rgba(75,0,130,0.4) 40%, transparent 70%)',
      filter: 'blur(10px)',
    }}
    initial={{ scale: 0, opacity: 0 }}
    animate={{
      scale: [1, 1.2, 1],
      opacity: [0.3, 0.6, 0.3],
      rotate: 360,
    }}
    transition={{
      duration: 20,
      repeat: Infinity,
      ease: 'easeInOut',
    }}
  />
);

const Moon = () => (
  <motion.div
    className="absolute w-24 h-24 sm:w-32 sm:h-32 rounded-full"
    style={{
      top: '50px',
      right: '50px',
      background: 'radial-gradient(circle at 65% 35%, #fff, #f4f4f4 30%, #d3d3d3 60%, #a8a8a8)',
      boxShadow: `
        0 0 60px 20px rgba(255,255,255,0.2),
        0 0 100px 40px rgba(255,255,255,0.1),
        inset -8px -8px 20px rgba(0,0,0,0.2)
      `,
    }}
    initial={{ scale: 0.8 }}
    animate={{
      scale: [0.8, 0.85, 0.8],
      rotate: 360,
    }}
    transition={{
      scale: {
        duration: 8,
        repeat: Infinity,
        ease: 'easeInOut',
      },
      rotate: {
        duration: 200,
        repeat: Infinity,
        ease: 'linear',
      },
    }}
  />
);

export default function AnimatedBackground() {
  const stars = Array.from({ length: typeof window !== 'undefined' && window.innerWidth < 640 ? 50 : 100 }, (_, i) => ({
    id: i,
    top: `${Math.random() * 100}%`,
    left: `${Math.random() * 100}%`,
    scale: Math.random() * 0.8 + 0.2,
  }));

  const shootingStars = Array.from({ length: 8 }, (_, i) => ({
    id: i,
  }));

  const planets = [
    {
      top: '20%',
      left: '10%',
      size: 30,
      color: 'radial-gradient(circle at 30% 30%, #ff6b6b, #ee5a24)',
      glowColor: 'rgba(255,107,107,0.3)',
    },
    {
      top: '70%',
      left: '15%',
      size: 50,
      color: 'radial-gradient(circle at 40% 40%, #74b9ff, #0984e3)',
      glowColor: 'rgba(116,185,255,0.3)',
      rings: true,
    },
    {
      top: '30%',
      left: '80%',
      size: 40,
      color: 'radial-gradient(circle at 35% 35%, #55efc4, #00b894)',
      glowColor: 'rgba(85,239,196,0.3)',
    },
    {
      top: '80%',
      left: '75%',
      size: 25,
      color: 'radial-gradient(circle at 45% 45%, #ffeaa7, #fdcb6e)',
      glowColor: 'rgba(255,234,167,0.3)',
    },
  ];

  const galaxies = [
    { top: '10%', left: '50%', size: 150 },
    { top: '60%', left: '30%', size: 120 },
    { top: '40%', left: '70%', size: 140 },
    { top: '85%', left: '60%', size: 100 },
  ];

  return (
    <div className="fixed inset-0 overflow-hidden pointer-events-none z-[-1]">
      <img
        src="/aw.png"
        alt="Angkor Wat Silhouette"
        className="absolute inset-0 w-full h-full object-cover opacity-10"
        style={{
          zIndex: -1,
          filter: 'grayscale(100%)',
          mixBlendMode: 'overlay',
        }}
      />
      <div className="absolute inset-0 bg-gradient-to-br from-black via-purple-900/10 to-blue-900/10" />
      <div
        className="absolute inset-0 opacity-20"
        style={{
          background: `
            radial-gradient(circle at 20% 80%, rgba(138,43,226,0.3) 0%, transparent 50%),
            radial-gradient(circle at 80% 20%, rgba(255,20,147,0.2) 0%, transparent 50%),
            radial-gradient(circle at 40% 40%, rgba(30,144,255,0.2) 0%, transparent 50%)
          `,
        }}
      />
      <Moon />
      {galaxies.map((galaxy, index) => (
        <Galaxy
          key={index}
          top={galaxy.top}
          left={galaxy.left}
          size={galaxy.size}
        />
      ))}
      {planets.map((planet, index) => (
        <Planet
          key={index}
          top={planet.top}
          left={planet.left}
          size={planet.size}
          color={planet.color}
          rings={planet.rings}
          glowColor={planet.glowColor}
        />
      ))}
      {stars.map((star) => (
        <Star key={star.id} top={star.top} left={star.left} scale={star.scale} />
      ))}
      {shootingStars.map((star) => (
        <ShootingStar key={star.id} />
      ))}
      {Array.from({ length: 15 }, (_, i) => (
        <motion.div
          key={i}
          className="absolute w-2 h-2 bg-gray-400 rounded-full opacity-60"
          style={{
            top: `${Math.random() * 100}%`,
            left: `${Math.random() * 100}%`,
          }}
          animate={{
            y: [0, -20, 0],
            x: [0, 10, 0],
            rotate: 360,
          }}
          transition={{
            duration: Math.random() * 10 + 5,
            repeat: Infinity,
            ease: 'easeInOut',
          }}
        />
      ))}
    </div>
  );
}
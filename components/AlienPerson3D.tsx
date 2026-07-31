'use client';

import { useMemo, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { Float, Sparkles } from '@react-three/drei';
import * as THREE from 'three';
import { useDocScrollProgress, usePointerPosition } from '@/lib/deviceHooks';

type AlienPalette = { skin: string; suit: string; aura: string; eye: string };

const ALIEN_PALETTES: AlienPalette[] = [
  { skin: '#a7f3d0', suit: '#1e293b', aura: '#34d399', eye: '#facc15' },
  { skin: '#c4b5fd', suit: '#24243f', aura: '#a855f7', eye: '#22d3ee' },
];

/** Anchors keep aliens parked near the screen corners, away from the robots' diagonal flight path. */
const ANCHORS: [number, number][] = [
  [-0.78, 0.55],
  [0.8, -0.5],
];

function SphereRimGlow({ position, radius, scale, color }: { position: [number, number, number]; radius: number; scale: number; color: string }) {
  return (
    <mesh position={position} scale={scale}>
      <sphereGeometry args={[radius, 20, 20]} />
      <meshBasicMaterial color={color} transparent opacity={0.22} side={THREE.BackSide} toneMapped={false} />
    </mesh>
  );
}

function AlienBody({ palette }: { palette: AlienPalette }) {
  return (
    <group position={[0, -0.15, 0]} dispose={null}>
      {/* cranium */}
      <mesh position={[0, 1.35, 0]} scale={[0.85, 1.05, 0.9]}>
        <sphereGeometry args={[0.42, 24, 24]} />
        <meshStandardMaterial color={palette.skin} metalness={0.1} roughness={0.45} />
      </mesh>
      <SphereRimGlow position={[0, 1.35, 0]} radius={0.42} scale={1.12} color={palette.aura} />
      {/* eyes */}
      {[-1, 1].map((side) => (
        <mesh key={side} position={[0.18 * side, 1.32, 0.34]} rotation={[0, 0, side * 0.25]} scale={[0.16, 0.09, 0.05]}>
          <sphereGeometry args={[1, 16, 16]} />
          <meshStandardMaterial color={palette.eye} emissive={palette.eye} emissiveIntensity={2.2} toneMapped={false} />
        </mesh>
      ))}
      {/* neck */}
      <mesh position={[0, 0.98, 0]}>
        <cylinderGeometry args={[0.08, 0.08, 0.14, 10]} />
        <meshStandardMaterial color="#334155" metalness={0.6} roughness={0.35} />
      </mesh>
      {/* slender robed torso */}
      <mesh position={[0, 0.45, 0]}>
        <cylinderGeometry args={[0.32, 0.22, 0.95, 16]} />
        <meshStandardMaterial color={palette.suit} metalness={0.4} roughness={0.4} />
      </mesh>
      {/* glowing collar seam */}
      <mesh position={[0, 0.86, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[0.19, 0.015, 8, 24]} />
        <meshStandardMaterial color={palette.aura} emissive={palette.aura} emissiveIntensity={2} toneMapped={false} />
      </mesh>
      {/* arms */}
      {[-1, 1].map((side) => (
        <group key={side} position={[0.36 * side, 0.65, 0]} rotation={[0, 0, side * 0.18]}>
          <mesh position={[0, -0.32, 0]}>
            <cylinderGeometry args={[0.045, 0.035, 0.6, 8]} />
            <meshStandardMaterial color={palette.suit} metalness={0.4} roughness={0.4} />
          </mesh>
          <mesh position={[0, -0.66, 0]}>
            <sphereGeometry args={[0.06, 12, 12]} />
            <meshStandardMaterial color={palette.skin} metalness={0.1} roughness={0.45} />
          </mesh>
        </group>
      ))}
      {/* hover disc */}
      <mesh position={[0, -0.35, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <cylinderGeometry args={[0.34, 0.34, 0.05, 24]} />
        <meshStandardMaterial color="#1e293b" metalness={0.7} roughness={0.3} />
      </mesh>
      <mesh position={[0, -0.38, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <ringGeometry args={[0.2, 0.34, 32]} />
        <meshBasicMaterial color={palette.aura} transparent opacity={0.55} toneMapped={false} side={THREE.DoubleSide} />
      </mesh>
    </group>
  );
}

/**
 * Parks an alien near a screen-corner anchor with a gentle idle bob, slow
 * spin, and a little mouse-parallax and scroll-linked drift — deliberately
 * calmer than the robots' cross-scene flight so it reads as "hovering
 * nearby" rather than competing with them for attention.
 */
function AlienRig({
  anchorIndex,
  mobile,
  reducedMotion,
}: {
  anchorIndex: number;
  mobile: boolean;
  reducedMotion: boolean;
}) {
  const group = useRef<THREE.Group>(null);
  const scrollProgress = useDocScrollProgress();
  const pointer = usePointerPosition();
  const { viewport } = useThree();
  const [nx, ny] = ANCHORS[anchorIndex % ANCHORS.length];
  const phase = useMemo(() => anchorIndex * 2.4 + Math.random() * 2, [anchorIndex]);

  useFrame((state) => {
    const g = group.current;
    if (!g) return;

    const t = state.clock.elapsedTime + phase;
    const s = scrollProgress.current;

    const bobAmp = reducedMotion ? 0.04 : 0.12;
    const driftAmp = reducedMotion ? 0.01 : 0.06;
    const bob = Math.sin(t * 0.35) * bobAmp;
    const drift = Math.sin(s * Math.PI * 2 + phase) * driftAmp;

    const targetX = (nx * viewport.width) / 2 + drift * viewport.width * 0.1;
    const targetY = (ny * viewport.height) / 2 + bob + s * viewport.height * 0.04 * (anchorIndex === 0 ? -1 : 1);

    const lerpSpeed = reducedMotion ? 0.02 : 0.04;
    g.position.x += (targetX - g.position.x) * lerpSpeed;
    g.position.y += (targetY - g.position.y) * lerpSpeed;

    const targetRotY = pointer.current.x * 0.25 + Math.sin(t * 0.2) * 0.15;
    g.rotation.y += (targetRotY - g.rotation.y) * 0.05;
  });

  return (
    <group ref={group} scale={mobile ? 0.34 : 0.62}>
      <Float speed={1.1} rotationIntensity={0.12} floatIntensity={reducedMotion ? 0.15 : 0.45}>
        <AlienBody palette={ALIEN_PALETTES[anchorIndex % ALIEN_PALETTES.length]} />
      </Float>
      {!reducedMotion && (
        <Sparkles
          count={mobile ? 8 : 18}
          scale={[1, 1, 1]}
          position={[0, -0.35, 0]}
          size={mobile ? 1 : 1.5}
          speed={0.3}
          color={ALIEN_PALETTES[anchorIndex % ALIEN_PALETTES.length].aura}
          opacity={0.5}
        />
      )}
    </group>
  );
}

export default function AlienPerson({
  count,
  mobile,
  reducedMotion,
}: {
  count: number;
  mobile: boolean;
  reducedMotion: boolean;
}) {
  return (
    <>
      {Array.from({ length: count }, (_, i) => (
        <AlienRig key={i} anchorIndex={i} mobile={mobile} reducedMotion={reducedMotion} />
      ))}
    </>
  );
}

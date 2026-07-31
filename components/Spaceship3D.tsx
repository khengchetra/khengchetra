'use client';

import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { Trail } from '@react-three/drei';
import * as THREE from 'three';

export type ShipPalette = { hull: string; glow: string; engine: string };

const SHIP_PALETTES: ShipPalette[] = [
  { hull: '#334155', glow: '#22d3ee', engine: '#f472b6' },
  { hull: '#3f2f52', glow: '#a855f7', engine: '#22d3ee' },
  { hull: '#3a2b1f', glow: '#f472b6', engine: '#facc15' },
];

const CYCLE_SECONDS = 17;
const FLIGHT_SECONDS = 5;
const EDGE_FADE = 0.18;

function ShipHull({ palette }: { palette: ShipPalette }) {
  return (
    <group rotation={[0, Math.PI / 2, 0]} scale={0.55}>
      {/* fuselage */}
      <mesh>
        <cylinderGeometry args={[0.16, 0.05, 1.4, 8]} />
        <meshStandardMaterial color={palette.hull} metalness={0.8} roughness={0.25} transparent opacity={0.75} />
      </mesh>
      {/* cockpit */}
      <mesh position={[0, 0.08, 0.45]}>
        <sphereGeometry args={[0.14, 12, 12]} />
        <meshStandardMaterial
          color={palette.glow}
          emissive={palette.glow}
          emissiveIntensity={1.6}
          transparent
          opacity={0.7}
          toneMapped={false}
        />
      </mesh>
      {/* wings */}
      {[-1, 1].map((side) => (
        <mesh key={side} position={[0.02, 0, -0.1]} rotation={[0, 0, side * 0.55]}>
          <boxGeometry args={[0.04, 0.75, 0.4]} />
          <meshStandardMaterial color="#1e293b" metalness={0.7} roughness={0.3} transparent opacity={0.7} />
        </mesh>
      ))}
      {/* engine glow */}
      <mesh position={[0, 0, -0.75]}>
        <circleGeometry args={[0.08, 16]} />
        <meshBasicMaterial color={palette.engine} transparent opacity={0.9} toneMapped={false} />
      </mesh>
    </group>
  );
}

export default function Spaceship({
  enabled,
  index = 0,
  zDepth,
}: {
  enabled: boolean;
  index?: number;
  zDepth?: number;
}) {
  const group = useRef<THREE.Group>(null);
  const palette = SHIP_PALETTES[index % SHIP_PALETTES.length];
  const shipZ = zDepth ?? -6 - index * 2.5;
  // Stagger each ship's cycle so multiple instances never launch in sync.
  const cycleOffset = useMemo(
    () => (index * CYCLE_SECONDS) / 2.3 + Math.random() * CYCLE_SECONDS,
    [index]
  );

  useFrame((state) => {
    const g = group.current;
    if (!g || !enabled) {
      if (g) g.visible = false;
      return;
    }

    const t = state.clock.elapsedTime + cycleOffset;
    const cycleIndex = Math.floor(t / CYCLE_SECONDS);
    const cyclePos = t % CYCLE_SECONDS;

    if (cyclePos > FLIGHT_SECONDS) {
      g.visible = false;
      return;
    }

    g.visible = true;
    const p = cyclePos / FLIGHT_SECONDS;
    const dir = (cycleIndex + index) % 2 === 0 ? 1 : -1;

    // Compute the visible frustum size at the ship's actual depth (not the
    // z=0 plane r3f's `viewport` reports) so the flight path truly spans
    // off-screen to off-screen regardless of how far back the ship sits.
    const camera = state.camera as THREE.PerspectiveCamera;
    const distance = camera.position.z - shipZ;
    const visibleHeight = 2 * Math.tan((camera.fov * Math.PI) / 180 / 2) * distance;
    const visibleWidth = visibleHeight * (state.size.width / state.size.height);

    // Deterministic-ish altitude that varies pass to pass without needing state.
    const altitudeSeed = Math.sin((cycleIndex + index * 7) * 12.9898) * 0.5 + 0.5;
    const y = (altitudeSeed - 0.5) * visibleHeight * 0.55 + visibleHeight * 0.15;

    const startX = -dir * visibleWidth * 0.65;
    const endX = dir * visibleWidth * 0.65;
    g.position.x = THREE.MathUtils.lerp(startX, endX, p);
    g.position.y = y;
    g.position.z = shipZ;
    g.rotation.y = dir > 0 ? Math.PI / 2 : -Math.PI / 2;
    g.rotation.z = Math.sin(p * Math.PI) * 0.06 * dir;

    // Ease in/out at both ends of the pass for a "swoosh" rather than a hard pop.
    const fade = Math.min(p / EDGE_FADE, (1 - p) / EDGE_FADE, 1);
    const scale = 0.65 + fade * 0.35;
    g.scale.setScalar(scale);
  });

  return (
    <group ref={group} visible={false}>
      <ShipHull palette={palette} />
      <Trail width={2.2} length={7} color={palette.glow} attenuation={(w) => w * w}>
        <mesh position={[0, 0, -0.4]}>
          <sphereGeometry args={[0.02, 6, 6]} />
          <meshBasicMaterial color={palette.engine} toneMapped={false} />
        </mesh>
      </Trail>
    </group>
  );
}

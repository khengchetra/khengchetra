'use client';

import { Suspense, useMemo, useRef } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { Float, Sparkles, Trail } from '@react-three/drei';
import * as THREE from 'three';
import { useDocScrollProgress, useIsMobile, usePointerPosition, usePrefersReducedMotion } from '@/lib/deviceHooks';
import Spaceship from '@/components/Spaceship3D';
import AlienPerson from '@/components/AlienPerson3D';

type RobotPalette = { primary: string; secondary: string; accent: string };

const ROBOT_PALETTES: RobotPalette[] = [
  { primary: '#22d3ee', secondary: '#f472b6', accent: '#a855f7' },
  { primary: '#34d399', secondary: '#fb923c', accent: '#60a5fa' },
  { primary: '#f472b6', secondary: '#facc15', accent: '#22d3ee' },
];

function RobotBody({ palette }: { palette: RobotPalette }) {
  const armSide = useMemo(() => [-1, 1], []);

  return (
    <group position={[0, -0.25, 0]} dispose={null}>
      {/* head */}
      <mesh position={[0, 1.3, 0]}>
        <boxGeometry args={[0.9, 0.7, 0.8]} />
        <meshStandardMaterial color="#28374f" metalness={0.75} roughness={0.25} />
      </mesh>
      <RimGlow position={[0, 1.3, 0]} args={[0.9, 0.7, 0.8]} color={palette.primary} scale={1.08} />
      {/* visor strip */}
      <mesh position={[0, 1.32, 0.41]}>
        <boxGeometry args={[0.62, 0.16, 0.02]} />
        <meshStandardMaterial color={palette.primary} emissive={palette.primary} emissiveIntensity={2.2} toneMapped={false} />
      </mesh>
      {/* antenna */}
      <mesh position={[0, 1.85, 0]}>
        <cylinderGeometry args={[0.02, 0.02, 0.3, 8]} />
        <meshStandardMaterial color="#64748b" metalness={0.9} roughness={0.2} />
      </mesh>
      <mesh position={[0, 2.05, 0]}>
        <sphereGeometry args={[0.06, 16, 16]} />
        <meshStandardMaterial color={palette.secondary} emissive={palette.secondary} emissiveIntensity={2.8} toneMapped={false} />
      </mesh>
      {/* neck */}
      <mesh position={[0, 0.95, 0]}>
        <cylinderGeometry args={[0.12, 0.12, 0.15, 12]} />
        <meshStandardMaterial color="#334155" metalness={0.7} roughness={0.3} />
      </mesh>
      {/* torso */}
      <mesh position={[0, 0.35, 0]}>
        <boxGeometry args={[1.1, 1.05, 0.65]} />
        <meshStandardMaterial color="#1a2740" metalness={0.55} roughness={0.35} />
      </mesh>
      <RimGlow position={[0, 0.35, 0]} args={[1.1, 1.05, 0.65]} color={palette.accent} scale={1.08} />
      {/* chest core */}
      <mesh position={[0, 0.45, 0.34]}>
        <circleGeometry args={[0.2, 32]} />
        <meshStandardMaterial
          color={palette.accent}
          emissive={palette.accent}
          emissiveIntensity={2.4}
          toneMapped={false}
          side={THREE.DoubleSide}
        />
      </mesh>
      {/* hip */}
      <mesh position={[0, -0.32, 0]}>
        <cylinderGeometry args={[0.42, 0.32, 0.4, 16]} />
        <meshStandardMaterial color="#1e293b" metalness={0.7} roughness={0.3} />
      </mesh>
      {/* legs */}
      {armSide.map((side) => (
        <mesh key={`leg-${side}`} position={[0.2 * side, -0.72, 0]}>
          <cylinderGeometry args={[0.09, 0.07, 0.45, 10]} />
          <meshStandardMaterial color="#334155" metalness={0.7} roughness={0.3} />
        </mesh>
      ))}
      {/* arms */}
      {armSide.map((side) => (
        <group key={`arm-${side}`} position={[0.72 * side, 0.6, 0]}>
          <mesh>
            <sphereGeometry args={[0.17, 16, 16]} />
            <meshStandardMaterial color="#1e293b" metalness={0.85} roughness={0.2} />
          </mesh>
          <mesh position={[0, -0.42, 0]}>
            <cylinderGeometry args={[0.1, 0.08, 0.65, 10]} />
            <meshStandardMaterial color="#334155" metalness={0.7} roughness={0.3} />
          </mesh>
          <mesh position={[0, -0.8, 0]}>
            <sphereGeometry args={[0.12, 16, 16]} />
            <meshStandardMaterial color={palette.primary} emissive={palette.primary} emissiveIntensity={1.4} metalness={0.5} roughness={0.3} />
          </mesh>
        </group>
      ))}
    </group>
  );
}

/** Cheap fresnel-style rim glow: a back-face-only shell slightly larger than the mesh it wraps. */
function RimGlow({
  position,
  args,
  color,
  scale = 1.08,
}: {
  position: [number, number, number];
  args: [number, number, number];
  color: string;
  scale?: number;
}) {
  return (
    <mesh position={position} scale={scale}>
      <boxGeometry args={args} />
      <meshBasicMaterial color={color} transparent opacity={0.28} side={THREE.BackSide} toneMapped={false} />
    </mesh>
  );
}

/**
 * Drives one robot's world position/rotation each frame: a broad path from
 * top-right (hero) to bottom-left (contact) driven by whole-document scroll
 * progress, a loose figure-8 orbit riding on top of that, banking toward the
 * direction of travel, and a subtle mouse-parallax look. `index` staggers
 * the orbit phase/lane/scale/direction and picks a color palette so several
 * robots can share the scene without overlapping or looking identical.
 */
function FlightRig({ index, mobile, reducedMotion }: { index: number; mobile: boolean; reducedMotion: boolean }) {
  const group = useRef<THREE.Group>(null);
  const scrollProgress = useDocScrollProgress();
  const pointer = usePointerPosition();
  const { viewport } = useThree();
  const prevPos = useRef(new THREE.Vector3());
  const palette = ROBOT_PALETTES[index % ROBOT_PALETTES.length];

  // Stagger secondary robots: reversed travel direction, offset orbit phase,
  // and a lane bias so paths cross rather than stack on the lead robot.
  const reverse = index % 2 === 1;
  const phaseOffset = index * 3.7;
  const laneBiasY = index === 0 ? 0 : index % 2 === 1 ? 0.22 : -0.22;
  const depthBias = -index * 1.5;
  const scale = (mobile ? 0.42 : 1) * (index === 0 ? 1 : 0.72);

  useFrame((state) => {
    const g = group.current;
    if (!g) return;

    const t = state.clock.elapsedTime + phaseOffset;
    const s = reverse ? 1 - scrollProgress.current : scrollProgress.current;

    const baseNX = THREE.MathUtils.lerp(0.6, -0.6, s);
    const baseNY = THREE.MathUtils.lerp(0.3, -0.28, s) + laneBiasY;

    const orbitAmp = reducedMotion ? 0.03 : mobile ? 0.08 : 0.15;
    const freq = 0.09 + index * 0.015;
    const offX = Math.sin(t * freq * Math.PI * 2) * orbitAmp;
    const offY = Math.sin(t * freq * Math.PI * 4) * orbitAmp * 0.55;

    const nx = THREE.MathUtils.clamp(baseNX + offX, -0.85, 0.85);
    const ny = THREE.MathUtils.clamp(baseNY + offY, -0.75, 0.7);

    const targetX = (nx * viewport.width) / 2;
    const targetY = (ny * viewport.height) / 2;
    const targetZ = (reducedMotion ? 0 : Math.sin(t * 0.12) * 0.5) + depthBias;

    prevPos.current.copy(g.position);
    const lerpSpeed = reducedMotion ? 0.02 : 0.035;
    g.position.x += (targetX - g.position.x) * lerpSpeed;
    g.position.y += (targetY - g.position.y) * lerpSpeed;
    g.position.z += (targetZ - g.position.z) * lerpSpeed;

    const vel = g.position.clone().sub(prevPos.current);
    const targetRotZ = THREE.MathUtils.clamp(-vel.x * 8, -0.45, 0.45);
    const targetRotX = THREE.MathUtils.clamp(vel.y * 8, -0.3, 0.3);
    g.rotation.z += (targetRotZ - g.rotation.z) * 0.08;
    g.rotation.x += (targetRotX - g.rotation.x) * 0.08;

    const targetRotY = pointer.current.x * 0.35;
    g.rotation.y += (targetRotY - g.rotation.y) * 0.05;
  });

  return (
    <group ref={group} scale={scale}>
      <Float speed={1.4} rotationIntensity={0.22} floatIntensity={reducedMotion ? 0.2 : 0.6}>
        <RobotBody palette={palette} />
      </Float>

      {!reducedMotion && (
        <>
          <Trail width={1.3} length={5} color={palette.primary} attenuation={(w) => w * w}>
            <mesh position={[-0.2, -0.75, 0]}>
              <sphereGeometry args={[0.03, 6, 6]} />
              <meshBasicMaterial color={palette.primary} toneMapped={false} />
            </mesh>
          </Trail>
          <Trail width={1.1} length={4} color={palette.secondary} attenuation={(w) => w * w}>
            <mesh position={[0.2, -0.75, 0]}>
              <sphereGeometry args={[0.03, 6, 6]} />
              <meshBasicMaterial color={palette.secondary} toneMapped={false} />
            </mesh>
          </Trail>
        </>
      )}

      <Sparkles
        count={mobile ? 12 : reducedMotion ? 16 : 40}
        scale={[1.4, 1.2, 1.4]}
        position={[0, -0.85, 0]}
        size={mobile ? 1.2 : 1.8}
        speed={reducedMotion ? 0.1 : 0.5}
        color={palette.primary}
        opacity={0.6}
      />
    </group>
  );
}

function Scene({ mobile, reducedMotion }: { mobile: boolean; reducedMotion: boolean }) {
  const robotCount = reducedMotion ? 1 : mobile ? 1 : 3;
  const shipCount = mobile || reducedMotion ? 0 : 2;
  const alienCount = mobile ? 1 : 2;

  return (
    <>
      <ambientLight intensity={0.9} />
      <pointLight position={[3, 2.5, 3]} intensity={80} color="#22d3ee" />
      <pointLight position={[-3, -1, -2]} intensity={70} color="#f472b6" />
      <pointLight position={[0, 2, -3]} intensity={60} color="#a855f7" />
      <directionalLight position={[0, 3, 2]} intensity={1.1} color="#e2e8f0" />

      {Array.from({ length: robotCount }, (_, i) => (
        <FlightRig key={`robot-${i}`} index={i} mobile={mobile} reducedMotion={reducedMotion} />
      ))}

      {Array.from({ length: shipCount }, (_, i) => (
        <Spaceship key={`ship-${i}`} index={i} enabled />
      ))}

      <AlienPerson count={alienCount} mobile={mobile} reducedMotion={reducedMotion} />
    </>
  );
}

export default function Robot3D() {
  const mobile = useIsMobile();
  const reducedMotion = usePrefersReducedMotion();

  return (
    <div
      aria-hidden="true"
      className="fixed inset-0 z-[15] pointer-events-none"
      style={{ mixBlendMode: 'screen' }}
    >
      <Canvas
        dpr={mobile ? 1 : [1, 1.75]}
        camera={{ position: [0, 0, 9], fov: 50 }}
        gl={{ antialias: !mobile, alpha: true, powerPreference: 'high-performance' }}
      >
        <Suspense fallback={null}>
          <Scene mobile={mobile} reducedMotion={reducedMotion} />
        </Suspense>
      </Canvas>
    </div>
  );
}

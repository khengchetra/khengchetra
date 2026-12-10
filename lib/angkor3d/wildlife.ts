import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { clamp } from './geometry';
import { CAM_END, TGT_END } from './landscape';
import { createLateriteMaterial } from './stone';

const gltf = new GLTFLoader();
/** Load a GLB and hand back a template object, re-centred and normalised so its longest horizontal size = `len`. */
function loadModel(url: string, len: number, onReady: (tpl: THREE.Object3D, anim: THREE.AnimationClip[]) => void) {
  gltf.load(url, (g) => {
    const root = g.scene;
    const bb = new THREE.Box3().setFromObject(root), size = bb.getSize(new THREE.Vector3()), c = bb.getCenter(new THREE.Vector3());
    const s = len / Math.max(size.x, size.z);
    const tpl = new THREE.Group();
    root.position.sub(c).multiplyScalar(s);
    root.scale.multiplyScalar(s);
    tpl.add(root);
    tpl.traverse((o) => (o.castShadow = true));
    onReady(tpl, g.animations);
  });
}

const rand = (a: number, b: number) => a + Math.random() * (b - a);
const FISH_YAW = Math.PI / 2;
const BIRD_YAW = Math.PI / 2;

/** A thin cylinder from point a to point b. */
function limb(a: THREE.Vector3, b: THREE.Vector3, r: number) {
  const dir = new THREE.Vector3().subVectors(b, a);
  const g = new THREE.CylinderGeometry(r * 0.8, r, dir.length(), 5);
  g.translate(0, dir.length() / 2, 0);
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize()));
  g.translate(a.x, a.y, a.z);
  return g;
}

const ellipsoid = (sx: number, sy: number, sz: number, x = 0, y = 0, z = 0, seg = 12) => {
  const g = new THREE.SphereGeometry(1, seg, Math.max(6, seg * 0.7) | 0);
  g.scale(sx, sy, sz);
  g.translate(x, y, z);
  return g;
};

// =====================================================================
// Fish that leap out of the pond, with splash rings and droplets
// =====================================================================
function createFish(scene: THREE.Scene) {
  const POOL = { x0: -28, x1: -16.5, z0: -13, z1: 15 };
  type Fish = { mesh: THREE.Group; start: number; next: number; x: number; z: number; a: number; L: number; H: number; D: number; splashOut: boolean; splashIn: boolean };
  const fish: Fish[] = Array.from({ length: 10 }, () => {
    const mesh = new THREE.Group();
    mesh.rotation.order = 'YZX';
    mesh.visible = false;
    scene.add(mesh);
    return { mesh, start: -99, next: rand(1, 6), x: 0, z: 0, a: 0, L: 1, H: 0.5, D: 1, splashOut: false, splashIn: false };
  });

  // CC0 Barramundi fish (Khronos glTF sample assets); local +x = head
  loadModel('/assets/fish.glb', 0.55, (tpl) => {
    tpl.rotation.y = FISH_YAW;
    fish.forEach((f) => f.mesh.add(tpl.clone()));
  });

  // splash rings
  const ringGeo = new THREE.RingGeometry(0.86, 1, 40);
  ringGeo.rotateX(-Math.PI / 2);
  const rings = Array.from({ length: 24 }, () => {
    const m = new THREE.Mesh(ringGeo, new THREE.MeshBasicMaterial({ color: 0xfff4e0, transparent: true, opacity: 0, depthWrite: false }));
    m.visible = false;
    m.position.y = 0.025;
    scene.add(m);
    return { m, t0: -99 };
  });
  let ringIdx = 0;

  // droplets
  const DROPS = 400;
  const dPos = new Float32Array(DROPS * 3).fill(-999), dVel = new Float32Array(DROPS * 3), dLife = new Float32Array(DROPS);
  const dGeo = new THREE.BufferGeometry();
  dGeo.setAttribute('position', new THREE.BufferAttribute(dPos, 3));
  scene.add(new THREE.Points(dGeo, new THREE.PointsMaterial({ color: 0xfff6e8, size: 0.05, transparent: true, opacity: 0.85, depthWrite: false })));
  let dropIdx = 0;

  const splash = (x: number, z: number, t: number, big: number) => {
    for (let k = 0; k < 2; k++) {
      const r = rings[ringIdx++ % rings.length];
      r.t0 = t + k * 0.25;
      r.m.position.set(x, 0.025, z);
    }
    for (let i = 0; i < 18 * big; i++) {
      const k = dropIdx++ % DROPS, a = Math.random() * 6.28, sp = rand(0.4, 1.2);
      dPos.set([x, 0.03, z], k * 3);
      dVel.set([Math.cos(a) * sp, rand(1.2, 2.6) * big, Math.sin(a) * sp], k * 3);
      dLife[k] = 1.2;
    }
  };

  return (t: number, dt: number) => {
    for (const f of fish) {
      if (t < f.start) { f.start = -99; f.next = t + rand(0.5, 4); } // replay rewound the clock
      if (t >= f.next && t > f.start + f.D) {
        f.start = t;
        f.next = t + rand(1.5, 5);
        f.x = rand(POOL.x0, POOL.x1);
        do f.z = rand(POOL.z0, POOL.z1); while (Math.abs(f.z) < 2);
        f.a = rand(0, Math.PI * 2);
        f.L = rand(0.9, 1.6);
        f.H = rand(0.35, 0.7);
        f.D = rand(0.9, 1.25);
        f.splashOut = f.splashIn = false;
      }
      const u = (t - f.start) / f.D;
      if (u < 0 || u > 1) {
        f.mesh.visible = false;
        continue;
      }
      const dx = Math.cos(f.a), dz = Math.sin(f.a);
      const y = -0.18 + 4 * f.H * u * (1 - u);
      f.mesh.visible = y > -0.1;
      f.mesh.position.set(f.x + dx * f.L * u, y, f.z + dz * f.L * u);
      f.mesh.rotation.set(Math.sin(t * 30) * 0.15, -f.a, Math.atan2(4 * f.H * (1 - 2 * u), f.L));
      if (!f.splashOut && u > 0.08) {
        f.splashOut = true;
        splash(f.x + dx * f.L * 0.08, f.z + dz * f.L * 0.08, t, 1);
      }
      if (!f.splashIn && u > 0.9) {
        f.splashIn = true;
        splash(f.x + dx * f.L * 0.9, f.z + dz * f.L * 0.9, t, 0.7);
      }
    }
    for (const r of rings) {
      const k = (t - r.t0) / 1.6;
      r.m.visible = k > 0 && k < 1;
      if (!r.m.visible) continue;
      r.m.scale.setScalar(0.08 + k * 1.1);
      (r.m.material as THREE.MeshBasicMaterial).opacity = 0.55 * (1 - k) * (1 - k);
    }
    for (let i = 0; i < DROPS; i++) {
      if (dLife[i] <= 0) continue;
      dLife[i] -= dt;
      dVel[i * 3 + 1] -= 9.8 * dt;
      for (let a = 0; a < 3; a++) dPos[i * 3 + a] += dVel[i * 3 + a] * dt;
      if (dPos[i * 3 + 1] < 0 || dLife[i] <= 0) {
        dLife[i] = 0;
        dPos[i * 3 + 1] = -999;
      }
    }
    dGeo.attributes.position.needsUpdate = true;
  };
}

// =====================================================================
// Crabs scuttling sideways along the pool banks
// =====================================================================
function createCrabs(scene: THREE.Scene) {
  // mud crab: olive-brown wet carapace, orange claws with dark tips
  const shell = new THREE.MeshStandardMaterial({ color: 0x5c4a32, roughness: 0.32, metalness: 0.05 });
  const clawMat = new THREE.MeshStandardMaterial({ color: 0xb85a28, roughness: 0.3, metalness: 0.05 });
  const dark = new THREE.MeshStandardMaterial({ color: 0x1a120c, roughness: 0.25 });
  const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);

  // carapace: wide, flat, slightly hexagonal (front edge serrated) — faces local +z, walks along local x
  const cara = (() => {
    const g = new THREE.SphereGeometry(1, 28, 14);
    const p = g.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
      const ang = Math.atan2(z, x);
      const serr = z > 0 ? 1 + 0.06 * Math.max(0, Math.cos(ang * 9)) * z : 1; // spiny front rim
      const flat = y > 0 ? 0.42 - 0.12 * z * z : 0.22;
      p.setXYZ(i, x * 0.14 * serr, y * flat * 0.14 + 0.075, z * 0.1 * serr - Math.abs(x) * 0.02);
    }
    g.computeVertexNormals();
    return g;
  })();
  const bodyGeo = mergeGeometries([cara, ellipsoid(0.03, 0.012, 0.01, 0, 0.082, 0.1, 10)]);
  const arm = (s: number) =>
    mergeGeometries([
      limb(V(s * 0.07, 0.07, 0.07), V(s * 0.12, 0.085, 0.12), 0.016),
      limb(V(s * 0.12, 0.085, 0.12), V(s * 0.1, 0.09, 0.17), 0.018),
      ellipsoid(0.03, 0.026, 0.05, s * 0.095, 0.092, 0.2, 14), // palm (propodus)
    ]);
  const fingers = (s: number) =>
    mergeGeometries([
      limb(V(s * 0.09, 0.1, 0.235), V(s * 0.075, 0.098, 0.285), 0.009),
      limb(V(s * 0.1, 0.082, 0.235), V(s * 0.08, 0.086, 0.282), 0.008),
    ]);
  const clawGeo = mergeGeometries([arm(1), arm(-1)]);
  const eyeGeo = mergeGeometries([
    limb(V(0.025, 0.095, 0.085), V(0.03, 0.125, 0.095), 0.005),
    limb(V(-0.025, 0.095, 0.085), V(-0.03, 0.125, 0.095), 0.005),
    ellipsoid(0.009, 0.009, 0.009, 0.03, 0.13, 0.096, 8),
    ellipsoid(0.009, 0.009, 0.009, -0.03, 0.13, 0.096, 8),
    fingers(1),
    fingers(-1),
  ]);
  // four walking legs per side, three segments each, pivoting at the body edge (origin)
  const legGeo = (s: number) =>
    mergeGeometries(
      [-0.055, -0.02, 0.015, 0.05].map((z, k) => {
        const reach = 0.11 - Math.abs(k - 1.5) * 0.01, back = z * 1.5 - 0.02;
        return mergeGeometries([
          limb(V(0, 0, z), V(s * reach * 0.55, 0.035, z * 1.25), 0.009),
          limb(V(s * reach * 0.55, 0.035, z * 1.25), V(s * reach, 0.02, back), 0.008),
          limb(V(s * reach, 0.02, back), V(s * reach * 1.25, -0.065, back - 0.01), 0.005),
        ]);
      }),
    );
  const legL = legGeo(1), legR = legGeo(-1);

  // Two laterite stone slabs in the foreground of the pool, where the crabs walk (facing the camera)
  const fwd = new THREE.Vector3().subVectors(TGT_END, CAM_END).setY(0).normalize();
  const right = new THREE.Vector3(-fwd.z, 0, fwd.x);
  const face = Math.atan2(-fwd.x, -fwd.z);
  const slabMat = createLateriteMaterial();
  const slabs: { c: THREE.Vector3; half: number }[] = [
    { c: CAM_END.clone().addScaledVector(fwd, 6.2).addScaledVector(right, -2.6).setY(0), half: 1.5 },
    { c: CAM_END.clone().addScaledVector(fwd, 7.5).addScaledVector(right, 3.0).setY(0), half: 1.3 },
  ];
  for (const sl of slabs) {
    const parts = [];
    for (let i = 0; i < 5; i++) {
      const g = new THREE.BoxGeometry((sl.half * 2) / 5 - 0.03, 0.26 + Math.random() * 0.05, 1.1 + Math.random() * 0.15);
      g.translate(-sl.half + (i + 0.5) * ((sl.half * 2) / 5), 0.12, 0);
      parts.push(g);
    }
    const slab = new THREE.Mesh(mergeGeometries(parts), slabMat);
    slab.position.copy(sl.c);
    slab.rotation.y = face;
    slab.castShadow = slab.receiveShadow = true;
    scene.add(slab);
  }

  type Crab = { g: THREE.Group; legs: [THREE.Mesh, THREE.Mesh]; s: number; target: number; speed: number; wait: number; slab: (typeof slabs)[number]; ph: number };
  const crabs: Crab[] = [0, 0, 1, 1, 0].map((si) => {
    const slab = slabs[si];
    const g = new THREE.Group();
    const body = new THREE.Mesh(bodyGeo, shell);
    const eyes = new THREE.Mesh(eyeGeo, dark);
    const claws = new THREE.Mesh(clawGeo, clawMat);
    const l = new THREE.Mesh(legL, shell), r = new THREE.Mesh(legR, shell);
    l.position.set(0.11, 0.07, 0);
    r.position.set(-0.11, 0.07, 0);
    g.add(body, claws, eyes, l, r);
    g.scale.setScalar(1.5);
    g.rotation.y = face + rand(-0.4, 0.4);
    g.traverse((o) => (o.castShadow = true));
    scene.add(g);
    const lim = slab.half - 0.35;
    return { g, legs: [l, r], s: rand(-lim, lim), target: rand(-lim, lim), speed: rand(0.4, 0.8), wait: rand(0, 2), slab, ph: rand(0, 6) };
  });

  return (t: number, dt: number) => {
    for (const c of crabs) {
      let moving = false;
      const lim = c.slab.half - 0.35;
      if (c.wait > 0) c.wait -= dt;
      else {
        const d = c.target - c.s;
        if (Math.abs(d) < 0.03) {
          c.wait = rand(0.6, 3);
          c.target = clamp(c.s + rand(-1.5, 1.5), -lim, lim);
          c.speed = rand(0.35, 0.8);
        } else {
          c.s += Math.sign(d) * Math.min(Math.abs(d), c.speed * dt);
          moving = true;
        }
      }
      c.g.position.copy(c.slab.c).addScaledVector(right, c.s);
      const w = moving ? Math.sin(t * 26 + c.ph) * 0.35 : Math.sin(t * 2 + c.ph) * 0.05;
      c.legs[0].rotation.z = w;
      c.legs[1].rotation.z = w;
      c.g.position.y = 0.27 + (moving ? Math.abs(Math.sin(t * 26 + c.ph)) * 0.012 : 0);
    }
  };
}

// =====================================================================
// Flocks of birds crossing the sky (flap + glide, V formation)
// =====================================================================
function createBirds(scene: THREE.Scene) {
  // Animated stork (three.js example asset, morph-target wing flapping); local +x = beak
  type Bird = { g: THREE.Group; off: THREE.Vector3; ph: number; mixer?: THREE.AnimationMixer };
  type Flock = { birds: Bird[]; dir: number; x: number; y: number; speed: number; pos: number; t0: number };

  const makeFlock = (n: number): Flock => {
    const birds: Bird[] = [];
    for (let i = 0; i < n; i++) {
      const g = new THREE.Group();
      const row = Math.ceil(i / 2), side = i === 0 ? 0 : i % 2 ? 1 : -1;
      birds.push({ g, off: new THREE.Vector3(-row * 1.6, rand(-0.3, 0.3), side * row * 1.4), ph: rand(0, 6) });
      scene.add(g);
    }
    return { birds, dir: 1, x: 0, y: 0, speed: 1, pos: 999, t0: 0 };
  };
  const respawn = (f: Flock, t: number, first = false) => {
    f.dir = Math.random() < 0.5 ? 1 : -1;
    f.x = rand(-4, 60);
    f.y = rand(8, 20);
    f.speed = rand(5.5, 8.5);
    f.pos = first ? rand(-80, 40) : -95;
    f.t0 = t;
  };
  const flocks = [makeFlock(7), makeFlock(5), makeFlock(9)];
  let last = -1;
  flocks.forEach((f) => respawn(f, 0, true));
  loadModel('/assets/stork.glb', 2.0, (tpl, clips) => {
    tpl.rotation.y = BIRD_YAW;
    tpl.traverse((o) => {
      const m = (o as THREE.Mesh).material as THREE.MeshStandardMaterial | undefined;
      if (m) { m.color?.multiplyScalar(0.55); m.roughness = 1; m.metalness = 0; }
    });
    for (const f of flocks)
      for (const b of f.birds) {
        const m = tpl.clone();
        b.g.add(m);
        const mesh = m.getObjectByProperty('isMesh', true)!;
        b.mixer = new THREE.AnimationMixer(mesh);
        const act = b.mixer.clipAction(clips[0]);
        act.timeScale = rand(0.85, 1.15);
        act.time = rand(0, clips[0].duration);
        act.play();
      }
  });

  return (t: number, dt: number) => {
    if (t < last) flocks.forEach((f) => respawn(f, t, true)); // replay
    last = t;
    for (const f of flocks) {
      f.pos += f.speed * dt;
      if (f.pos > 95) respawn(f, t);
      for (const b of f.birds) {
        // flock flies along z; local +x of each bird points along the flight direction
        const bx = f.x + b.off.z;
        const bz = f.dir * (f.pos + b.off.x);
        const by = f.y + b.off.y + Math.sin(t * 0.7 + b.ph) * 0.25;
        b.g.position.set(bx, by, bz);
        b.g.rotation.set(0, -f.dir * Math.PI / 2, Math.sin(t * 0.5 + b.ph) * 0.05);
        b.mixer?.update(dt);
      }
    }
  };
}

/** Adds fish, crabs and birds; returns a per-frame update function. */
export function createWildlife(scene: THREE.Scene) {
  const fish = createFish(scene);
  const crabs = createCrabs(scene);
  const birds = createBirds(scene);
  return (t: number, dt: number) => {
    fish(t, dt);
    crabs(t, dt);
    birds(t, dt);
  };
}

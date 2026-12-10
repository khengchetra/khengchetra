import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

/*
 * Angkorian people as on the Bayon / Angkor Wat reliefs: bare-chested, pleated sampot wrapped
 * at the waist with a sash, hair tied in a top-knot (or a krama / palm-leaf hat), warm brown skin.
 * Built in metres (≈1.65 m tall) with a jointed rig for walking, sitting, paddling and riding.
 * The figure faces +x, up is +y, feet at y = 0 when standing.
 */

const matCache = new Map<string, THREE.MeshStandardMaterial>();
function mat(color: THREE.ColorRepresentation, rough = 0.6, sheen = 0) {
  const key = `${new THREE.Color(color).getHexString()}-${rough}-${sheen}`;
  let m = matCache.get(key);
  if (!m) {
    m = new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: 0 });
    if (sheen) {
      // soft warm "subsurface" look for skin: lift the terminator with a little emissive
      m.emissive = new THREE.Color(color).multiplyScalar(sheen);
    }
    matCache.set(key, m);
  }
  return m;
}

const capsule = (r: number, len: number, r2 = r) => {
  // tapered capsule hanging down from the origin (joint at top)
  const g = new THREE.CapsuleGeometry(1, 1, 6, 10);
  const p = g.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < p.count; i++) {
    const y = p.getY(i); // -1.5 .. 1.5 (half-height 0.5 + radius 1)
    const t = THREE.MathUtils.clamp((y + 1.5) / 3, 0, 1); // 0 bottom → 1 top
    const rr = r2 + (r - r2) * t;
    p.setXYZ(i, p.getX(i) * rr, (t - 1) * (len + rr * 0.0), p.getZ(i) * rr);
  }
  g.computeVertexNormals();
  return g;
};
const lathe = (pts: [number, number][], seg = 18) => new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(r, y)), seg);
const sphere = (sx: number, sy: number, sz: number) => {
  const g = new THREE.SphereGeometry(1, 16, 12);
  g.scale(sx, sy, sz);
  return g;
};
const mesh = (g: THREE.BufferGeometry, m: THREE.Material, x = 0, y = 0, z = 0) => {
  const o = new THREE.Mesh(g, m);
  o.position.set(x, y, z);
  o.castShadow = true;
  return o;
};

export const SKIN = [0x7a4a2e, 0x6b4029, 0x86553a, 0x5f3a26];
export const CLOTH = [0x8c2a1c, 0x2c3a68, 0xa8822e, 0x5a2a4a, 0x3c5a3a, 0xd8ccb0];

export type Person = {
  root: THREE.Group;
  hips: THREE.Group;
  spine: THREE.Group;
  head: THREE.Group;
  thigh: [THREE.Group, THREE.Group]; // [left(+z), right(-z)]
  shin: [THREE.Group, THREE.Group];
  arm: [THREE.Group, THREE.Group];
  fore: [THREE.Group, THREE.Group];
  hand: [THREE.Group, THREE.Group];
};

export type PersonOpts = { seed?: number; cloth?: number; hat?: 'none' | 'hat' | 'krama'; long?: boolean };

export function createPerson(o: PersonOpts = {}): Person {
  const seed = o.seed ?? 0;
  const skinC = SKIN[seed % SKIN.length];
  const skin = mat(skinC, 0.5, 0.08), hair = mat(0x0c0a08, 0.35);
  const cloth = mat(o.cloth ?? CLOTH[(seed * 7 + 3) % CLOTH.length], 0.85);
  const sash = mat(0xb08a3a, 0.6);

  const root = new THREE.Group();
  const hips = new THREE.Group();
  hips.position.y = 0.92;
  root.add(hips);

  // pleated sampot: waist → knee (or ankle), front pleat fold
  const skirtLen = o.long ? 0.78 : 0.44;
  const skirt = lathe(
    [[0.0, 0.08], [0.15, 0.08], [0.165, 0.0], [0.17, -0.12], [0.165, -skirtLen * 0.6], [0.15, -skirtLen], [0.0, -skirtLen]],
    24,
  );
  {
    const p = skirt.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), z = p.getZ(i), a = Math.atan2(z, x), y = p.getY(i);
      const ruffle = 1 + 0.035 * Math.cos(a * 14) * Math.min(1, -y * 3 + 0.2);
      p.setXYZ(i, x * ruffle * 0.95, y, z * ruffle * 1.08);
    }
    skirt.computeVertexNormals();
  }
  hips.add(mesh(skirt, cloth));
  const belt = new THREE.TorusGeometry(0.158, 0.018, 6, 24);
  belt.rotateX(Math.PI / 2);
  hips.add(mesh(belt, sash, 0, 0.06, 0));
  // hanging front flap of the sampot
  const flap = new THREE.PlaneGeometry(0.1, skirtLen * 0.85);
  flap.translate(0, -skirtLen * 0.42, 0);
  flap.rotateY(Math.PI / 2);
  hips.add(mesh(flap, new THREE.MeshStandardMaterial({ color: (cloth.color as THREE.Color).clone().multiplyScalar(0.8), side: THREE.DoubleSide, roughness: 0.85 }), 0.17, 0.04, 0));

  // legs
  const thigh: THREE.Group[] = [], shin: THREE.Group[] = [];
  for (const s of [1, -1]) {
    const t = new THREE.Group();
    t.position.set(0, -0.02, s * 0.09);
    t.add(mesh(capsule(0.078, 0.42, 0.055), skin));
    const k = new THREE.Group();
    k.position.y = -0.44;
    k.add(mesh(capsule(0.05, 0.42, 0.034), skin));
    k.add(mesh(sphere(0.05, 0.11, 0.046), skin, -0.012, -0.14, 0)); // calf muscle
    const foot = sphere(0.11, 0.035, 0.045);
    foot.translate(0.05, 0, 0);
    k.add(mesh(foot, skin, 0, -0.45, 0));
    t.add(k);
    hips.add(t);
    thigh.push(t);
    shin.push(k);
  }

  // torso
  const spine = new THREE.Group();
  spine.position.y = 0.06;
  hips.add(spine);
  const torso = lathe([[0, 0], [0.135, 0], [0.14, 0.1], [0.155, 0.25], [0.17, 0.38], [0.16, 0.46], [0.07, 0.52], [0, 0.53]], 20);
  torso.scale(0.68, 1, 1.02); // chest is wider than it is deep
  spine.add(mesh(torso, skin));
  // pectorals + shoulder caps
  for (const s of [1, -1]) {
    const pec = sphere(0.06, 0.055, 0.075);
    spine.add(mesh(pec, skin, 0.075, 0.37, s * 0.07));
    spine.add(mesh(sphere(0.06, 0.06, 0.06), skin, 0, 0.45, s * 0.19));
  }
  spine.add(mesh(capsule(0.045, 0.09), skin, 0, 0.6, 0)); // neck (hangs from y .6)
  spine.add(mesh(sphere(0.07, 0.045, 0.16), skin, -0.01, 0.48, 0)); // trapezius / shoulder line
  spine.add(mesh(sphere(0.1, 0.09, 0.115), skin, 0.02, 0.12, 0)); // belly / obliques

  // head
  const head = new THREE.Group();
  head.position.y = 0.64;
  spine.add(head);
  head.add(mesh(sphere(0.092, 0.115, 0.085), skin, 0.01, 0.1, 0));
  head.add(mesh(sphere(0.05, 0.035, 0.06), skin, 0.045, 0.03, 0)); // jaw
  const nose = new THREE.ConeGeometry(0.016, 0.04, 6);
  nose.rotateZ(-Math.PI / 2);
  head.add(mesh(nose, skin, 0.1, 0.09, 0));
  for (const s of [1, -1]) {
    head.add(mesh(sphere(0.012, 0.025, 0.018), skin, 0.0, 0.1, s * 0.088)); // ears
    head.add(mesh(sphere(0.012, 0.008, 0.012), mat(0x110c08, 0.3), 0.085, 0.12, s * 0.032)); // eyes
  }
  // hair cap + top-knot
  const cap = new THREE.SphereGeometry(1, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.55);
  cap.scale(0.097, 0.12, 0.09);
  head.add(mesh(cap, hair, -0.005, 0.11, 0));
  if ((o.hat ?? 'none') === 'hat') {
    const h = new THREE.ConeGeometry(0.26, 0.15, 16, 1, true);
    head.add(mesh(h, new THREE.MeshStandardMaterial({ color: 0xbf9f5c, roughness: 0.9, side: THREE.DoubleSide }), 0, 0.27, 0));
  } else if (o.hat === 'krama') {
    const k = new THREE.TorusGeometry(0.095, 0.03, 6, 16);
    k.rotateX(Math.PI / 2);
    head.add(mesh(k, mat(0xc23a3a, 0.8), 0, 0.17, 0));
  } else {
    head.add(mesh(sphere(0.045, 0.05, 0.045), hair, -0.02, 0.25, 0));
  }

  // arms
  const arm: THREE.Group[] = [], fore: THREE.Group[] = [], hand: THREE.Group[] = [];
  for (const s of [1, -1]) {
    const a = new THREE.Group();
    a.position.set(0, 0.45, s * 0.2);
    a.add(mesh(capsule(0.05, 0.28, 0.04), skin));
    const f = new THREE.Group();
    f.position.y = -0.29;
    f.add(mesh(capsule(0.04, 0.25, 0.032), skin));
    const h = new THREE.Group();
    h.position.y = -0.27;
    h.add(mesh(sphere(0.035, 0.05, 0.022), skin, 0, -0.03, 0));
    f.add(h);
    a.add(f);
    spine.add(a);
    arm.push(a);
    fore.push(f);
    hand.push(h);
  }
  return {
    root,
    hips,
    spine,
    head,
    thigh: thigh as [THREE.Group, THREE.Group],
    shin: shin as [THREE.Group, THREE.Group],
    arm: arm as [THREE.Group, THREE.Group],
    fore: fore as [THREE.Group, THREE.Group],
    hand: hand as [THREE.Group, THREE.Group],
  };
}

// ---------------- poses ----------------
/** Cross-legged on the floor: hips lowered so the seat is at y = 0. */
export function poseSit(p: Person) {
  p.hips.position.y = 0.1;
  for (const [i, s] of [[0, 1], [1, -1]] as const) {
    p.thigh[i].rotation.set(s * 0.55, 0, 1.45);
    p.shin[i].rotation.set(0, 0, -2.5);
  }
}

/** Astride an animal: legs hanging down either side. */
export function poseRide(p: Person) {
  p.hips.position.y = 0.05;
  for (const [i, s] of [[0, 1], [1, -1]] as const) {
    p.thigh[i].rotation.set(s * 1.0, 0, 0.7);
    p.shin[i].rotation.set(0, 0, -0.9);
  }
  p.arm[0].rotation.z = p.arm[1].rotation.z = 0.5;
  p.fore[0].rotation.z = p.fore[1].rotation.z = 0.6;
}

/** Walking cycle; phase in radians, amount 0..1. */
export function animateWalk(p: Person, phase: number, amount = 1) {
  const a = Math.sin(phase) * 0.45 * amount;
  p.thigh[0].rotation.z = a;
  p.thigh[1].rotation.z = -a;
  p.shin[0].rotation.z = -Math.max(0, Math.sin(phase - 1.2)) * 0.7 * amount;
  p.shin[1].rotation.z = -Math.max(0, Math.sin(phase + Math.PI - 1.2)) * 0.7 * amount;
  p.arm[0].rotation.z = -a * 0.8;
  p.arm[1].rotation.z = a * 0.8;
  p.fore[0].rotation.z = p.fore[1].rotation.z = 0.25 * amount;
  p.hips.position.y = 0.92 + Math.abs(Math.cos(phase)) * 0.02 * amount;
}

/** Seated paddling stroke on one side (side = +1 → left/+z). */
export function animatePaddle(p: Person, phase: number, side: number, amount = 1) {
  const s = Math.sin(phase) * amount;
  p.spine.rotation.z = -0.2 - s * 0.18;
  p.spine.rotation.x = side * 0.15;
  const top = side > 0 ? 1 : 0, low = 1 - top; // hand on top of the shaft is on the far side
  p.arm[top].rotation.set(-side * 0.5, 0, 1.4 + s * 0.4);
  p.fore[top].rotation.z = 0.7;
  p.arm[low].rotation.set(side * 0.35, 0, 0.6 + s * 0.6);
  p.fore[low].rotation.z = 0.3;
}

// ---------------- baking (for crowds) ----------------
const bakedMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.7, side: THREE.DoubleSide });
/**
 * Merge every joint's meshes into a single vertex-coloured mesh (≈13 draw calls per person
 * instead of ~35) — the rig groups stay, so all the pose/animation helpers still work.
 */
export function bakePerson(p: Person, castShadow = false) {
  const groups = new Set<THREE.Object3D>();
  p.root.traverse((o) => {
    if ((o as THREE.Mesh).isMesh && o.parent) groups.add(o.parent);
  });
  for (const g of groups) {
    const meshes = g.children.filter((c) => (c as THREE.Mesh).isMesh) as THREE.Mesh[];
    const geos = meshes.map((m) => {
      m.updateMatrix();
      let geo = m.geometry.clone().applyMatrix4(m.matrix);
      if (geo.index) geo = geo.toNonIndexed();
      if (geo.attributes.uv) geo.deleteAttribute('uv');
      if (!geo.attributes.normal) geo.computeVertexNormals();
      const c = ((m.material as THREE.MeshStandardMaterial).color ?? new THREE.Color(1, 1, 1)).clone();
      const n = geo.attributes.position.count, arr = new Float32Array(n * 3);
      for (let i = 0; i < n; i++) c.toArray(arr, i * 3);
      geo.setAttribute('color', new THREE.BufferAttribute(arr, 3));
      return geo;
    });
    meshes.forEach((m) => g.remove(m));
    const mm = new THREE.Mesh(mergeGeometries(geos), bakedMat);
    mm.castShadow = castShadow;
    g.add(mm);
  }
  return p;
}

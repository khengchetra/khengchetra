import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { smooth } from './geometry';
import { LAYOUT } from './landscape';
import { animatePaddle, createPerson, poseSit, type Person } from './people';

/*
 * Angkorian boats (as carved on the Bayon reliefs): long slender hulls with upturned ends,
 * paddled by people in sampot wraps with hair in a top-knot, carrying sandstone blocks,
 * rice baskets and clay jars around the moat — plus a small lotus canoe on the reflecting pool.
 * Everything is modelled in metres and scaled per boat.
 */

// ---------- geometry helpers (all non-indexed + vertex colour so parts merge into one mesh) ----------
const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
const paint = (g: THREE.BufferGeometry, color: THREE.ColorRepresentation) => {
  const ng = g.index ? g.toNonIndexed() : g;
  ng.deleteAttribute('uv');
  const c = new THREE.Color(color), n = ng.attributes.position.count, arr = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) c.toArray(arr, i * 3);
  ng.setAttribute('color', new THREE.BufferAttribute(arr, 3));
  if (!ng.attributes.normal) ng.computeVertexNormals();
  return ng;
};
const limb = (a: THREE.Vector3, b: THREE.Vector3, r: number, color: THREE.ColorRepresentation, r2 = r) => {
  const d = new THREE.Vector3().subVectors(b, a);
  const g = new THREE.CylinderGeometry(r2, r, d.length(), 7);
  g.translate(0, d.length() / 2, 0);
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), d.normalize()));
  g.translate(a.x, a.y, a.z);
  return paint(g, color);
};
const blob = (sx: number, sy: number, sz: number, x: number, y: number, z: number, color: THREE.ColorRepresentation) => {
  const g = new THREE.SphereGeometry(1, 12, 9);
  g.scale(sx, sy, sz);
  g.translate(x, y, z);
  return paint(g, color);
};
const block = (sx: number, sy: number, sz: number, x: number, y: number, z: number, color: THREE.ColorRepresentation) => {
  const g = new THREE.BoxGeometry(sx, sy, sz);
  g.translate(x, y + sy / 2, z);
  return paint(g, color);
};
const merge = (gs: THREE.BufferGeometry[]) => mergeGeometries(gs);


// ---------- hull ----------
/** Slender hull along +x, gunwale at y = 0, keel at y = -D, ends sweep up like a naga tail. */
function hull(L: number, W: number, D: number, up: number) {
  const NU = 40, NV = 10, pos: number[] = [], idx: number[] = [];
  for (let i = 0; i <= NU; i++) {
    const u = i / NU, e = Math.abs(2 * u - 1);
    const x = (u - 0.5) * L;
    const w = W * Math.sqrt(Math.max(0, 1 - Math.pow(e, 2.4)));
    const yTop = up * Math.pow(e, 5);
    const yKeel = -D * (1 - Math.pow(e, 3)) + yTop * 0.6;
    for (let j = 0; j <= NV; j++) {
      const ph = (j / NV) * Math.PI; // 0 = one gunwale, π = other
      pos.push(x, yTop + (yKeel - yTop) * Math.sin(ph), w * Math.cos(ph));
    }
  }
  for (let i = 0; i < NU; i++)
    for (let j = 0; j < NV; j++) {
      const a = i * (NV + 1) + j, b = a + NV + 1;
      idx.push(a, b, a + 1, b, b + 1, a + 1);
    }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  const parts = [paint(g, 0x4a2e1a)];
  // floor boards + thwarts + carved prow knob
  parts.push(block(L * 0.7, 0.04, W * 1.3, 0, -D * 0.62, 0, 0x6e4a2c));
  for (let k = -2; k <= 2; k++) parts.push(block(0.08, 0.05, W * 1.9, k * L * 0.14, -0.08, 0, 0x5a3a22));
  parts.push(blob(0.09, 0.14, 0.09, L * 0.5, up + 0.05, 0, 0x3a2414), blob(0.09, 0.14, 0.09, -L * 0.5, up + 0.05, 0, 0x3a2414));
  return merge(parts);
}

// ---------- people ----------
type Rower = { p: Person; oar: THREE.Object3D; ph: number; side: number; kind: 'paddle' | 'steer' };

const oarMat = new THREE.MeshStandardMaterial({ color: 0x3a2616, roughness: 0.8 });
function shaft(a: THREE.Vector3, b: THREE.Vector3, r: number, blade?: [number, number]) {
  const g = new THREE.Group();
  const d = new THREE.Vector3().subVectors(b, a), len = d.length();
  const c = new THREE.CylinderGeometry(r, r, len, 6);
  c.translate(0, len / 2, 0);
  const m = new THREE.Mesh(c, oarMat);
  m.quaternion.setFromUnitVectors(V(0, 1, 0), d.normalize());
  m.position.copy(a);
  g.add(m);
  if (blade) {
    const bl = new THREE.Mesh(new THREE.SphereGeometry(1, 10, 6), oarMat);
    bl.scale.set(blade[0], blade[1], 0.012);
    bl.quaternion.copy(m.quaternion);
    bl.position.copy(b);
    g.add(bl);
  }
  g.traverse((o) => (o.castShadow = true));
  return g;
}

/** Seated paddler (faces +x), root at the boat floor. */
function paddler(side: number, seed: number): { root: THREE.Group; rower: Rower } {
  const p = createPerson({ seed, hat: seed % 5 === 0 ? 'krama' : 'none' });
  poseSit(p);
  const rig = new THREE.Group();
  rig.position.set(0.12, 0.42, 0);
  rig.add(shaft(V(0.12, 0.2, -side * 0.05), V(0.38, -1.05, side * 0.72), 0.022, [0.08, 0.22]));
  p.spine.add(rig);
  return { root: p.root, rower: { p, oar: rig, ph: seed * 0.37, side, kind: 'paddle' } };
}

/** Standing steersman at the stern with a long steering oar trailing behind. */
function steersman(seed: number): { root: THREE.Group; rower: Rower } {
  const p = createPerson({ seed: seed + 2, hat: 'hat' });
  const rig = new THREE.Group();
  rig.position.set(0.15, 0.3, 0.15);
  rig.add(shaft(V(0.2, 0.05, 0.05), V(-2.3, -1.55, 0.55), 0.03, [0.3, 0.1]));
  p.spine.add(rig);
  for (const i of [0, 1]) {
    p.arm[i].rotation.set(i ? 0.2 : -0.3, 0, 0.75);
    p.fore[i].rotation.z = 0.9;
  }
  p.thigh[0].rotation.z = 0.15;
  p.thigh[1].rotation.z = -0.2;
  return { root: p.root, rower: { p, oar: rig, ph: seed, side: 1, kind: 'steer' } };
}

// ---------- cargo ----------
function cargo(kind: 'stone' | 'goods' | 'lotus', L: number, D: number, seed: number) {
  const gs: THREE.BufferGeometry[] = [];
  const floor = -D * 0.6;
  let r = seed;
  const rnd = () => ((r = (r * 9301 + 49297) % 233280) / 233280);
  if (kind === 'stone') {
    // freshly quarried sandstone blocks (Phnom Kulen) on their way to the building site
    for (let i = 0; i < 4; i++)
      gs.push(block(0.95, 0.5, 0.62, (i - 1.5) * 1.05, floor, (rnd() - 0.5) * 0.1, i % 2 ? 0x9c9282 : 0xa89c88));
    gs.push(block(0.9, 0.45, 0.58, -0.5, floor + 0.5, 0.02, 0x948a7a), block(0.85, 0.45, 0.55, 0.55, floor + 0.5, -0.02, 0xa09484));
  } else if (kind === 'goods') {
    for (let i = 0; i < 3; i++) {
      const x = (i - 1) * 0.85;
      // woven rice baskets heaped with paddy
      const b = new THREE.CylinderGeometry(0.3, 0.24, 0.42, 12);
      b.translate(x, floor + 0.21, 0.2);
      gs.push(paint(b, 0x9a7a48), blob(0.28, 0.12, 0.28, x, floor + 0.42, 0.2, 0xd8c890));
      // terracotta jars
      const pts = [0, 0.16, 0.25, 0.27, 0.22, 0.12, 0.14].map((w, k) => new THREE.Vector2(w, k * 0.09));
      const j = new THREE.LatheGeometry(pts, 12);
      j.translate(x + 0.1, floor, -0.22);
      gs.push(paint(j, 0x8e4a2a));
    }
    gs.push(block(0.6, 0.3, 0.45, 1.3, floor, 0, 0x6a5a3a), block(0.5, 0.25, 0.4, -1.4, floor, 0, 0x7a3a28));
  } else {
    // bundles of lotus flowers and leaves
    for (let i = 0; i < 2; i++) {
      const b = new THREE.CylinderGeometry(0.22, 0.17, 0.3, 10);
      b.translate((i - 0.5) * 0.6, floor + 0.15, 0);
      gs.push(paint(b, 0x9a7a48));
      for (let k = 0; k < 5; k++)
        gs.push(blob(0.07, 0.1, 0.07, (i - 0.5) * 0.6 + (rnd() - 0.5) * 0.25, floor + 0.36, (rnd() - 0.5) * 0.25, 0xe88aae));
    }
    gs.push(blob(0.35, 0.04, 0.3, 0.6, floor + 0.05, 0, 0x2d5a26));
  }
  return merge(gs);
}

// ---------- boats ----------
type Boat = {
  g: THREE.Group;
  rowers: Rower[];
  curve: THREE.Curve<THREE.Vector3>;
  len: number;
  speed: number;
  s0: number;
  lane: number;
  turn: number;
  ph: number;
};

function makeBoat(
  scene: THREE.Scene,
  mat: THREE.Material,
  opts: { L: number; scale: number; kind: 'stone' | 'goods' | 'lotus'; paddlers: number; steer: boolean; seed: number },
) {
  const { L, scale, kind, paddlers, steer, seed } = opts;
  const W = L * 0.075 + 0.25, D = 0.55;
  const g = new THREE.Group();
  const inner = new THREE.Group();
  inner.scale.setScalar(scale);
  inner.position.y = 0.3 * scale; // waterline ≈ 0.3 m below the gunwale
  g.add(inner);
  inner.add(new THREE.Mesh(hull(L, W, D, kind === 'lotus' ? 0.35 : 0.9), mat));
  inner.add(new THREE.Mesh(cargo(kind, L, D, seed + 3), mat));
  const rowers: Rower[] = [];
  const cargoHalf = kind === 'stone' ? 2.2 : kind === 'goods' ? 1.8 : 0.9;
  for (let i = 0; i < paddlers; i++) {
    const front = i % 2 === 0;
    const k = Math.floor(i / 2);
    const x = front ? cargoHalf + 0.35 + k * 0.85 : -cargoHalf - 0.35 - k * 0.85;
    const side = i % 4 < 2 ? 1 : -1;
    const p = paddler(side, seed * 5 + i);
    p.root.position.set(x, -D * 0.55, 0);
    inner.add(p.root);
    rowers.push(p.rower);
  }
  if (steer) {
    const s = steersman(seed);
    s.root.position.set(-(L / 2 - 0.75), -D * 0.4, 0);
    inner.add(s.root);
    rowers.push(s.rower);
  }
  g.traverse((o) => (o.castShadow = true));
  scene.add(g);
  return { g, rowers };
}

/** Rounded-rectangle-ish U path along the moat (open at the west causeway). */
function moatPath() {
  const { COMPOUND: C, MOAT } = LAYOUT;
  const xw = C.x0 - MOAT / 2, xe = C.x1 + MOAT / 2, zn = C.z + MOAT / 2;
  const pts = [
    [xw, 6], [xw, 30], [xw + 1.2, zn - 2.5], [xw + 9, zn], [0, zn], [xe - 9, zn], [xe - 1.2, zn - 2.5], [xe, 30],
    [xe, -30], [xe - 1.2, -zn + 2.5], [xe - 9, -zn], [0, -zn], [xw + 9, -zn], [xw + 1.2, -zn + 2.5], [xw, -30], [xw, -6],
  ].map(([x, z]) => V(x, 0, z));
  return new THREE.CatmullRomCurve3(pts, false, 'centripetal');
}

export function createBoats(scene: THREE.Scene) {
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.75, metalness: 0 });
  const boats: Boat[] = [];
  const moat = moatPath();
  const moatLen = moat.getLength();
  const plan: { kind: 'stone' | 'goods'; L: number; paddlers: number }[] = [
    { kind: 'stone', L: 11, paddlers: 6 },
    { kind: 'goods', L: 9, paddlers: 4 },
    { kind: 'stone', L: 11, paddlers: 6 },
    { kind: 'goods', L: 9, paddlers: 4 },
    { kind: 'goods', L: 8, paddlers: 2 },
    { kind: 'stone', L: 11, paddlers: 6 },
  ];
  plan.forEach((p, i) => {
    const b = makeBoat(scene, mat, { ...p, scale: 0.34, steer: true, seed: i + 1 });
    boats.push({ ...b, curve: moat, len: moatLen, speed: 1.1 + (i % 3) * 0.15, s0: i / plan.length, lane: i % 2 ? 3 : -3, turn: 3.5, ph: i * 1.7 });
  });
  // small lotus canoe drifting along the far edge of the reflecting pool, in the sunrise view
  {
    const P = LAYOUT.POOLS;
    const line = new THREE.LineCurve3(V(P.x1 - 1.8, 0, P.zIn + 3.6), V(P.x1 - 1.8, 0, P.zOut - 2.2));
    const b = makeBoat(scene, mat, { kind: 'lotus', L: 5.5, paddlers: 1, steer: true, scale: 0.3, seed: 9 });
    boats.push({ ...b, curve: line, len: line.getLength(), speed: 0.32, s0: 0.15, lane: 0, turn: 4, ph: 0.4 });
  }

  const p = new THREE.Vector3(), tan = new THREE.Vector3();
  return (t: number) => {
    for (const b of boats) {
      // ping-pong along the path, turning around in place at each end
      const run = b.len / b.speed, cycle = 2 * (run + b.turn);
      const tau = (((t + b.s0 * cycle) % cycle) + cycle) % cycle;
      let s: number, dir: number, spin = 0;
      if (tau < run) { s = tau / run; dir = 1; }
      else if (tau < run + b.turn) { s = 1; dir = 1; spin = smooth((tau - run) / b.turn); }
      else if (tau < 2 * run + b.turn) { s = 1 - (tau - run - b.turn) / run; dir = -1; }
      else { s = 0; dir = -1; spin = smooth((tau - 2 * run - b.turn) / b.turn); }
      b.curve.getPointAt(s, p);
      b.curve.getTangentAt(s, tan);
      const yaw = Math.atan2(-tan.z, tan.x) + (dir < 0 ? Math.PI : 0) + spin * Math.PI;
      // keep each boat in its own lane (lane is relative to the forward direction of travel)
      // lane side flips smoothly during the turn, so the boat sweeps across in a U-turn
      const side = tau < run ? 1 : tau < run + b.turn ? 1 - 2 * spin : tau < 2 * run + b.turn ? -1 : -1 + 2 * spin;
      const nx = -tan.z * side, nz = tan.x * side;
      b.g.position.set(p.x + nx * b.lane, Math.sin(t * 1.3 + b.ph) * 0.02, p.z + nz * b.lane);
      b.g.rotation.set(Math.sin(t * 1.1 + b.ph) * 0.025, yaw, Math.sin(t * 0.9 + b.ph) * 0.012);
      const moving = spin === 0;
      for (const r of b.rowers) {
        if (r.kind === 'paddle') {
          const ph = t * 2.4 + r.ph, k = moving ? 1 : 0.25;
          animatePaddle(r.p, ph, r.side, k);
          r.oar.rotation.z = -Math.sin(ph) * 0.55 * k;
          r.oar.rotation.x = r.side * Math.max(0, Math.cos(ph)) * 0.2 * k;
        } else {
          r.p.spine.rotation.y = Math.sin(t * 0.8 + r.ph) * 0.15;
          r.oar.rotation.y = Math.sin(t * 0.8 + r.ph) * 0.12;
        }
      }
    }
  };
}

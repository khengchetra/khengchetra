import * as THREE from 'three';
import { smooth } from './geometry';
import { LAYOUT } from './landscape';
import { animateWalk, createPerson, poseRide, poseSit } from './people';

/*
 * Animals of Angkor, modelled in metres (facing +x, feet on y = 0) and shown ~3× life size
 * like the other figures so they read at landscape distance:
 *  - Asian elephant with mahout, howdah and a parasol-shaded passenger (as on the Angkor reliefs)
 *  - Indochinese tiger (procedural stripes)
 *  - white Khmer zebu cattle (hump + dewlap) with a herder
 *  - water buffalo with swept-back horns, bathing in the pool and grazing the rice fields
 */
export const CS = 0.3; // world units per metre for creatures

// ---------------------------------------------------------------- geometry helpers
type Key = [u: number, w: number, top: number, bot: number, dy?: number];
const interp = (keys: Key[], u: number) => {
  let i = 0;
  while (i < keys.length - 2 && u > keys[i + 1][0]) i++;
  const a = keys[i], b = keys[i + 1], k = smooth((u - a[0]) / (b[0] - a[0] || 1));
  const L = (j: number) => (a[j] ?? 0) + (((b[j] ?? 0) - (a[j] ?? 0)) * k);
  return { w: L(1), t: L(2), b: L(3), dy: L(4) };
};
/** Organic body sculpted along +x: elliptical cross-sections with separate back/belly heights. */
function sculpt(len: number, keys: Key[], nx = 28, nt = 20) {
  const pos: number[] = [], idx: number[] = [];
  for (let i = 0; i <= nx; i++) {
    const u = i / nx, x = (u - 0.5) * len;
    const s = interp(keys, u);
    const cap = Math.sin(Math.PI * Math.min(1, Math.min(u, 1 - u) * 2 / 0.12) / 2); // round the ends
    for (let j = 0; j <= nt; j++) {
      const a = (j / nt) * Math.PI * 2, sn = Math.sin(a), cs = Math.cos(a);
      const y = (sn > 0 ? s.t : s.b) * sn * cap + s.dy;
      pos.push(x, y, s.w * cs * cap);
    }
  }
  for (let i = 0; i < nx; i++)
    for (let j = 0; j < nt; j++) {
      const a = i * (nt + 1) + j, b = a + nt + 1;
      idx.push(a, b, a + 1, b, b + 1, a + 1);
    }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}
/** Tapered limb hanging down from its joint (origin) by `len`. */
function limb(r0: number, r1: number, len: number, seg = 10) {
  const pts: THREE.Vector2[] = [];
  for (let i = 0; i <= 8; i++) {
    const k = i / 8, r = r0 + (r1 - r0) * k;
    const bulge = 1 + 0.12 * Math.sin(Math.PI * k);
    pts.push(new THREE.Vector2(i === 0 || i === 8 ? r * 0.55 : r * bulge, -k * len));
  }
  pts.unshift(new THREE.Vector2(0, r0 * 0.4));
  pts.push(new THREE.Vector2(0, -len - r1 * 0.3));
  return new THREE.LatheGeometry(pts.reverse(), seg);
}
const ellipsoid = (sx: number, sy: number, sz: number) => {
  const g = new THREE.SphereGeometry(1, 16, 12);
  g.scale(sx, sy, sz);
  return g;
};
const M = (g: THREE.BufferGeometry, m: THREE.Material, x = 0, y = 0, z = 0) => {
  const o = new THREE.Mesh(g, m);
  o.position.set(x, y, z);
  o.castShadow = true;
  o.receiveShadow = true;
  return o;
};
const G = (x = 0, y = 0, z = 0) => {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  return g;
};

// ---------------------------------------------------------------- skin shaders
const NOISE = /* glsl */ `
  varying vec3 vObj; varying vec3 vObjN;
  float h3(vec3 p){ return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }
  float n3(vec3 p){ vec3 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f);
    return mix(mix(mix(h3(i), h3(i+vec3(1,0,0)), f.x), mix(h3(i+vec3(0,1,0)), h3(i+vec3(1,1,0)), f.x), f.y),
               mix(mix(h3(i+vec3(0,0,1)), h3(i+vec3(1,0,1)), f.x), mix(h3(i+vec3(0,1,1)), h3(i+vec3(1,1,1)), f.x), f.y), f.z); }`;
function skinMaterial(
  color: THREE.ColorRepresentation,
  rough: number,
  opts: { wrinkle?: number; freckle?: boolean; stripes?: { axis: THREE.Vector3; freq: number; belly: boolean }; coat?: { top: number; belly: number; hair: number } } = {},
) {
  const m = new THREE.MeshStandardMaterial({ color, roughness: rough });
  const key = JSON.stringify({ c: new THREE.Color(color).getHex(), rough, w: opts.wrinkle, f: opts.freckle, s: opts.stripes ? [opts.stripes.axis.toArray(), opts.stripes.freq, opts.stripes.belly] : 0, co: opts.coat });
  m.customProgramCacheKey = () => key;
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uAxis = { value: opts.stripes?.axis ?? new THREE.Vector3(1, 0, 0) };
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vObj; varying vec3 vObjN;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvObj = position; vObjN = normal;');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>\nuniform vec3 uAxis;\n${NOISE}`)
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        float nn = n3(vObj * 6.0) * 0.6 + n3(vObj * 23.0) * 0.4;
        diffuseColor.rgb *= 0.9 + 0.2 * nn;
        ${
          opts.freckle
            ? `float fr = smoothstep(0.7, 0.8, n3(vObj * 30.0)) * smoothstep(0.55, 0.85, n3(vObj * 2.5));
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.6, 0.47, 0.42), fr * 0.45);`
            : ''
        }
        ${
          opts.coat
            ? `{ // short hair coat: darker along the back / neck, pale belly, fine hair grain
          float up = normalize(vObjN).y;
          diffuseColor.rgb *= mix(1.0, ${opts.coat.top.toFixed(2)}, smoothstep(0.3, 0.95, up));
          diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * ${opts.coat.belly.toFixed(2)} + 0.06, smoothstep(-0.3, -0.85, up));
          diffuseColor.rgb *= 0.93 + 0.14 * n3(vObj * vec3(90.0, 260.0, 90.0));
        }`
            : ''
        }
        ${
          opts.stripes
            ? `float c = dot(vObj, uAxis) * ${opts.stripes.freq.toFixed(2)} + n3(vObj * 4.0) * 2.6 + sin(vObj.y * 9.0 + vObj.z * 7.0) * 0.5;
        float st = smoothstep(0.78, 0.9, 0.5 + 0.5 * sin(c)) * smoothstep(0.25, 0.55, n3(vObj * 9.0 + 3.0) + 0.3);
        float belly = ${opts.stripes.belly ? 'smoothstep(-0.15, -0.6, normalize(vObjN).y)' : '0.0'};
        vec3 base = mix(vec3(0.78, 0.33, 0.06), vec3(0.93, 0.88, 0.78), belly);
        diffuseColor.rgb = mix(base, vec3(0.03, 0.025, 0.02), st * (1.0 - belly * 0.7));`
            : ''
        }`,
      )
      .replace(
        '#include <normal_fragment_maps>',
        `#include <normal_fragment_maps>
        ${opts.coat ? `{ vec3 q = vObj * vec3(80.0, 240.0, 80.0); normal = normalize(normal + ${opts.coat.hair.toFixed(2)} * vec3(n3(q) - 0.5, 0.0, n3(q + 3.7) - 0.5)); }` : ''}
        ${opts.wrinkle ? `{ vec3 q = vObj * 40.0; normal = normalize(normal + ${opts.wrinkle.toFixed(2)} * vec3(n3(q) - 0.5, n3(q + 7.1) - 0.5, n3(q + 3.7) - 0.5)); }` : ''}`,
      );
  };
  return m;
}

// ---------------------------------------------------------------- quadruped rig
type Leg = { hip: THREE.Group; knee: THREE.Group; front: boolean; off: number };
export type Quad = {
  root: THREE.Group; // positioned/rotated in the world
  body: THREE.Group; // bobs
  neck: THREE.Group; // pitches (grazing)
  head: THREE.Group;
  legs: Leg[];
  tail: THREE.Group[];
  trunk?: THREE.Group[];
  ears?: THREE.Object3D[];
  stride: number; // metres per gait cycle
};

function addLegs(body: THREE.Group, mat: THREE.Material, hoofMat: THREE.Material, spec: { fx: number; hx: number; z: number; y: number; up: [number, number, number]; lo: [number, number, number]; hoof: [number, number] }) {
  const legs: Leg[] = [];
  const offs: Record<string, number> = { HL: 0, FL: 0.25, HR: 0.5, FR: 0.75 }; // lateral-sequence walk
  for (const [name, x, z] of [['FL', spec.fx, spec.z], ['FR', spec.fx, -spec.z], ['HL', spec.hx, spec.z], ['HR', spec.hx, -spec.z]] as const) {
    const front = name[0] === 'F';
    const hip = G(x, spec.y, z);
    hip.add(M(limb(spec.up[0], spec.up[1], spec.up[2]), mat));
    const knee = G(0, -spec.up[2], 0);
    knee.add(M(limb(spec.lo[0], spec.lo[1], spec.lo[2]), mat));
    knee.add(M(ellipsoid(spec.lo[0] * 1.25, spec.lo[0] * 1.4, spec.lo[0] * 1.15), mat)); // knee / hock joint
    const hoof = new THREE.CylinderGeometry(spec.hoof[0] * 0.9, spec.hoof[0], spec.hoof[1], 12);
    hoof.translate(0, -spec.lo[2] - spec.hoof[1] / 2 + 0.02, 0);
    knee.add(M(hoof, hoofMat));
    hip.add(knee);
    body.add(hip);
    legs.push({ hip, knee, front, off: offs[name] });
  }
  return legs;
}

function addTail(parent: THREE.Group, mat: THREE.Material, tipMat: THREE.Material, n: number, seg: number, r0: number, r1: number, droop: number) {
  const segs: THREE.Group[] = [];
  let p = parent;
  for (let i = 0; i < n; i++) {
    const g = G(0, i === 0 ? 0 : -seg, 0);
    const r = r0 + ((r1 - r0) * i) / n;
    g.add(M(limb(r, r * 0.9, seg, 7), i === n - 1 ? tipMat : mat));
    g.rotation.z = i === 0 ? droop : 0.05;
    p.add(g);
    segs.push(g);
    p = g;
  }
  return segs;
}

/** Walk / idle animation for any quadruped. */
export function animateQuad(q: Quad, phase: number, amt: number, t: number, graze: number) {
  for (const L of q.legs) {
    const a = (phase + L.off) * Math.PI * 2;
    L.hip.rotation.z = Math.sin(a) * 0.32 * amt;
    L.knee.rotation.z = -Math.max(0, Math.sin(a + (L.front ? 1.3 : 0.9))) * (L.front ? 0.75 : 0.55) * amt;
  }
  q.body.position.y = Math.abs(Math.sin(phase * Math.PI * 2)) * 0.03 * amt;
  q.body.rotation.x = Math.sin(phase * Math.PI * 2) * 0.02 * amt;
  q.neck.rotation.z = -graze * 0.95 + Math.sin(phase * Math.PI * 4) * 0.04 * amt + Math.sin(t * 0.7) * 0.03;
  q.tail.forEach((s, i) => (s.rotation.x = Math.sin(t * 2.2 - i * 0.6) * 0.18));
  q.trunk?.forEach((s, i) => {
    s.rotation.z = (i === 0 ? 0.05 : 0.06 + graze * 0.12) + Math.sin(t * 1.3 - i * 0.5) * 0.06;
    s.rotation.x = Math.sin(t * 0.9 - i * 0.4) * 0.05;
  });
  q.ears?.forEach((e, i) => (e.rotation.y = (i ? -1 : 1) * (0.15 + Math.sin(t * 1.7 + i) * 0.12)));
}

// ---------------------------------------------------------------- species
export function elephant(): Quad {
  const skin = skinMaterial(0x6c6661, 0.95, { wrinkle: 0.35, freckle: true });
  const sole = new THREE.MeshStandardMaterial({ color: 0x3b3834, roughness: 1 });
  const root = G(), body = G();
  root.add(body);
  body.add(M(sculpt(3.1, [[0, 0.42, 0.55, 0.5, -0.05], [0.18, 0.74, 0.86, 0.82], [0.5, 0.8, 0.98, 0.95, 0.05], [0.8, 0.72, 0.92, 0.82, 0.05], [1, 0.45, 0.6, 0.5, 0]]), skin, 0, 1.78, 0));
  const legs = addLegs(body, skin, sole, { fx: 0.95, hx: -0.95, z: 0.42, y: 1.6, up: [0.3, 0.25, 0.82], lo: [0.24, 0.23, 0.7], hoof: [0.26, 0.1] });
  // head + domed forehead
  const neck = G(1.45, 2.05, 0);
  body.add(neck);
  const head = G(0.45, 0.15, 0);
  neck.add(head);
  head.add(M(sculpt(1.05, [[0, 0.42, 0.5, 0.5], [0.45, 0.48, 0.58, 0.55], [1, 0.3, 0.3, 0.48, -0.15]]), skin));
  for (const s of [1, -1]) head.add(M(ellipsoid(0.28, 0.25, 0.24), skin, 0.12, 0.42, s * 0.16));
  // ears (small, Asian)
  const ears: THREE.Object3D[] = [];
  for (const s of [1, -1]) {
    const ep = G(-0.05, 0.15, s * 0.45);
    const ear = ellipsoid(0.32, 0.42, 0.05);
    ear.translate(-0.25, -0.1, 0);
    ep.add(M(ear, skin));
    ep.rotation.y = s * 0.2;
    head.add(ep);
    ears.push(ep);
    head.add(M(ellipsoid(0.03, 0.03, 0.03), new THREE.MeshStandardMaterial({ color: 0x120c08, roughness: 0.3 }), 0.38, 0.12, s * 0.33));
    // short tusks
    const tusk = new THREE.ConeGeometry(0.06, 0.45, 10);
    tusk.rotateZ(-Math.PI / 2 - 0.9);
    head.add(M(tusk, new THREE.MeshStandardMaterial({ color: 0xe8dcc0, roughness: 0.35 }), 0.5, -0.4, s * 0.17));
  }
  // trunk: chain of tapering segments
  const trunk: THREE.Group[] = [];
  let p = G(0.5, -0.25, 0);
  head.add(p);
  for (let i = 0; i < 9; i++) {
    const r = 0.17 - i * 0.013;
    const seg = G(0, i === 0 ? 0 : -0.2, 0);
    seg.add(M(limb(r, r - 0.012, 0.2, 10), skin));
    p.add(seg);
    trunk.push(seg);
    p = seg;
  }
  trunk[0].rotation.z = 0.15;
  const tailBase = G(-1.5, 2.1, 0);
  body.add(tailBase);
  const tail = addTail(tailBase, skin, new THREE.MeshStandardMaterial({ color: 0x1c1a18, roughness: 1 }), 4, 0.25, 0.05, 0.03, -0.25);
  return { root, body, neck, head, legs, tail, trunk, ears, stride: 1.9 };
}

function tiger(): Quad {
  const body = G(), root = G();
  root.add(body);
  const furBody = skinMaterial(0xc86a20, 0.9, { stripes: { axis: new THREE.Vector3(1, 0, 0), freq: 40, belly: true } });
  const furLeg = skinMaterial(0xc86a20, 0.9, { stripes: { axis: new THREE.Vector3(0, 1, 0), freq: 34, belly: false } });
  const furHead = skinMaterial(0xc86a20, 0.9, { stripes: { axis: new THREE.Vector3(0, 0.6, 1), freq: 48, belly: true } });
  const cream = new THREE.MeshStandardMaterial({ color: 0xece2cc, roughness: 0.95 });
  const dark = new THREE.MeshStandardMaterial({ color: 0x15100c, roughness: 0.6 });
  body.add(M(sculpt(1.65, [[0, 0.17, 0.2, 0.2, 0.02], [0.2, 0.22, 0.24, 0.24], [0.55, 0.2, 0.22, 0.22, 0.02], [0.82, 0.24, 0.27, 0.34, 0.02], [1, 0.17, 0.22, 0.22, 0.05]]), furBody, 0, 0.74, 0));
  const legs = addLegs(body, furLeg, cream, { fx: 0.55, hx: -0.58, z: 0.14, y: 0.68, up: [0.1, 0.075, 0.36], lo: [0.07, 0.06, 0.28], hoof: [0.075, 0.05] });
  const neck = G(0.85, 0.85, 0);
  body.add(neck);
  neck.add(M(sculpt(0.35, [[0, 0.17, 0.2, 0.2], [1, 0.15, 0.17, 0.17]]), furBody, 0.05, 0, 0));
  const head = G(0.25, 0.05, 0);
  neck.add(head);
  head.add(M(sculpt(0.42, [[0, 0.17, 0.16, 0.15], [0.5, 0.17, 0.15, 0.13], [0.85, 0.11, 0.09, 0.09, -0.03], [1, 0.08, 0.06, 0.07, -0.04]]), furHead, 0.08, 0, 0));
  for (const s of [1, -1]) {
    head.add(M(ellipsoid(0.08, 0.1, 0.09), cream, 0.14, -0.06, s * 0.09)); // white cheek ruff
    const ear = ellipsoid(0.03, 0.07, 0.06);
    head.add(M(ear, dark, -0.05, 0.15, s * 0.11));
    head.add(M(ellipsoid(0.022, 0.018, 0.02), new THREE.MeshStandardMaterial({ color: 0xd8b040, roughness: 0.2, emissive: 0x332200 }), 0.2, 0.06, s * 0.07));
  }
  head.add(M(ellipsoid(0.035, 0.025, 0.04), new THREE.MeshStandardMaterial({ color: 0x8a5a50, roughness: 0.4 }), 0.3, 0.0, 0)); // nose
  const tailBase = G(-0.8, 0.82, 0);
  body.add(tailBase);
  const tail = addTail(tailBase, furLeg, dark, 7, 0.14, 0.045, 0.035, 1.0);
  return { root, body, neck, head, legs, tail, stride: 1.3 };
}

function zebu(brown: boolean): Quad {
  // Khmer cattle: fawn / reddish-tan, or off-white with a grey neck & hump
  const coat = skinMaterial(brown ? 0xa27548 : 0xb0a592, 0.75, { coat: brown ? { top: 0.7, belly: 1.2, hair: 0.18 } : { top: 0.6, belly: 0.95, hair: 0.18 } });
  const hoofMat = new THREE.MeshStandardMaterial({ color: 0x2a2420, roughness: 0.7 });
  const root = G(), body = G();
  root.add(body);
  // rump → hook bones → tucked flank → deep chest/brisket → withers
  body.add(M(sculpt(1.6, [[0, 0.15, 0.22, 0.22, 0.03], [0.1, 0.25, 0.3, 0.3, 0.02], [0.3, 0.27, 0.27, 0.29], [0.5, 0.29, 0.28, 0.33], [0.72, 0.27, 0.3, 0.4, -0.02], [0.88, 0.22, 0.3, 0.36, 0.02], [1, 0.15, 0.22, 0.2, 0.05]]), coat, 0, 0.95, 0));
  for (const s of [1, -1]) body.add(M(ellipsoid(0.08, 0.06, 0.07), coat, -0.52, 1.18, s * 0.17)); // hook (hip) bones
  body.add(M(ellipsoid(0.2, 0.2, 0.15), coat, 0.48, 1.24, 0)); // hump
  const legs = addLegs(body, coat, hoofMat, { fx: 0.55, hx: -0.58, z: 0.16, y: 0.82, up: [0.12, 0.055, 0.44], lo: [0.055, 0.04, 0.34], hoof: [0.048, 0.05] });
  const neck = G(0.72, 1.05, 0);
  body.add(neck);
  const nk = sculpt(0.5, [[0, 0.2, 0.24, 0.3], [0.6, 0.15, 0.16, 0.22], [1, 0.12, 0.13, 0.16]]);
  nk.rotateZ(-0.35);
  neck.add(M(nk, coat, 0.2, -0.05, 0));
  neck.add(M(ellipsoid(0.22, 0.17, 0.035), coat, 0.18, -0.26, 0)); // dewlap
  const head = G(0.48, -0.15, 0);
  neck.add(head);
  // broad flat forehead tapering to a deep muzzle
  const hd = sculpt(0.56, [[0, 0.12, 0.14, 0.13], [0.3, 0.135, 0.13, 0.13], [0.7, 0.1, 0.085, 0.11, -0.02], [1, 0.085, 0.06, 0.09, -0.04]]);
  hd.rotateZ(-0.6);
  head.add(M(hd, coat, 0.12, -0.1, 0));
  head.add(M(ellipsoid(0.07, 0.06, 0.085), new THREE.MeshStandardMaterial({ color: 0x2e2622, roughness: 0.35 }), 0.33, -0.36, 0)); // wet muzzle
  const ears: THREE.Object3D[] = [];
  for (const s of [1, -1]) {
    const ep = G(-0.02, 0.02, s * 0.1);
    const e = ellipsoid(0.05, 0.03, 0.12);
    e.translate(0, 0, s * 0.1);
    ep.add(M(e, coat));
    ep.rotation.x = s * 0.4;
    head.add(ep);
    ears.push(ep);
    const horn = new THREE.ConeGeometry(0.025, 0.16, 8);
    horn.rotateX(s * -0.5);
    head.add(M(horn, new THREE.MeshStandardMaterial({ color: 0x5a5048, roughness: 0.5 }), -0.03, 0.12, s * 0.07));
    head.add(M(ellipsoid(0.02, 0.02, 0.02), hoofMat, 0.1, -0.02, s * 0.085));
  }
  const tailBase = G(-0.8, 1.05, 0);
  body.add(tailBase);
  const tail = addTail(tailBase, coat, new THREE.MeshStandardMaterial({ color: 0x222020, roughness: 1 }), 4, 0.17, 0.025, 0.018, -0.15);
  return { root, body, neck, head, legs, tail, ears, stride: 1.1 };
}

function buffalo(): Quad {
  const hide = skinMaterial(0x34312f, 0.55, { wrinkle: 0.15 });
  const legMat = skinMaterial(0x4e4945, 0.7, {});
  const hoofMat = new THREE.MeshStandardMaterial({ color: 0x181614, roughness: 0.6 });
  const root = G(), body = G();
  root.add(body);
  body.add(M(sculpt(1.95, [[0, 0.3, 0.34, 0.36, 0.02], [0.25, 0.4, 0.42, 0.45], [0.6, 0.42, 0.42, 0.47], [0.85, 0.36, 0.45, 0.4, 0.05], [1, 0.24, 0.3, 0.3, 0.06]]), hide, 0, 1.05, 0));
  const legs = addLegs(body, legMat, hoofMat, { fx: 0.68, hx: -0.7, z: 0.22, y: 0.86, up: [0.12, 0.08, 0.45], lo: [0.075, 0.06, 0.38], hoof: [0.075, 0.06] });
  const neck = G(0.9, 1.1, 0);
  body.add(neck);
  const nk = sculpt(0.45, [[0, 0.28, 0.3, 0.32], [1, 0.18, 0.2, 0.22]]);
  nk.rotateZ(-0.45);
  neck.add(M(nk, hide, 0.15, -0.08, 0));
  const head = G(0.38, -0.28, 0);
  neck.add(head);
  const hd = sculpt(0.6, [[0, 0.16, 0.17, 0.16], [0.6, 0.14, 0.12, 0.13, -0.02], [1, 0.12, 0.08, 0.1, -0.05]]);
  hd.rotateZ(-0.75);
  head.add(M(hd, hide, 0.12, -0.12, 0));
  head.add(M(ellipsoid(0.09, 0.07, 0.11), new THREE.MeshStandardMaterial({ color: 0x24211f, roughness: 0.3 }), 0.3, -0.36, 0));
  // big crescent horns sweeping back and up
  const hornMat = new THREE.MeshStandardMaterial({ color: 0x3e3833, roughness: 0.45 });
  for (const s of [1, -1]) {
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.02, 0.1, s * 0.08),
      new THREE.Vector3(-0.05, 0.16, s * 0.35),
      new THREE.Vector3(-0.25, 0.22, s * 0.6),
      new THREE.Vector3(-0.55, 0.32, s * 0.55),
      new THREE.Vector3(-0.68, 0.45, s * 0.35),
    ]);
    const tg = new THREE.TubeGeometry(curve, 24, 1, 8);
    const pp = tg.attributes.position as THREE.BufferAttribute, c = new THREE.Vector3();
    for (let i = 0; i < pp.count; i++) {
      const k = Math.floor(i / 9) / 24, r = 0.075 * (1 - k * 0.85);
      curve.getPoint(k, c);
      pp.setXYZ(i, c.x + (pp.getX(i) - c.x) * r, c.y + (pp.getY(i) - c.y) * r, c.z + (pp.getZ(i) - c.z) * r);
    }
    tg.computeVertexNormals();
    head.add(M(tg, hornMat));
    head.add(M(ellipsoid(0.05, 0.03, 0.09), hide, -0.06, 0.02, s * 0.2)); // ears
    head.add(M(ellipsoid(0.022, 0.022, 0.022), hoofMat, 0.08, 0.0, s * 0.12));
  }
  const tailBase = G(-0.98, 1.2, 0);
  body.add(tailBase);
  const tail = addTail(tailBase, hide, hoofMat, 4, 0.16, 0.03, 0.02, -0.15);
  return { root, body, neck, head, legs, tail, stride: 1.2 };
}

// ---------------------------------------------------------------- behaviour
type Region = { x0: number; x1: number; z0: number; z1: number };
type Agent = {
  q: Quad;
  mode: 'walk' | 'graze';
  timer: number;
  x: number;
  z: number;
  yaw: number;
  tx: number;
  tz: number;
  speed: number; // world units / s
  phase: number;
  graze: number; // 0..1 head-down
  region: Region;
  y: number;
  grazeHead: boolean;
  extra?: (t: number, moving: number) => void;
};

const rand = (a: number, b: number) => a + Math.random() * (b - a);
function place(scene: THREE.Scene, q: Quad, region: Region, speed: number, y = 0, grazeHead = true): Agent {
  q.root.scale.setScalar(CS);
  q.root.traverse((o) => (o.castShadow = true));
  scene.add(q.root);
  const x = rand(region.x0, region.x1), z = rand(region.z0, region.z1);
  return { q, mode: 'graze', timer: rand(0, 4), x, z, yaw: rand(0, 6.28), tx: x, tz: z, speed, phase: rand(0, 1), graze: 0, region, y, grazeHead };
}

function stepAgent(a: Agent, t: number, dt: number) {
  a.timer -= dt;
  let moving = 0;
  if (a.mode === 'graze') {
    if (a.timer <= 0) {
      a.mode = 'walk';
      a.tx = rand(a.region.x0, a.region.x1);
      a.tz = rand(a.region.z0, a.region.z1);
    }
  } else {
    const dx = a.tx - a.x, dz = a.tz - a.z, d = Math.hypot(dx, dz);
    const want = Math.atan2(-dz, dx);
    let dy = ((want - a.yaw + Math.PI) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2) - Math.PI;
    a.yaw += THREE.MathUtils.clamp(dy, -dt * 0.9, dt * 0.9);
    if (d < 0.05) {
      a.mode = 'graze';
      a.timer = rand(3, 9);
    } else {
      const v = a.speed * (Math.abs(dy) > 1 ? 0.35 : 1);
      a.x += Math.cos(a.yaw) * v * dt;
      a.z -= Math.sin(a.yaw) * v * dt;
      moving = v / a.speed;
    }
  }
  a.graze += ((a.mode === 'graze' && a.grazeHead ? 1 : 0) - a.graze) * Math.min(1, dt * 1.2);
  a.phase += (moving * a.speed * dt) / (a.q.stride * CS);
  a.q.root.position.set(a.x, a.y, a.z);
  a.q.root.rotation.y = a.yaw;
  animateQuad(a.q, a.phase, moving, t, a.graze);
  a.extra?.(t, moving);
}

// ---------------------------------------------------------------- scene setup
export function createAnimals(scene: THREE.Scene) {
  const agents: Agent[] = [];
  const P = LAYOUT.POOLS, C = LAYOUT.COMPOUND, MOAT = LAYOUT.MOAT;

  // --- elephant procession on the causeway (ping-pong between the gate and the temple) ---
  const ele = elephant();
  ele.root.scale.setScalar(CS);
  scene.add(ele.root);
  {
    // howdah with a passenger under a parasol, mahout on the neck
    const howdah = G(-0.1, 2.72, 0);
    const wood = new THREE.MeshStandardMaterial({ color: 0x5a3820, roughness: 0.8 });
    const red = new THREE.MeshStandardMaterial({ color: 0x8a1e1a, roughness: 0.9 });
    const gold = new THREE.MeshStandardMaterial({ color: 0xc8a040, roughness: 0.35, metalness: 0.6 });
    const cloth = new THREE.BoxGeometry(1.3, 0.04, 1.45);
    howdah.add(M(cloth, red, 0, -0.06, 0));
    const seat = new THREE.BoxGeometry(0.95, 0.12, 0.85);
    howdah.add(M(seat, wood, 0, 0.04, 0));
    for (const [x, z] of [[0.45, 0.4], [0.45, -0.4], [-0.45, 0.4], [-0.45, -0.4]]) {
      const post = new THREE.CylinderGeometry(0.025, 0.025, 0.35, 6);
      howdah.add(M(post, gold, x, 0.25, z));
    }
    for (const z of [0.4, -0.4]) {
      const rail = new THREE.CylinderGeometry(0.02, 0.02, 0.9, 6);
      rail.rotateZ(Math.PI / 2);
      howdah.add(M(rail, gold, 0, 0.4, z));
    }
    ele.body.add(howdah);
    const noble = createPerson({ seed: 11, cloth: 0xc8a040 });
    poseSit(noble);
    noble.root.position.set(0, 0.1, 0);
    howdah.add(noble.root);
    // parasol held over him
    const parasol = G(0.05, 0.1, -0.25);
    const pole = new THREE.CylinderGeometry(0.018, 0.018, 1.8, 6);
    pole.translate(0, 0.9, 0);
    parasol.add(M(pole, wood));
    const canopy = new THREE.ConeGeometry(0.7, 0.28, 16, 1, true);
    canopy.translate(0, 1.85, 0);
    parasol.add(M(canopy, new THREE.MeshStandardMaterial({ color: 0xb02820, roughness: 0.8, side: THREE.DoubleSide })));
    const fringe = new THREE.CylinderGeometry(0.7, 0.7, 0.12, 16, 1, true);
    fringe.translate(0, 1.66, 0);
    parasol.add(M(fringe, new THREE.MeshStandardMaterial({ color: 0xd8b048, roughness: 0.6, side: THREE.DoubleSide })));
    parasol.rotation.x = 0.12;
    howdah.add(parasol);
    const mahout = createPerson({ seed: 4, hat: 'krama' });
    poseRide(mahout);
    mahout.root.position.set(0.95, 2.55, 0);
    ele.body.add(mahout.root);
    // ankus (hooked goad)
    const goad = new THREE.CylinderGeometry(0.015, 0.015, 0.7, 6);
    goad.rotateZ(-0.8);
    mahout.hand[0].add(M(goad, wood, 0.2, -0.1, 0));
  }
  ele.root.traverse((o) => (o.castShadow = true));
  const cw = { x0: C.x0 + 3.5, x1: P.x1 + 0.8 }; // walk between the west gate and the pools' end
  const eleRun = (cw.x1 - cw.x0) / 0.32, eleTurn = 6;
  const eleUpdate = (t: number) => {
    const cyc = 2 * (eleRun + eleTurn), tau = ((t + cyc * 0.19) % cyc + cyc) % cyc;
    let x: number, yaw: number, moving = 1;
    if (tau < eleRun) { x = cw.x0 + (tau / eleRun) * (cw.x1 - cw.x0); yaw = 0; }
    else if (tau < eleRun + eleTurn) { x = cw.x1; yaw = smooth((tau - eleRun) / eleTurn) * Math.PI; moving = 0.5; }
    else if (tau < 2 * eleRun + eleTurn) { x = cw.x1 - ((tau - eleRun - eleTurn) / eleRun) * (cw.x1 - cw.x0); yaw = Math.PI; }
    else { x = cw.x0; yaw = Math.PI + smooth((tau - 2 * eleRun - eleTurn) / eleTurn) * Math.PI; moving = 0.5; }
    ele.root.position.set(x, 0.35, 0);
    ele.root.rotation.y = yaw;
    animateQuad(ele, (t * 0.32) / (ele.stride * CS) / 1, moving, t, 0);
  };

  // --- water buffalo bathing at the far corner of the reflecting pool (visible at sunrise) ---
  for (const [x, z, yaw] of [[P.x1 - 1.9, P.zIn + 1.0, 2.2], [P.x1 - 3.4, P.zIn + 1.6, 0.4]] as const) {
    const b = buffalo();
    const a = place(scene, b, { x0: x - 0.4, x1: x + 0.4, z0: z - 0.3, z1: z + 0.3 }, 0.08, -0.17, true);
    a.x = x;
    a.z = z;
    a.yaw = yaw;
    agents.push(a);
  }
  // --- zebu cattle with a herder on the grass beyond the south pool (left of the temple) ---
  const herd: Region = { x0: -15.2, x1: -12.3, z0: -6.6, z1: -2.6 }; // (the drill company is just south)
  for (let i = 0; i < 4; i++) agents.push(place(scene, zebu(i !== 2), herd, 0.16, 0.2));
  {
    const herder = createPerson({ seed: 7, hat: 'hat' });
    const stick = new THREE.CylinderGeometry(0.015, 0.015, 1.5, 6);
    herder.hand[0].add(M(stick, new THREE.MeshStandardMaterial({ color: 0x5a4028 }), 0, -0.1, 0));
    const hq: Quad = { root: G(), body: G(), neck: G(), head: G(), legs: [], tail: [], stride: 1.3 };
    hq.root.add(herder.root);
    const a = place(scene, hq, herd, 0.12, 0.2, false);
    a.extra = (t, moving) => animateWalk(herder, a.phase * Math.PI * 2, moving);
    agents.push(a);
  }
  // --- tiger prowling the right-hand bank (comes to drink at the pool edge) ---
  {
    const a = place(scene, tiger(), { x0: -15.1, x1: -13.2, z0: P.zIn + 6.5, z1: P.zOut - 2 }, 0.22, 0.2, true);
    agents.push(a);
  }
  // --- life in the rice fields beyond the moat (seen from the air) ---
  const ox = C.x0 - MOAT - 8;
  for (let i = 0; i < 4; i++) agents.push(place(scene, buffalo(), { x0: ox - 18, x1: ox - 6, z0: 10, z1: 30 }, 0.1, 0.3));
  for (let i = 0; i < 3; i++) agents.push(place(scene, zebu(i !== 1), { x0: ox - 16, x1: ox - 4, z0: -30, z1: -12 }, 0.14, 0.3));
  {
    const e2 = elephant();
    agents.push(place(scene, e2, { x0: C.x1 + MOAT + 6, x1: C.x1 + MOAT + 22, z0: -20, z1: 20 }, 0.2, 0.3, true));
  }

  let last = 0;
  return (t: number, dt: number) => {
    if (t < last - 0.5) for (const a of agents) { a.mode = 'graze'; a.timer = rand(0, 3); }
    last = t;
    const d = Math.min(dt, 0.1);
    for (const a of agents) stepAgent(a, t, d);
    eleUpdate(t);
  };
}

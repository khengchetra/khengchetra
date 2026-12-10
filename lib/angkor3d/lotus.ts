import * as THREE from 'three';
import type { Rng } from './geometry';
import { CAM_END, TGT_END, LAYOUT } from './landscape';

/*
 * Sacred lotus (ឈូក, Nelumbo nucifera) in the reflecting pools:
 *  - round, waxy, cupped leaves raised on stalks above the water, plus young floating leaves
 *  - many-petalled pink flowers (cream at the base) with a yellow seed-head and stamens
 *  - pointed pink buds
 *  - seed pods (ផ្លែឈូក): inverted cones with a flat top full of seed holes, green and dried brown
 */

const canvasTex = (w: number, h: number, draw: (ctx: CanvasRenderingContext2D) => void) => {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  draw(c.getContext('2d')!);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
};

function leafTexture(rnd: Rng) {
  return canvasTex(256, 256, (ctx) => {
    const g = ctx.createRadialGradient(128, 128, 4, 128, 128, 128);
    g.addColorStop(0, '#b9c46a');
    g.addColorStop(0.08, '#6f8f4a');
    g.addColorStop(0.6, '#4f7a45');
    g.addColorStop(0.95, '#466e3e');
    g.addColorStop(1, '#3a5a33');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 256, 256);
    // radial veins that fork toward the rim
    ctx.strokeStyle = 'rgba(205,220,160,0.45)';
    for (let i = 0; i < 21; i++) {
      const a = (i / 21) * Math.PI * 2;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(128, 128);
      const mx = 128 + Math.cos(a) * 80, my = 128 + Math.sin(a) * 80;
      ctx.lineTo(mx, my);
      ctx.stroke();
      ctx.lineWidth = 1;
      for (const da of [-0.08, 0.08]) {
        ctx.beginPath();
        ctx.moveTo(mx, my);
        ctx.lineTo(128 + Math.cos(a + da) * 126, 128 + Math.sin(a + da) * 126);
        ctx.stroke();
      }
    }
    // waxy mottling
    for (let i = 0; i < 400; i++) {
      ctx.fillStyle = `rgba(${rnd() < 0.5 ? '255,255,220' : '20,40,20'},0.05)`;
      ctx.beginPath();
      ctx.arc(rnd() * 256, rnd() * 256, 2 + rnd() * 8, 0, 7);
      ctx.fill();
    }
  });
}

function petalTexture() {
  return canvasTex(64, 256, (ctx) => {
    const g = ctx.createLinearGradient(0, 256, 0, 0); // canvas y=0 is the tip (uv.y=1)
    g.addColorStop(0, '#f6ead8');
    g.addColorStop(0.35, '#f5c6d2');
    g.addColorStop(0.75, '#ea86a8');
    g.addColorStop(1, '#d34f84');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 64, 256);
    ctx.strokeStyle = 'rgba(200,60,110,0.25)';
    ctx.lineWidth = 1;
    for (let i = 1; i < 9; i++) {
      ctx.beginPath();
      ctx.moveTo(32, 256);
      ctx.quadraticCurveTo(32 + (i - 4.5) * 7, 120, 32 + (i - 4.5) * 3.5, 4);
      ctx.stroke();
    }
  });
}

function podTopTexture(rnd: Rng) {
  return canvasTex(128, 128, (ctx) => {
    ctx.fillStyle = '#c9c48a';
    ctx.fillRect(0, 0, 128, 128);
    const holes: [number, number][] = [[64, 64]];
    for (let r = 1; r <= 2; r++)
      for (let k = 0; k < 6 * r + 1; k++) {
        const a = (k / (6 * r + 1)) * Math.PI * 2 + r;
        holes.push([64 + Math.cos(a) * r * 20, 64 + Math.sin(a) * r * 20]);
      }
    for (const [x, y] of holes) {
      ctx.fillStyle = '#3b3420';
      ctx.beginPath();
      ctx.arc(x, y, 7, 0, 7);
      ctx.fill();
      ctx.fillStyle = rnd() < 0.7 ? '#6f7a3a' : '#2a2414'; // green seed / empty
      ctx.beginPath();
      ctx.arc(x, y - 1, 4.5, 0, 7);
      ctx.fill();
    }
  });
}

/** Cupped round leaf, radius 1, centre at origin, rim raised; wavy edge. */
function leafGeometry(cup: number) {
  const NR = 6, NT = 32, pos: number[] = [], uv: number[] = [], idx: number[] = [];
  for (let j = 0; j <= NR; j++) {
    const r = j / NR;
    for (let i = 0; i <= NT; i++) {
      const a = (i / NT) * Math.PI * 2;
      const y = cup * Math.pow(r, 1.6) + 0.05 * Math.sin(a * 7) * r * r * r;
      pos.push(Math.cos(a) * r, y, Math.sin(a) * r);
      uv.push(0.5 + 0.5 * r * Math.cos(a), 0.5 + 0.5 * r * Math.sin(a));
    }
  }
  for (let j = 0; j < NR; j++)
    for (let i = 0; i < NT; i++) {
      const a = j * (NT + 1) + i, b = a + NT + 1;
      idx.push(a, a + 1, b, b, a + 1, b + 1);
    }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

/** One concave petal of length 1 pointing +y (uv.y = 0 base → 1 tip). */
function petal() {
  const NU = 6, NV = 8, pos: number[] = [], uv: number[] = [], idx: number[] = [];
  for (let j = 0; j <= NV; j++) {
    const v = j / NV, w = 0.42 * Math.sin(Math.PI * Math.pow(v, 0.7)) + 0.02;
    for (let i = 0; i <= NU; i++) {
      const u = i / NU - 0.5, x = u * 2 * w;
      pos.push(x, v, -0.5 * x * x - 0.12 * Math.sin(Math.PI * v) + 0.1 * v * v); // cupped, tip curls out slightly
      uv.push(i / NU, v);
    }
  }
  for (let j = 0; j < NV; j++)
    for (let i = 0; i < NU; i++) {
      const a = j * (NU + 1) + i, b = a + NU + 1;
      idx.push(a, a + 1, b, b, a + 1, b + 1);
    }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  return g;
}

/** Whole open flower (petals only), unit size: ~1 across. */
function flowerGeometry(rnd: Rng, open: number) {
  const parts: THREE.BufferGeometry[] = [];
  const rings: [number, number, number][] = [
    [6, 0.18 + 0.15 * open, 0.78],
    [8, 0.45 + 0.35 * open, 0.95],
    [9, 0.8 + 0.5 * open, 0.92],
  ];
  rings.forEach(([n, tilt, len], ri) => {
    for (let k = 0; k < n; k++) {
      const g = petal();
      g.scale(len * 0.55, len * 0.55, len * 0.55);
      g.rotateX(tilt + (rnd() - 0.5) * 0.15); // lean outwards (toward +z)
      g.rotateY((k / n) * Math.PI * 2 + ri * 0.4 + (rnd() - 0.5) * 0.2);
      parts.push(g);
    }
  });
  const m = mergeIndexed(parts);
  m.computeVertexNormals();
  return m;
}

function mergeIndexed(gs: THREE.BufferGeometry[]) {
  const pos: number[] = [], uv: number[] = [], idx: number[] = [];
  for (const g of gs) {
    const base = pos.length / 3;
    pos.push(...(g.attributes.position.array as Float32Array));
    uv.push(...(g.attributes.uv.array as Float32Array));
    for (const i of g.index!.array as Uint16Array) idx.push(base + i);
  }
  const m = new THREE.BufferGeometry();
  m.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  m.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  m.setIndex(idx);
  return m;
}

const lathe = (pts: [number, number][], seg = 14) => new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(r, y)), seg);
/** Vertex colours blended by height (y0 → c0, y1 → c1). */
function gradient(g: THREE.BufferGeometry, y0: number, y1: number, c0: THREE.Color, c1: THREE.Color) {
  const p = g.attributes.position, col = new Float32Array(p.count * 3), c = new THREE.Color();
  for (let i = 0; i < p.count; i++) c.copy(c0).lerp(c1, THREE.MathUtils.clamp((p.getY(i) - y0) / (y1 - y0), 0, 1)).toArray(col, i * 3);
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  return g;
}

export function addLotus(scene: THREE.Scene, rnd: Rng) {
  const P = LAYOUT.POOLS;
  const inPool = (x: number, z: number, m: number) =>
    x > P.x0 + m && x < P.x1 - m && Math.abs(z) > P.zIn + m && Math.abs(z) < P.zOut - m;
  const canoeLane = (x: number) => Math.abs(x - (P.x1 - 1.8)) < 0.8;

  const fwd = new THREE.Vector3().subVectors(TGT_END, CAM_END).setY(0).normalize();
  const right = new THREE.Vector3(-fwd.z, 0, fwd.x);

  // ---- materials ----
  const leafMat = new THREE.MeshStandardMaterial({ map: leafTexture(rnd), roughness: 0.42, side: THREE.DoubleSide });
  const petalMat = new THREE.MeshStandardMaterial({
    map: petalTexture(),
    roughness: 0.55,
    side: THREE.DoubleSide,
    emissive: new THREE.Color(0.25, 0.05, 0.1),
    emissiveIntensity: 0.25,
  });
  const vcMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.55 });
  const stemMat = new THREE.MeshStandardMaterial({ color: 0x55703a, roughness: 0.7 });
  const podTopMat = new THREE.MeshStandardMaterial({ map: podTopTexture(rnd), roughness: 0.8 });

  // ---- geometry ----
  const raisedLeaf = leafGeometry(0.32), floatLeaf = leafGeometry(0.04);
  const flowerGeos = [flowerGeometry(rnd, 1), flowerGeometry(rnd, 0.45)];
  const recept = gradient(lathe([[0, 0], [0.12, 0.02], [0.16, 0.12], [0, 0.13]]), 0, 0.13, new THREE.Color(0.75, 0.72, 0.3), new THREE.Color(0.85, 0.85, 0.35));
  const stamens = new THREE.TorusGeometry(0.17, 0.045, 5, 18);
  stamens.rotateX(Math.PI / 2);
  stamens.translate(0, 0.06, 0);
  gradient(stamens, 0, 0.1, new THREE.Color(0.95, 0.75, 0.2), new THREE.Color(1, 0.85, 0.3));
  const budGeo = gradient(
    lathe([[0, 0], [0.22, 0.12], [0.32, 0.38], [0.3, 0.62], [0.18, 0.88], [0.04, 1.04], [0, 1.08]]),
    0.05, 1.0, new THREE.Color(0.55, 0.62, 0.35), new THREE.Color(0.9, 0.35, 0.55),
  );
  const podGeo = lathe([[0, 0], [0.1, 0.04], [0.26, 0.45], [0.46, 0.84], [0.5, 0.95], [0.47, 1.0], [0, 1.0]], 16);
  const podTop = new THREE.CircleGeometry(0.47, 18);
  podTop.rotateX(-Math.PI / 2);
  podTop.translate(0, 1.001, 0);
  const stemGeo = new THREE.CylinderGeometry(1, 1, 1, 5);
  stemGeo.translate(0, 0.5, 0);

  // ---- instancing ----
  const N = { raised: 110, float: 110, flower: 40, bud: 34, pod: 24 };
  const raised = new THREE.InstancedMesh(raisedLeaf, leafMat, N.raised);
  const floating = new THREE.InstancedMesh(floatLeaf, leafMat, N.float);
  const flowers = flowerGeos.map((g) => new THREE.InstancedMesh(g, petalMat, N.flower));
  const recepts = new THREE.InstancedMesh(recept, vcMat, N.flower);
  const stamenIm = new THREE.InstancedMesh(stamens, vcMat, N.flower);
  const buds = new THREE.InstancedMesh(budGeo, vcMat, N.bud);
  const pods = new THREE.InstancedMesh(podGeo, new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.75 }), N.pod);
  const podTops = new THREE.InstancedMesh(podTop, podTopMat, N.pod);
  const stems = new THREE.InstancedMesh(stemGeo, stemMat, N.raised + N.flower + N.bud + N.pod);

  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), v = new THREE.Vector3(), s = new THREE.Vector3(), col = new THREE.Color();
  const cnt = { raised: 0, float: 0, f: [0, 0], flower: 0, bud: 0, pod: 0, stem: 0 };
  const stem = (x: number, z: number, h: number, r: number, lean: THREE.Euler) => {
    m4.compose(v.set(x, -0.05, z), q.setFromEuler(lean), s.set(r, h + 0.05, r));
    stems.setMatrixAt(cnt.stem++, m4);
    // tip position of the (leaning) stalk
    return new THREE.Vector3(0, h + 0.05, 0).applyQuaternion(q).add(v.set(x, -0.05, z));
  };
  const spot = () => {
    for (let tries = 0; tries < 200; tries++) {
      const d = 5 + Math.pow(rnd(), 1.1) * 14, sd = (rnd() * 2 - 1) * d * 0.8;
      if (Math.abs(sd) < d * 0.2 + 0.4) continue; // keep the temple's reflection clear
      const p = CAM_END.clone().addScaledVector(fwd, d).addScaledVector(right, sd);
      if (inPool(p.x, p.z, 0.3) && !canoeLane(p.x)) return p;
    }
    return null;
  };

  for (let i = 0; i < N.raised + N.float + N.flower + N.bud + N.pod; i++) {
    const p = spot();
    if (!p) continue;
    const lean = e.set((rnd() - 0.5) * 0.35, rnd() * 6.28, (rnd() - 0.5) * 0.35);
    const r = rnd();
    if (r < 0.42 && cnt.raised < N.raised) {
      const h = 0.05 + rnd() * 0.35, sc = 0.11 + rnd() * 0.15;
      const top = stem(p.x, p.z, h, 0.012, new THREE.Euler(lean.x * 0.5, 0, lean.z * 0.5));
      m4.compose(top, q.setFromEuler(new THREE.Euler((rnd() - 0.5) * 0.6, rnd() * 6.28, (rnd() - 0.5) * 0.6)), s.set(sc, sc, sc));
      raised.setMatrixAt(cnt.raised, m4);
      raised.setColorAt(cnt.raised++, col.setHSL(0.24 + rnd() * 0.06, 0.25 + rnd() * 0.2, 0.45 + rnd() * 0.15).multiplyScalar(1.05));
    } else if (r < 0.7 && cnt.float < N.float) {
      const sc = 0.1 + rnd() * 0.15;
      m4.compose(v.set(p.x, 0.02, p.z), q.setFromEuler(new THREE.Euler(0, rnd() * 6.28, 0)), s.set(sc, sc, sc));
      floating.setMatrixAt(cnt.float, m4);
      floating.setColorAt(cnt.float++, col.setHSL(0.22 + rnd() * 0.08, 0.3, 0.5 + rnd() * 0.15).multiplyScalar(1.0));
    } else if (r < 0.82 && cnt.flower < N.flower) {
      const h = 0.25 + rnd() * 0.4, sc = 0.17 + rnd() * 0.1, k = rnd() < 0.65 ? 0 : 1;
      const top = stem(p.x, p.z, h, 0.011, new THREE.Euler(lean.x * 0.4, 0, lean.z * 0.4));
      q.setFromEuler(new THREE.Euler((rnd() - 0.5) * 0.4, rnd() * 6.28, (rnd() - 0.5) * 0.4));
      m4.compose(top, q, s.set(sc, sc, sc));
      flowers[k].setMatrixAt(cnt.f[k]++, m4);
      recepts.setMatrixAt(cnt.flower, m4);
      stamenIm.setMatrixAt(cnt.flower++, m4);
    } else if (r < 0.92 && cnt.bud < N.bud) {
      const h = 0.2 + rnd() * 0.45, sc = 0.09 + rnd() * 0.05;
      const top = stem(p.x, p.z, h, 0.01, new THREE.Euler(lean.x * 0.4, 0, lean.z * 0.4));
      m4.compose(top.setY(top.y - 0.01), q.setFromEuler(new THREE.Euler(lean.x * 0.5, 0, lean.z * 0.5)), s.set(sc * 0.8, sc * 1.3, sc * 0.8));
      buds.setMatrixAt(cnt.bud++, m4);
    } else if (cnt.pod < N.pod) {
      const h = 0.22 + rnd() * 0.4, sc = 0.08 + rnd() * 0.04, dry = rnd() < 0.35;
      const droop = new THREE.Euler(lean.x * 1.2, 0, lean.z * 1.2);
      const top = stem(p.x, p.z, h, 0.01, droop);
      m4.compose(top, q.setFromEuler(new THREE.Euler(droop.x * 1.5, rnd() * 6.28, droop.z * 1.5)), s.set(sc, sc, sc));
      pods.setMatrixAt(cnt.pod, m4);
      podTops.setMatrixAt(cnt.pod, m4);
      const c = dry ? col.setRGB(0.42, 0.32, 0.2) : col.setRGB(0.42, 0.55, 0.28);
      pods.setColorAt(cnt.pod, c);
      podTops.setColorAt(cnt.pod++, dry ? col.setRGB(0.6, 0.45, 0.3) : col.setRGB(1, 1, 1));
    }
  }
  raised.count = cnt.raised;
  floating.count = cnt.float;
  flowers.forEach((f, k) => (f.count = cnt.f[k]));
  recepts.count = stamenIm.count = cnt.flower;
  buds.count = cnt.bud;
  pods.count = podTops.count = cnt.pod;
  stems.count = cnt.stem;
  const all = [raised, floating, ...flowers, recepts, stamenIm, buds, pods, podTops, stems];
  for (const m of all) {
    m.castShadow = true;
    m.receiveShadow = true;
    m.computeBoundingSphere();
  }
  scene.add(...all);
}

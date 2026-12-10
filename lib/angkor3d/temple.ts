import * as THREE from 'three';
import { box, cone, cyl, lerp, prism, type Rng } from './geometry';

/** Called once per building piece: the geometries are merged and animated as one stone block. */
export type AddPiece = (geoms: THREE.BufferGeometry[], startTime: number) => void;

/**
 * Builds Angkor Wat (x = east, temple faces west toward the camera) as a list of
 * pieces, each with the time (seconds) it drops into place.
 */
export function buildTemple(addPiece: AddPiece, rnd: Rng) {
  function gallerySeg(axis: 'x' | 'z', f: number, out: number, u0: number, u1: number, y0: number, h: number, w: number) {
    const len = u1 - u0, um = (u0 + u1) / 2, gs: THREE.BufferGeometry[] = [];
    const B = (u: number, v: number, y: number, su: number, sy: number, sv: number) =>
      axis === 'x' ? box(u, y, f + v * out, su, sy, sv) : box(f + v * out, y, u, sv, sy, su);
    gs.push(B(um, 0, y0, len + 0.02, 0.14, w));
    gs.push(B(um, -w * 0.3, y0 + 0.14, len, h, w * 0.35));
    const n = Math.max(2, Math.round(len / 0.5));
    for (let i = 0; i < n; i++) {
      const u = u0 + ((i + 0.5) * len) / n;
      const v = f + w * 0.36 * out;
      gs.push(axis === 'x' ? cyl(u, y0 + 0.14, v, 0.05, 0.06, h, 6, 0) : cyl(v, y0 + 0.14, u, 0.05, 0.06, h, 6, 0));
    }
    gs.push(B(um, 0, y0 + 0.14 + h, len, 0.1, w * 1.06));
    const ry = y0 + 0.24 + h;
    gs.push(axis === 'x' ? prism(um, ry, f, len, w * 1.2, h * 0.62, true) : prism(f, ry, um, len, w * 1.2, h * 0.62, false));
    gs.push(B(um, 0, ry + h * 0.6, len, 0.04, 0.06));
    return gs;
  }

  function enclosure(ax: number, az: number, y0: number, h: number, w: number, nseg: number, tA: number, tB: number) {
    const sides: ['x' | 'z', number, number, number][] = [
      ['x', -az, -1, ax], ['x', az, 1, ax], ['z', -ax, -1, az], ['z', ax, 1, az],
    ];
    for (const [axis, f, out, half] of sides) {
      for (let s = 0; s < nseg; s++) {
        const u0 = -half + (2 * half * s) / nseg, u1 = -half + (2 * half * (s + 1)) / nseg;
        const m = Math.abs((u0 + u1) / 2) / half;
        addPiece(gallerySeg(axis, f, out, u0, u1, y0, h, w), tA + (tB - tA) * m + rnd() * 0.15);
      }
    }
  }

  function stepped(x: number, z: number, y0: number, s: number, h: number, n: number) {
    const gs: THREE.BufferGeometry[] = [];
    for (let i = 0; i < n; i++) {
      const k = i / n, ww = s * (1 - k * 0.72);
      gs.push(box(x, y0 + h * k, z, ww, (h / n) * 0.8, ww));
      gs.push(box(x, y0 + h * k + (h / n) * 0.8, z, ww * 1.08, (h / n) * 0.2, ww * 1.08));
      for (const [dx, dz] of [[1, 1], [1, -1], [-1, 1], [-1, -1]])
        gs.push(cone(x + dx * ww * 0.54, y0 + h * (k + 1 / n), z + dz * ww * 0.54, s * 0.04, (h / n) * 0.6));
    }
    gs.push(cone(x, y0 + h, z, s * 0.16, h * 0.3, 4));
    return gs;
  }

  function gopura(x: number, z: number, y0: number, s: number) {
    return [
      box(x, y0, z, 1.7 * s, 0.75 * s, 1.7 * s),
      prism(x, y0 + 0.75 * s, z, 2.4 * s, 1.0 * s, 0.55 * s, true),
      prism(x, y0 + 0.75 * s, z, 2.4 * s, 1.0 * s, 0.55 * s, false),
      ...stepped(x, z, y0 + 0.75 * s, 0.95 * s, 1.3 * s, 4),
    ];
  }

  function stairs(ex: number, ez: number, dx: number, dz: number, y0: number, y1: number, width: number, n: number, depth: number) {
    const gs: THREE.BufferGeometry[] = [];
    for (let k = 0; k < n; k++) {
      const hk = ((k + 1) * (y1 - y0)) / n, off = (n - k - 0.5) * depth;
      const cx = ex + dx * off, cz = ez + dz * off;
      gs.push(dx ? box(cx, y0, cz, depth, hk, width) : box(cx, y0, cz, width, hk, depth));
    }
    for (const sgn of [1, -1]) {
      gs.push(
        dx
          ? box(ex + dx * n * depth * 0.5, y0, ez + sgn * width * 0.55, n * depth, (y1 - y0) * 0.55, 0.1)
          : box(ex + sgn * width * 0.55, y0, ez + dz * n * depth * 0.5, 0.1, (y1 - y0) * 0.55, n * depth),
      );
    }
    return gs;
  }

  // Lotus-bud tower, built tier by tier
  function tower(x: number, z: number, y0: number, H: number, r: number, t0: number, t1: number) {
    const hBase = H * 0.2, base: THREE.BufferGeometry[] = [];
    base.push(box(x, y0, z, 2 * r, hBase, 2 * r));
    for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const px = x + dx * r * 1.15, pz = z + dz * r * 1.15;
      base.push(dx ? box(px, y0, pz, r * 0.5, hBase * 0.75, r * 0.9) : box(px, y0, pz, r * 0.9, hBase * 0.75, r * 0.5));
      base.push(prism(px, y0 + hBase * 0.75, pz, r * 0.55, r * 0.95, hBase * 0.5, !!dx));
    }
    base.push(box(x, y0 + hBase, z, 2.2 * r, hBase * 0.12, 2.2 * r));
    addPiece(base, t0);

    const N = H > 3 ? 11 : 9, yb = y0 + hBase * 1.12, hb = H * 0.7, th = hb / N;
    const prof = (s: number) =>
      r * 0.98 * (1 + 0.2 * Math.sin(Math.PI * Math.min(1, s * 1.5))) * (1 - Math.pow(s, 1.85)) + r * 0.04;
    for (let i = 0; i < N; i++) {
      const r0 = prof(i / N), r1 = prof((i + 1) / N), y = yb + i * th, gs: THREE.BufferGeometry[] = [];
      gs.push(cyl(x, y, z, r1, r0, th * 0.8, 8));
      gs.push(cyl(x, y + th * 0.8, z, r1 * 1.12, r1 * 1.12, th * 0.2, 8));
      for (let k = 0; k < 8; k++) {
        const a = (k * Math.PI) / 4 + Math.PI / 8;
        gs.push(cone(x + Math.sin(a) * r1 * 1.1, y + th, z + Math.cos(a) * r1 * 1.1, th * 0.2, th * 0.65, 4));
      }
      for (let k = 0; k < 4; k++) {
        const a = (k * Math.PI) / 2; // small redents on each face
        gs.push(cone(x + Math.sin(a) * r0 * 0.98, y, z + Math.cos(a) * r0 * 0.98, r0 * 0.28, th * 0.95, 3, a));
      }
      addPiece(gs, lerp(t0 + 0.5, t1 - 0.6, i / N));
    }
    addPiece(
      [cone(x, yb + hb, z, r * 0.12, H - hBase * 1.12 - hb, 8, Math.PI / 8), cyl(x, yb + hb, z, r * 0.16, r * 0.2, th * 0.4, 8)],
      t1,
    );
  }

  // ---- foundation terrace ----
  for (let i = 0; i < 4; i++)
    for (let j = 0; j < 4; j++) {
      const x = -11 + (i + 0.5) * 5.5, z = -12 + (j + 0.5) * 6;
      addPiece([box(x, 0.2, z, 5.5, 0.3, 6), box(x, 0.5, z, 5.5, 0.05, 6)], 2 + ((i + j) / 6) * 2 + rnd() * 0.2);
    }
  addPiece(stairs(-11, 0, -1, 0, 0.2, 0.55, 3, 5, 0.3), 4.2);

  // ---- 3rd enclosure (outer gallery) ----
  const A1x = 9.6, A1z = 10.6;
  enclosure(A1x, A1z, 0.55, 0.55, 0.9, 8, 4.6, 7.8);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) addPiece(stepped(sx * A1x, sz * A1z, 0.55, 1.6, 1.5, 5), 8.0 + rnd() * 0.4);
  addPiece(gopura(-A1x, 0, 0.55, 1.35), 8.6);
  addPiece(gopura(-A1x, -4.5, 0.55, 0.8), 8.9);
  addPiece(gopura(-A1x, 4.5, 0.55, 0.8), 8.9);
  addPiece(gopura(A1x, 0, 0.55, 1), 9.0);
  addPiece(gopura(0, -A1z, 0.55, 1), 9.0);
  addPiece(gopura(0, A1z, 0.55, 1), 9.0);

  // ---- 2nd level platform + gallery ----
  addPiece([box(0, 0.55, 0, 11.6, 0.42, 12.8), box(0, 0.97, 0, 11.8, 0.05, 13.0)], 9.6);
  addPiece([box(0, 1.02, 0, 11.2, 0.33, 12.4)], 10.2);
  for (const [ex, ez, dx, dz] of [[-5.8, 0, -1, 0], [5.8, 0, 1, 0], [0, -6.4, 0, -1], [0, 6.4, 0, 1]])
    addPiece(stairs(ex, ez, dx, dz, 0.55, 1.35, 1.2, 8, 0.13), 10.6);
  const A2x = 5.3, A2z = 5.9;
  enclosure(A2x, A2z, 1.35, 0.5, 0.7, 5, 11.0, 13.0);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) addPiece(stepped(sx * A2x, sz * A2z, 1.35, 1.2, 1.3, 4), 13.2 + rnd() * 0.3);
  addPiece(gopura(-A2x, 0, 1.35, 0.9), 13.6);

  // ---- Bakan (central pyramid) ----
  addPiece([box(0, 1.35, 0, 7.2, 0.45, 7.2), box(0, 1.8, 0, 7.4, 0.06, 7.4)], 14.0);
  addPiece([box(0, 1.86, 0, 6.8, 0.45, 6.8), box(0, 2.31, 0, 7.0, 0.06, 7.0)], 14.5);
  addPiece([box(0, 2.37, 0, 6.4, 0.43, 6.4)], 15.0);
  for (const [dx, dz] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) {
    const gs: THREE.BufferGeometry[] = [];
    for (const o of [-2.2, 0, 2.2])
      gs.push(...stairs(dx * 3.2 + (dz ? o : 0), dz * 3.2 + (dx ? o : 0), dx, dz, 1.35, 2.8, 0.5, 14, 0.085));
    addPiece(gs, 15.5);
  }
  enclosure(3.0, 3.0, 2.8, 0.45, 0.55, 3, 16.0, 17.0);
  addPiece(gallerySeg('x', 0, 1, -3, 3, 2.8, 0.45, 0.5), 17.2);
  addPiece(gallerySeg('z', 0, 1, -3, 3, 2.8, 0.45, 0.5), 17.2);

  // ---- five towers ----
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) tower(sx * 3, sz * 3, 2.8, 2.35, 0.56, 17.6 + rnd() * 0.3, 21.6);
  tower(0, 0, 2.8, 3.7, 0.86, 18.2, 23.4);
}

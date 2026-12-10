import * as THREE from 'three';

export const clamp = (x: number, a = 0, b = 1) => Math.max(a, Math.min(b, x));
export const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
export const smooth = (x: number) => {
  x = clamp(x);
  return x * x * (3 - 2 * x);
};
export const easeOutCubic = (x: number) => 1 - Math.pow(1 - clamp(x), 3);

/** Deterministic random generator so the scene looks the same on every load. */
export function createRng(seed = 3) {
  let s = seed;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}
export type Rng = ReturnType<typeof createRng>;

// All helpers take the BOTTOM y (y0) and return geometry already placed in world space.
export const box = (cx: number, y0: number, cz: number, sx: number, sy: number, sz: number) => {
  const g = new THREE.BoxGeometry(sx, sy, sz);
  g.translate(cx, y0 + sy / 2, cz);
  return g;
};

export const cyl = (
  cx: number, y0: number, cz: number, rt: number, rb: number, h: number, seg = 8, rot = Math.PI / 8,
) => {
  const g = new THREE.CylinderGeometry(rt, rb, h, seg);
  g.rotateY(rot);
  g.translate(cx, y0 + h / 2, cz);
  return g;
};

export const cone = (cx: number, y0: number, cz: number, r: number, h: number, seg = 4, rot = Math.PI / 4) => {
  const g = new THREE.ConeGeometry(r, h, seg);
  g.rotateY(rot);
  g.translate(cx, y0 + h / 2, cz);
  return g;
};

/** Triangular roof prism (ridge on top), running along X or Z. */
export function prism(
  cx: number, y0: number, cz: number, len: number, width: number, height: number, alongX: boolean,
) {
  const g = new THREE.CylinderGeometry(1, 1, len, 3, 1);
  g.rotateX(-Math.PI / 2);
  g.scale(width / 1.732, height / 1.5, 1);
  g.translate(0, height / 3, 0);
  if (alongX) g.rotateY(Math.PI / 2);
  g.translate(cx, y0, cz);
  return g;
}

import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { Rng } from './geometry';

/*
 * Villages of the common people outside the moat: Khmer houses on stilts (ផ្ទះឈើ) with steep
 * thatched gable roofs, woven palm-leaf walls, a ladder up to the door, plus rice granaries and
 * straw stacks. All houses are merged into a handful of meshes (one per material).
 * Units: world (1 = 10 m).
 */

export type HouseSpot = { x: number; z: number; yaw: number; s: number; kind: 'house' | 'granary' | 'stack' };

/** Village sites: clusters along the outer bank of the moat. */
export function villageSpots(rnd: Rng, compound: { x0: number; x1: number; z: number }, moat: number): HouseSpot[] {
  const spots: HouseSpot[] = [];
  const ox0 = compound.x0 - moat, ox1 = compound.x1 + moat, oz = compound.z + moat;
  const centres: [number, number, number][] = [
    // [x, z, houses]  — west (both sides of the causeway approach), north, south, east
    [ox0 - 9, 14, 9], [ox0 - 10, -16, 8], [ox0 - 22, 34, 6], [ox0 - 20, -40, 6],
    [-25, oz + 9, 8], [22, oz + 10, 7], [-30, -oz - 9, 7], [18, -oz - 10, 8],
    [ox1 + 9, 18, 7], [ox1 + 10, -22, 7], [ox1 + 22, 40, 5],
  ];
  for (const [cx, cz, n] of centres) {
    let placed = 0, tries = 0;
    while (placed < Math.round(n * 1.6) && tries++ < 400) {
      const a = rnd() * Math.PI * 2, r = 1.5 + Math.sqrt(rnd()) * 9;
      const x = cx + Math.cos(a) * r, z = cz + Math.sin(a) * r;
      if (x > ox0 - 2.5 && x < ox1 + 2.5 && Math.abs(z) < oz + 2.5) continue; // keep off the moat bank
      if (x < ox0 && Math.abs(z) < 4) continue; // keep the causeway approach clear
      if (spots.some((p) => Math.hypot(p.x - x, p.z - z) < 2.2)) continue;
      // houses face the moat / temple, roughly
      spots.push({ x, z, yaw: Math.atan2(-z, -x) + (rnd() - 0.5) * 0.6, s: 1.5 + rnd() * 0.5, kind: 'house' });
      placed++;
      // a granary and a straw stack beside most houses
      if (rnd() < 0.6) spots.push({ x: x + (rnd() < 0.5 ? -1 : 1) * (1.0 + rnd() * 0.5), z: z + (rnd() - 0.5) * 1.6, yaw: rnd() * 6.28, s: 1.3 + rnd() * 0.4, kind: rnd() < 0.5 ? 'granary' : 'stack' });
    }
  }
  return spots;
}

export function addVillages(scene: THREE.Scene, spots: HouseSpot[], groundY: number) {
  const wood: THREE.BufferGeometry[] = [], wall: THREE.BufferGeometry[] = [], thatch: THREE.BufferGeometry[] = [];
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0);
  const put = (list: THREE.BufferGeometry[], g: THREE.BufferGeometry, sp: HouseSpot) => {
    q.setFromAxisAngle(up, sp.yaw);
    m4.compose(new THREE.Vector3(sp.x, groundY, sp.z), q, new THREE.Vector3(sp.s, sp.s, sp.s));
    g.applyMatrix4(m4);
    list.push(g.index ? g.toNonIndexed() : g);
  };
  const box = (sx: number, sy: number, sz: number, x: number, y: number, z: number) => new THREE.BoxGeometry(sx, sy, sz).translate(x, y, z);
  const post = (x: number, z: number, h: number, r = 0.012) => new THREE.CylinderGeometry(r, r * 1.1, h, 5).translate(x, h / 2, z);
  // gable roof: a triangular prism (ridge along x), with eaves overhang
  const gable = (L: number, W: number, H: number, y0: number) => {
    const sh = new THREE.Shape();
    sh.moveTo(-W / 2, 0); sh.lineTo(W / 2, 0); sh.lineTo(0, H); sh.closePath();
    const g = new THREE.ExtrudeGeometry(sh, { depth: L, bevelEnabled: false });
    g.translate(0, y0, -L / 2);
    g.rotateY(Math.PI / 2);
    return g;
  };

  for (const sp of spots) {
    if (sp.kind === 'house') {
      const L = 0.7, W = 0.46, floor = 0.22, wallH = 0.17;
      // stilts (3 × 3) and floor beams
      for (const x of [-L / 2 + 0.03, 0, L / 2 - 0.03]) for (const z of [-W / 2 + 0.03, 0, W / 2 - 0.03]) put(wood, post(x, z, floor + wallH), sp);
      put(wood, box(L + 0.04, 0.025, W + 0.04, 0, floor, 0), sp);
      // woven palm-leaf walls
      put(wall, box(L - 0.04, wallH, W - 0.04, 0, floor + 0.0125 + wallH / 2, 0), sp);
      // thatched roof with deep eaves and a little upturn at the gable ends
      put(thatch, gable(L + 0.2, W + 0.24, 0.3, floor + wallH), sp);
      // ladder up to the door on the long side
      for (const s of [-1, 1]) {
        const rail = new THREE.CylinderGeometry(0.008, 0.008, 0.3, 4).rotateX(0.5).translate(s * 0.05, floor / 2, W / 2 + 0.08);
        put(wood, rail, sp);
      }
      for (let k = 0; k < 4; k++) put(wood, box(0.1, 0.01, 0.012, 0, 0.04 + k * 0.055, W / 2 + 0.13 - k * 0.025), sp);
      // dark doorway
      put(wood, box(0.1, 0.13, 0.012, 0.08, floor + 0.08, W / 2 - 0.015), sp);
    } else if (sp.kind === 'granary') {
      for (const x of [-0.1, 0.1]) for (const z of [-0.08, 0.08]) put(wood, post(x, z, 0.12, 0.01), sp);
      put(wall, box(0.24, 0.12, 0.2, 0, 0.18, 0), sp);
      put(thatch, gable(0.32, 0.3, 0.16, 0.24), sp);
    } else {
      // rice-straw stack round a pole
      const g = new THREE.LatheGeometry([[0, 0], [0.12, 0.0], [0.15, 0.08], [0.13, 0.18], [0.06, 0.28], [0, 0.32]].map(([r, y]) => new THREE.Vector2(r, y)), 10);
      put(thatch, g, sp);
      put(wood, post(0, 0, 0.4, 0.008), sp);
    }
  }
  const mk = (list: THREE.BufferGeometry[], color: number, rough = 0.95) => {
    const g = mergeGeometries(list);
    g.computeVertexNormals();
    const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color, roughness: rough, side: THREE.DoubleSide }));
    m.castShadow = m.receiveShadow = true;
    scene.add(m);
  };
  mk(wood, 0x4a3420);
  mk(wall, 0xa08a60);
  mk(thatch, 0x8a7448);
}

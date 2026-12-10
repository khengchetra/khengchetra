import * as THREE from 'three';
import { Water } from 'three/addons/objects/Water.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { box, cone, type Rng } from './geometry';
import { createTrees, type TreeSpec } from './trees';
import { addVillages, villageSpots } from './village';
import { createLateriteMaterial, createGrassMaterial } from './stone';
import { addPalms, type PalmSpec } from './palms';

export const CAM_END = new THREE.Vector3(-29.8, 1.5, 8.7);
export const TGT_END = new THREE.Vector3(0, 3.2, 0);

/*
 * Real Angkor Wat layout (1 unit ≈ 10 m): a rectangular moat ~190 m wide around a
 * 1025 × 800 m walled compound; the temple sits inside, a causeway runs in from the west
 * between two rectangular reflecting pools.
 */
const COMPOUND = { x0: -50, x1: 52, z: 40 };
const MOAT = 19;
const POOLS = { x0: -33, x1: -15.5, zIn: 1.9, zOut: 16 };
export const LAYOUT = { COMPOUND, MOAT, POOLS };

const rect = (x0: number, z0: number, x1: number, z1: number) => {
  const p = new THREE.Path();
  // shape y = -world z (after rotateX(-90°)), winding doesn't matter for holes in three
  p.moveTo(x0, -z0); p.lineTo(x1, -z0); p.lineTo(x1, -z1); p.lineTo(x0, -z1); p.closePath();
  return p;
};
/** A flat land slab (top at y = top) with rectangular holes for water; laterite-lined sides. */
function landSlab(outer: [number, number, number, number], holes: [number, number, number, number][], top: number) {
  const sh = new THREE.Shape(rect(...outer).getPoints());
  for (const h of holes) sh.holes.push(rect(...h));
  const g = new THREE.ExtrudeGeometry(sh, { depth: 1.2, bevelEnabled: false });
  g.rotateX(-Math.PI / 2);
  g.translate(0, top - 1.2, 0);
  return g;
}

/** Grounds, moat, walls, causeway, reflecting pools and jungle. */
export function addLandscape(scene: THREE.Scene, stoneMat: THREE.Material, rnd: Rng) {
  const grassMat = createGrassMaterial();
  const laterite = createLateriteMaterial();
  const { x0: cx0, x1: cx1, z: cz } = COMPOUND;
  // compound island with the two reflecting pools cut out
  const island = new THREE.Mesh(
    landSlab([cx0, -cz, cx1, cz], [
      [POOLS.x0, POOLS.zIn, POOLS.x1, POOLS.zOut],
      [POOLS.x0, -POOLS.zOut, POOLS.x1, -POOLS.zIn],
    ], 0.2),
    [grassMat, laterite],
  );
  // outer land beyond the moat (large, fades into fog)
  const outerLand = new THREE.Mesh(
    landSlab([-1400, -1400, 1400, 1400], [[cx0 - MOAT, -cz - MOAT, cx1 + MOAT, cz + MOAT]], 0.3),
    [createGrassMaterial([0.85, 0.9, 0.8]), laterite],
  );
  island.receiveShadow = outerLand.receiveShadow = true;
  scene.add(island, outerLand);

  // laterite enclosure wall around the compound, open at the west and east gates
  {
    const h = 0.9, t = 0.45, i = 0.8, gs: THREE.BufferGeometry[] = [];
    const wx0 = cx0 + i, wx1 = cx1 - i, wz = cz - i, gate = 3;
    for (const sz of [-1, 1]) gs.push(box((wx0 + wx1) / 2, 0.2, sz * wz, wx1 - wx0 + t, h, t));
    for (const wx of [wx0, wx1])
      for (const sz of [-1, 1]) gs.push(box(wx, 0.2, sz * (gate + wz) / 2, t, h, wz - gate));
    const wall = new THREE.Mesh(mergeGeometries(gs), laterite);
    wall.castShadow = wall.receiveShadow = true;
    scene.add(wall);
    // west entrance gopura: central passage the causeway runs through (with pillared porches on
    // both sides), a smaller doorway either side, cornice and three tiered towers above
    const P = 1.15, H = 1.35, y0 = 0.35, D = 2.2; // passage half-width, opening height, floor, depth
    const gg: THREE.BufferGeometry[] = [box(wx0, 0.2, 0, D + 0.8, 0.15, 8.4)];
    for (const s of [1, -1]) {
      // solid wall blocks: passage edge → side door, side door → gallery end
      gg.push(box(wx0, y0, s * (P + 2.15) / 2, D, 1.6, 2.15 - P));
      gg.push(box(wx0, y0, s * (2.85 + 3.95) / 2, D, 1.6, 3.95 - 2.85));
      // side doorway (0.7 wide, 1.0 high) with a lintel over it
      gg.push(box(wx0, y0 + 1.0, s * 2.5, D, 0.6, 0.7));
      gg.push(box(wx0 - D / 2 - 0.05, y0 + 1.0, s * 2.5, 0.12, 0.1, 0.95), box(wx0 + D / 2 + 0.05, y0 + 1.0, s * 2.5, 0.12, 0.1, 0.95));
      for (const fx of [-1, 1]) {
        // porch pillars flanking the central passage on both faces
        gg.push(box(wx0 + fx * (D / 2 + 0.45), y0, s * (P - 0.05), 0.2, H, 0.2));
        gg.push(box(wx0 + fx * (D / 2 + 0.45), y0, s * (P - 0.05), 0.28, 0.08, 0.28));
      }
    }
    // stepped (corbelled) lintel over the passage, porch roofs and pediments
    gg.push(box(wx0, y0 + H, 0, D, 0.25, 2 * P), box(wx0, y0 + H + 0.25, 0, D, 0.3, 2 * P));
    for (const fx of [-1, 1]) {
      gg.push(box(wx0 + fx * (D / 2 + 0.45), y0 + H, 0, 0.75, 0.16, 2 * P + 0.4));
      gg.push(cone(wx0 + fx * (D / 2 + 0.55), y0 + H + 0.16, 0, 0.75, 0.55, 3));
    }
    gg.push(box(wx0, y0 + 1.6, 0, D + 0.3, 0.18, 8.2)); // cornice
    // three towers
    for (const [z, k] of [[0, 1], [-2.6, 0.72], [2.6, 0.72]] as const) {
      let y = y0 + 1.78, w = 1.7 * k;
      for (let i = 0; i < 4; i++) {
        const h = 0.36 * k;
        gg.push(box(wx0, y, z, w, h, w), box(wx0, y + h, z, w * 1.08, 0.06, w * 1.08));
        y += h + 0.06;
        w *= 0.8;
      }
      gg.push(cone(wx0, y, z, w * 0.75, 0.9 * k, 8));
    }
    const gop = new THREE.Mesh(mergeGeometries(gg.map((g) => (g.index ? g.toNonIndexed() : g))), stoneMat);
    gop.castShadow = gop.receiveShadow = true;
    scene.add(gop);
  }

  // causeway with naga balustrade
  {
    // runs from the outer moat all the way to the temple terrace (x = -15)
    const x0 = COMPOUND.x0 - MOAT - 1.5, x1 = -14.5, len = x1 - x0, mid = (x0 + x1) / 2;
    const gs: THREE.BufferGeometry[] = [box(mid, -0.2, 0, len, 0.55, 2.6)];
    for (const s of [-1, 1]) {
      const g = new THREE.CylinderGeometry(0.09, 0.09, len - 1.2, 8);
      g.rotateZ(Math.PI / 2);
      g.translate(mid, 0.62, s * 1.25);
      gs.push(g);
      const n = 48;
      for (let i = 0; i <= n; i++) gs.push(box(x1 - 0.6 - (i * (len - 1.2)) / n, 0.35, s * 1.25, 0.12, 0.26, 0.12));
      // naga heads rearing at both ends of the balustrade
      gs.push(cone(x1 - 0.6, 0.35, s * 1.25, 0.25, 0.7, 5), cone(x0 + 0.6, 0.35, s * 1.25, 0.25, 0.7, 5));
    }
    const m = new THREE.Mesh(mergeGeometries(gs), stoneMat);
    m.castShadow = m.receiveShadow = true;
    scene.add(m);
  }

  // photoreal tree billboards: jungle beyond the moat + trees inside the compound
  const specs: TreeSpec[] = [];
  const cellOf = () => { const r = rnd(); return r < 0.4 ? 0 : r < 0.62 ? 1 : r < 0.82 ? 2 : 3; };
  const ox = [cx0 - MOAT - 2, cx1 + MOAT + 2], oz = cz + MOAT + 2;
  // villages outside the moat (trees and palms are kept off the house plots)
  const village = villageSpots(rnd, COMPOUND, MOAT);
  addVillages(scene, village, 0.3);
  const onPlot = (x: number, z: number, r: number) => village.some((v) => Math.abs(v.x - x) < r && Math.abs(v.z - z) < r);
  for (let n = 0; n < 2000; ) {
    const x = (rnd() * 2 - 1) * 210, z = (rnd() * 2 - 1) * 190;
    if (x > ox[0] && x < ox[1] && Math.abs(z) < oz) continue;
    if (onPlot(x, z, 2.2)) continue;
    specs.push({ x, z, y: 0.3, size: 5 + rnd() * 4.5, cell: cellOf(), flip: rnd() < 0.5 });
    n++;
  }
  for (let n = 0; n < 230; ) {
    const x = cx0 + 2 + rnd() * (cx1 - cx0 - 4), z = (rnd() * 2 - 1) * (cz - 2);
    if (Math.abs(x - 0.5) < 28 && Math.abs(z) < 34) continue; // temple terrace + the builders' work yard
    if (x < -12 && Math.abs(z) < 3.5) continue; // causeway
    if (x > POOLS.x0 - 2.5 && x < POOLS.x1 + 1 && Math.abs(z) < POOLS.zOut + 1.5) continue; // pools
    if (x > -12 && x < -8 && Math.abs(z) < 16) continue; // keep the view from the pools to the temple open
    specs.push({ x, z, size: 3.4 + rnd() * 2.6, cell: cellOf(), flip: rnd() < 0.5 });
    n++;
  }
  // sugar palms (ដើមត្នោត)
  let updPalms: (day: number) => void;
  {
    const palms: PalmSpec[] = [];
    const H = () => 2.6 + rnd() * 1.8;
    const blocked = (x: number, z: number) =>
      (Math.abs(x - 0.5) < 14.5 && Math.abs(z) < 14) || // temple terrace
      (x < -12 && Math.abs(z) < 3) || // causeway
      (x > POOLS.x0 - 0.8 && x < POOLS.x1 + 0.5 && Math.abs(z) > POOLS.zIn - 0.5 && Math.abs(z) < POOLS.zOut + 0.6); // pool water
    // banks of the reflecting pools (the classic sunrise silhouettes), both sides
    for (let i = 0; i < 24; i++) {
      const sz = i % 2 ? 1 : -1;
      palms.push({ x: POOLS.x0 - 1 + rnd() * (POOLS.x1 - POOLS.x0 + 6), z: sz * (POOLS.zOut + 1.2 + rnd() * 4), h: H() });
    }
    // bearing (deg) from the final sunrise viewpoint; frame spans ≈ -46° (left) … +14° (right), temple ≈ -16°
    const bearing = (x: number, z: number) => THREE.MathUtils.radToDeg(Math.atan2(z - CAM_END.z, x - CAM_END.x));
    // palm clusters framing the temple on both sides, as in the classic sunrise photos
    for (const [lo, hi, z0, z1, n] of [[-46, -31, -30, -14.5, 9], [2, 13, 14.5, 26, 7]] as const)
      for (let k = 0; k < n; ) {
        const x = rnd() * 32, z = z0 + rnd() * (z1 - z0), b = bearing(x, z);
        if (b < lo || b > hi) continue;
        palms.push({ x, z, h: H() + 0.5 });
        k++;
      }
    // pairs lining the causeway between gate and pools
    for (let x = cx0 + 3; x < POOLS.x0 - 1.5; x += 3.2 + rnd() * 1.5)
      for (const sz of [-1, 1]) palms.push({ x: x + rnd() * 0.6, z: sz * (3.8 + rnd() * 1.2), h: H() });
    // scattered through the compound (never between the viewpoint and the temple)
    for (let n = 0; n < 40; ) {
      const x = cx0 + 2 + rnd() * (cx1 - cx0 - 4), z = (rnd() * 2 - 1) * (cz - 2), b = bearing(x, z);
      if (blocked(x, z) || (x > CAM_END.x && b > -42 && b < 10)) continue;
      palms.push({ x, z, h: H() });
      n++;
    }
    // rice-field palms beyond the moat
    const ox0 = cx0 - MOAT - 1.5, ox1 = cx1 + MOAT + 1.5, oz = cz + MOAT + 1.5;
    for (let n = 0; n < 220; ) {
      const x = (rnd() * 2 - 1) * 160, z = (rnd() * 2 - 1) * 140;
      if (x > ox0 && x < ox1 && Math.abs(z) < oz) continue;
      if (onPlot(x, z, 1.4)) continue;
      palms.push({ x, z, h: H() + rnd() * 0.8, y: 0.3 });
      n++;
    }
    updPalms = addPalms(scene, rnd, palms);
  }

  // sort far → near so alpha-tested edges blend nicely through the fog
  specs.sort((p, q) => Math.hypot(q.x - CAM_END.x, q.z - CAM_END.z) - Math.hypot(p.x - CAM_END.x, p.z - CAM_END.z));
  const trees = createTrees(scene, specs);
  return (day: number) => {
    trees.update(day);
    updPalms(day);
  };
}

/** Tileable normal map for the water, generated on a canvas (no external texture needed). */
function waterNormals(rnd: Rng) {
  const S = 256, c = document.createElement('canvas');
  c.width = c.height = S;
  const ctx = c.getContext('2d')!;
  const img = ctx.createImageData(S, S);
  const waves = Array.from({ length: 14 }, () => {
    const a = Math.round((rnd() * 2 - 1) * 9) || 1, b = Math.round((rnd() * 2 - 1) * 9);
    return [a, b, 1 / Math.hypot(a, b), rnd() * 6.28] as const;
  });
  const H = (i: number, j: number) =>
    waves.reduce((h, [a, b, amp, ph]) => h + amp * Math.sin((2 * Math.PI * (a * i + b * j)) / S + ph), 0);
  for (let j = 0; j < S; j++)
    for (let i = 0; i < S; i++) {
      const dx = (H(i + 1, j) - H(i - 1, j)) * 6, dy = (H(i, j + 1) - H(i, j - 1)) * 6;
      const l = Math.hypot(dx, dy, 1), o = (j * S + i) * 4;
      img.data[o] = ((-dx / l) * 0.5 + 0.5) * 255;
      img.data[o + 1] = ((-dy / l) * 0.5 + 0.5) * 255;
      img.data[o + 2] = ((1 / l) * 0.5 + 0.5) * 255;
      img.data[o + 3] = 255;
    }
  ctx.putImageData(img, 0, 0);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}

export function addWater(scene: THREE.Scene, rnd: Rng) {
  const water = new Water(new THREE.PlaneGeometry(3000, 3000), {
    textureWidth: 1024,
    textureHeight: 1024,
    waterNormals: waterNormals(rnd),
    sunDirection: new THREE.Vector3(),
    sunColor: 0xffffff,
    waterColor: 0x06181c,
    distortionScale: 0.18,
    fog: true,
  });
  water.rotation.x = -Math.PI / 2;
  water.material.uniforms.size.value = 7;
  scene.add(water);
  return water;
}

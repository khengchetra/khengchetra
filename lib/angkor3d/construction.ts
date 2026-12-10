import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { CS, animateQuad, elephant, type Quad } from './animals';
import { CLOTH, animateWalk, bakePerson, createPerson, poseRide, poseSit, type Person } from './people';

/**
 * The building site: elephants and rope teams dragging sandstone blocks on wooden sledges,
 * basket carriers, stone carvers, masons on every level and bamboo scaffolding round the towers.
 * Everything is only shown while the temple is going up.
 */
const WORK_END = 25.5;
const GROUND = 0.2;

const smooth = (x: number) => (x <= 0 ? 0 : x >= 1 ? 1 : x * x * (3 - 2 * x));
const wood = new THREE.MeshStandardMaterial({ color: 0x5e4128, roughness: 0.9 });
const rope = new THREE.MeshStandardMaterial({ color: 0x8a7350, roughness: 1 });
const bamboo = new THREE.MeshStandardMaterial({ color: 0xb59c68, roughness: 0.75 });
const basketMat = new THREE.MeshStandardMaterial({ color: 0x9a7a48, roughness: 0.95, side: THREE.DoubleSide });
const earth = new THREE.MeshStandardMaterial({ color: 0x6e5a42, roughness: 1 });
const iron = new THREE.MeshStandardMaterial({ color: 0x3a3632, roughness: 0.5, metalness: 0.6 });

const M = (g: THREE.BufferGeometry, m: THREE.Material, x = 0, y = 0, z = 0) => {
  const o = new THREE.Mesh(g, m);
  o.position.set(x, y, z);
  return o;
};

/** A rope between two points (thin cylinder, local coords). */
function ropeMesh(a: THREE.Vector3, b: THREE.Vector3, r = 0.025) {
  const d = b.clone().sub(a);
  const g = new THREE.CylinderGeometry(r, r, d.length(), 5, 1, true);
  const m = new THREE.Mesh(g, rope);
  m.position.copy(a).addScaledVector(d, 0.5);
  m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize());
  return m;
}

/** Wooden sledge (runners + cross bars) with a sandstone block; units = metres, front at +x. */
function sledge(stoneMat: THREE.Material, L: number, W: number, H: number) {
  const g = new THREE.Group();
  for (const s of [1, -1]) {
    const run = new THREE.BoxGeometry(L + 0.5, 0.14, 0.14);
    g.add(M(run, wood, 0, 0.07, s * (W / 2 - 0.08)));
    const tip = new THREE.BoxGeometry(0.35, 0.12, 0.14);
    tip.rotateZ(0.5);
    g.add(M(tip, wood, (L + 0.5) / 2 + 0.1, 0.15, s * (W / 2 - 0.08)));
  }
  for (let i = 0; i < 4; i++) g.add(M(new THREE.BoxGeometry(0.12, 0.08, W), wood, -L / 2 + (i + 0.5) * (L / 4), 0.18, 0));
  const block = M(new THREE.BoxGeometry(L, H, W * 0.9), stoneMat, 0, 0.22 + H / 2, 0);
  block.castShadow = true;
  g.add(block);
  return { g, block };
}

/** Straight-line ping-pong with an in-place turn at each end. */
function pingPong(t: number, a: THREE.Vector2, b: THREE.Vector2, speed: number, turn: number, offset: number) {
  const len = a.distanceTo(b), run = len / speed, cyc = 2 * (run + turn);
  const tau = (((t + offset * cyc) % cyc) + cyc) % cyc;
  const yawAB = Math.atan2(-(b.y - a.y), b.x - a.x);
  let u: number, yaw: number, moving = 1, inbound = true;
  if (tau < run) u = tau / run, yaw = yawAB;
  else if (tau < run + turn) u = 1, yaw = yawAB + smooth((tau - run) / turn) * Math.PI, moving = 0.4, inbound = false;
  else if (tau < 2 * run + turn) u = 1 - (tau - run - turn) / run, yaw = yawAB + Math.PI, inbound = false;
  else u = 0, yaw = yawAB + Math.PI + smooth((tau - 2 * run - turn) / turn) * Math.PI, moving = 0.4;
  return { x: a.x + (b.x - a.x) * u, z: a.y + (b.y - a.y) * u, yaw, moving, inbound };
}

const V2 = (x: number, z: number) => new THREE.Vector2(x, z);

export function createConstruction(scene: THREE.Scene, stoneMat: THREE.Material) {
  const site = new THREE.Group();
  scene.add(site);
  const updaters: ((t: number, dt: number) => void)[] = [];
  let seed = 100;
  const person = (o: Parameters<typeof createPerson>[0] = {}) => createPerson({ seed: seed++, ...o });

  // ------------------------------------------------ elephants hauling blocks
  const elePaths: [THREE.Vector2, THREE.Vector2, number][] = [
    [V2(-30, 30), V2(-11.5, 14.5), 0.05],
    [V2(28, 31), V2(11.5, 14.5), 0.12],
    [V2(32, -26), V2(12.5, -13.5), 0.2],
    [V2(-6, 36), V2(-2.5, 14), 0.0],
    // in the sunrise view: up the grass strip between the north pool and the temple
    [V2(-13.3, 30), V2(-13.3, 4), 0.107],
  ];
  for (const [a, b, off] of elePaths) {
    const rig = new THREE.Group();
    rig.scale.setScalar(CS);
    const ele: Quad = elephant();
    rig.add(ele.root);
    // breast-band + girth harness
    for (const [x, ry, rz] of [[0.9, 1.0, 0.82], [-0.2, 1.05, 0.95]] as const) {
      const band = new THREE.TorusGeometry(0.9, 0.05, 6, 28);
      band.rotateY(Math.PI / 2);
      band.scale(1, ry, rz);
      ele.body.add(M(band, rope, x, 1.8, 0));
    }
    const mahout = person({ hat: 'krama' });
    poseRide(mahout);
    mahout.root.position.set(0.95, 2.55, 0);
    ele.body.add(mahout.root);
    bakePerson(mahout);
    ele.root.traverse((o) => (o.castShadow = true));
    // sledge behind, two traces from the harness
    const sl = sledge(stoneMat, 1.7, 1.1, 0.95);
    sl.g.position.x = -3.9;
    rig.add(sl.g);
    for (const s of [1, -1]) {
      rig.add(ropeMesh(new THREE.Vector3(-0.2, 1.55, s * 0.9), new THREE.Vector3(-3.9 + 1.05, 0.2, s * 0.45), 0.035));
    }
    site.add(rig);
    // a heap of delivered blocks at the drop-off
    const heap = new THREE.Group();
    for (let i = 0; i < 5; i++) {
      const m = M(new THREE.BoxGeometry(1.6, 0.9, 0.95), stoneMat, (i % 3) * 1.7 - 1.7, i < 3 ? 0.45 : 1.35, Math.floor(i / 3) * 0.2);
      m.rotation.y = (i * 0.37) % 0.3;
      m.castShadow = true;
      heap.add(m);
    }
    const d = b.clone().sub(a).normalize();
    // drop the heap on whichever side of the track is nearer the temple
    const h1 = V2(b.x + d.y * 1.6, b.y - d.x * 1.6), h2 = V2(b.x - d.y * 1.6, b.y + d.x * 1.6);
    const hp = h1.length() < h2.length() ? h1 : h2;
    heap.position.set(hp.x, GROUND, hp.y);
    heap.rotation.y = Math.atan2(-d.y, d.x);
    heap.scale.setScalar(CS);
    site.add(heap);
    updaters.push((t) => {
      const p = pingPong(t, a, b, 0.3, 7, off);
      rig.position.set(p.x, GROUND, p.z);
      rig.rotation.y = p.yaw;
      sl.block.visible = p.inbound;
      animateQuad(ele, (t * 0.3) / (ele.stride * CS), p.moving, t, 0);
    });
  }

  // ------------------------------------------------ human rope teams dragging blocks
  const teamPaths: [THREE.Vector2, THREE.Vector2, number][] = [
    [V2(-4, 32), V2(-0.5, 13.6), 0.15],
    [V2(4, -32), V2(1, -13.6), 0.3],
    [V2(40, 3), V2(12.2, 1.5), 0.05],
    [V2(22, 26), V2(7, 13.6), 0.4],
    [V2(-14.7, 26), V2(-14.7, 6), 0.078],
  ];
  for (const [a, b, off] of teamPaths) {
    const rig = new THREE.Group();
    rig.scale.setScalar(CS);
    const crew: Person[] = [];
    const ROWS = 4;
    for (let r = 0; r < ROWS; r++)
      for (const s of [1, -1]) {
        const p = person({ cloth: CLOTH[(seed * 5) % CLOTH.length], hat: seed % 4 === 0 ? 'krama' : 'none' });
        p.root.position.set(-r * 0.95, 0, s * 0.42);
        bakePerson(p);
        rig.add(p.root);
        crew.push(p);
      }
    const tail = -(ROWS - 1) * 0.95;
    const sl = sledge(stoneMat, 1.5, 1.0, 0.85);
    sl.g.position.x = tail - 2.4;
    rig.add(sl.g);
    for (const s of [1, -1]) rig.add(ropeMesh(new THREE.Vector3(0.35, 1.25, s * 0.32), new THREE.Vector3(tail - 2.4 + 0.95, 0.2, s * 0.3)));
    // foreman beating time with a stick, walking alongside
    const fore = person({ hat: 'hat', cloth: 0xd8ccb0 });
    fore.root.position.set(-1, 0, 1.4);
    fore.hand[0].add(M(new THREE.CylinderGeometry(0.015, 0.015, 1.1, 5), wood, 0, -0.3, 0));
    bakePerson(fore);
    rig.add(fore.root);
    site.add(rig);
    updaters.push((t) => {
      const p = pingPong(t, a, b, 0.22, 5, off);
      rig.position.set(p.x, GROUND, p.z);
      rig.rotation.y = p.yaw;
      sl.block.visible = p.inbound;
      const pull = p.inbound ? 1 : 0;
      const ph = (t * 0.22) / (1.1 * CS) * Math.PI;
      crew.forEach((c, i) => {
        animateWalk(c, ph + i * 0.7, p.moving);
        c.spine.rotation.z = -0.38 * pull - 0.05;
        // hands on the rope at the chest
        for (const k of [0, 1]) {
          c.arm[k].rotation.set((k ? 1 : -1) * 0.25 * pull, 0, 0.35 + 0.5 * pull + Math.sin(ph + i) * 0.1);
          c.fore[k].rotation.z = 0.3 + 1.2 * pull;
        }
      });
      animateWalk(fore, ph * 0.9, p.moving);
      fore.arm[0].rotation.z = 1.8 + Math.sin(t * 3) * 0.6;
    });
  }

  // ------------------------------------------------ basket carriers (earth for the fill)
  const basket = () => {
    const g = new THREE.Group();
    const b = new THREE.LatheGeometry([[0.0, 0], [0.18, 0.02], [0.24, 0.12], [0.26, 0.28]].map(([r, y]) => new THREE.Vector2(r, y)), 12);
    g.add(M(b, basketMat));
    const fill = new THREE.SphereGeometry(0.24, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2);
    fill.scale(1, 0.4, 1);
    g.add(M(fill, earth, 0, 0.26, 0));
    for (const s of [1, -1]) g.add(ropeMesh(new THREE.Vector3(s * 0.22, 0.27, 0), new THREE.Vector3(0, 0.85, 0), 0.008));
    return g;
  };
  const carrierPaths: [THREE.Vector2, THREE.Vector2][] = [];
  for (let i = 0; i < 14; i++) {
    const side = i % 4;
    const u = ((i * 0.618) % 1) * 2 - 1;
    // quarry/earth piles outside the terrace -> terrace edge
    const pts: [THREE.Vector2, THREE.Vector2][] = [
      [V2(u * 9, 24 + (i % 3) * 2), V2(u * 8, 12.6)],
      [V2(u * 9, -24 - (i % 3) * 2), V2(u * 8, -12.6)],
      [V2(24 + (i % 3) * 2, u * 9), V2(11.6, u * 8)],
      [V2(-14, 18 + u * 4), V2(-11.6, 12.6)],
    ];
    carrierPaths.push(pts[side]);
  }
  carrierPaths.forEach(([a, b], i) => {
    const c = person({ hat: i % 3 ? 'none' : 'hat' });
    const pole = new THREE.CylinderGeometry(0.02, 0.025, 1.7, 6);
    pole.rotateZ(Math.PI / 2);
    c.spine.add(M(pole, bamboo, 0, 0.53, 0.14));
    for (const s of [1, -1]) {
      const bk = basket();
      bk.position.set(s * 0.78, 0.53 - 0.85, 0.14);
      c.spine.add(bk);
    }
    c.arm[0].rotation.z = 2.5;
    c.fore[0].rotation.z = 0.5;
    bakePerson(c);
    c.root.scale.setScalar(CS);
    site.add(c.root);
    const speed = 0.3 + (i % 5) * 0.03, off = (i * 0.137) % 1;
    updaters.push((t) => {
      const p = pingPong(t, a, b, speed, 2, off);
      c.root.position.set(p.x, GROUND, p.z);
      c.root.rotation.y = p.yaw;
      animateWalk(c, (t * speed) / (0.8 * CS) * Math.PI + i, p.moving);
      c.arm[0].rotation.z = 2.5;
      c.fore[0].rotation.z = 0.5;
    });
  });
  // earth / stone piles at the carriers' sources
  {
    const pileGeo: THREE.BufferGeometry[] = [];
    for (const [a] of carrierPaths) {
      const g = new THREE.SphereGeometry(0.6, 12, 6, 0, Math.PI * 2, 0, Math.PI / 2);
      g.scale(1.1, 0.75, 0.95);
      g.translate(a.x + 0.6, GROUND - 0.02, a.y + 0.4);
      pileGeo.push(g);
    }
    site.add(M(mergeGeometries(pileGeo), earth));
  }

  // ------------------------------------------------ stone carvers seated at blocks
  const carvers: { p: Person; ph: number; hammer: THREE.Group }[] = [];
  const carverSpots: [number, number, number][] = [];
  for (let i = 0; i < 6; i++) carverSpots.push([-9 + i * 3.4, 13.4 + (i % 2) * 0.7, -Math.PI / 2]);
  for (let i = 0; i < 4; i++) carverSpots.push([-7 + i * 4.4, -13.5 - (i % 2) * 0.6, Math.PI / 2]);
  for (let i = 0; i < 4; i++) carverSpots.push([12.4 + (i % 2) * 0.6, -8 + i * 5, Math.PI]);
  carverSpots.push([-12.4, 8, 0]);
  carverSpots.forEach(([x, z, yaw], i) => {
    const g = new THREE.Group();
    g.position.set(x, GROUND, z);
    g.rotation.y = yaw + ((i * 0.7) % 0.6) - 0.3;
    g.scale.setScalar(CS);
    const p = person({ hat: i % 3 === 0 ? 'krama' : 'none' });
    poseSit(p);
    p.spine.rotation.z = -0.35;
    p.arm[0].rotation.set(-0.3, 0, 0.9);
    p.fore[0].rotation.z = 0.6;
    // chisel in the left hand, mallet in the right
    const ch = new THREE.CylinderGeometry(0.012, 0.012, 0.22, 5);
    p.hand[0].add(M(ch, iron, 0.05, -0.08, 0));
    const hammer = new THREE.Group();
    hammer.add(M(new THREE.CylinderGeometry(0.014, 0.014, 0.3, 5), wood, 0, -0.1, 0));
    const head = new THREE.CylinderGeometry(0.05, 0.05, 0.14, 8);
    head.rotateX(Math.PI / 2);
    hammer.add(M(head, wood, 0, -0.25, 0));
    p.hand[1].add(hammer);
    bakePerson(p);
    g.add(p.root);
    // the block being dressed, with chips around it
    const blk = M(new THREE.BoxGeometry(1.1, 0.55, 0.7), stoneMat, 0.95, 0.275, 0);
    blk.castShadow = true;
    g.add(blk);
    const chips = new THREE.BufferGeometry();
    const cp: number[] = [];
    for (let k = 0; k < 20; k++) cp.push(0.4 + Math.random() * 1.2, 0.02, (Math.random() - 0.5) * 1.3);
    chips.setAttribute('position', new THREE.Float32BufferAttribute(cp, 3));
    g.add(new THREE.Points(chips, new THREE.PointsMaterial({ color: 0xc8b090, size: 0.05 })));
    site.add(g);
    carvers.push({ p, ph: i * 1.7, hammer });
  });
  updaters.push((t) => {
    for (const c of carvers) {
      const s = Math.sin(t * 7 + c.ph);
      c.p.arm[1].rotation.set(0.35, 0, 1.25 + Math.max(-0.4, s) * 0.55);
      c.p.fore[1].rotation.z = 0.9 - s * 0.3;
    }
  });

  // ------------------------------------------------ masons on each level as it rises
  type Mason = { p: Person; root: THREE.Group; t0: number; t1: number; ph: number };
  const masons: Mason[] = [];
  const addMason = (x: number, y: number, z: number, t0: number, t1: number) => {
    const root = new THREE.Group();
    root.position.set(x, y, z);
    root.rotation.y = Math.atan2(z, -x) + Math.PI + (Math.random() - 0.5) * 0.8; // face the centre
    root.scale.setScalar(CS);
    const p = person({ hat: masons.length % 3 ? 'none' : 'krama' });
    bakePerson(p);
    root.add(p.root);
    site.add(root);
    masons.push({ p, root, t0, t1, ph: masons.length * 1.3 });
  };
  // terrace top (outside the 3rd gallery)
  for (const [x, z] of [[-10.4, 6], [-10.4, -5], [10.4, 3], [10.4, -7], [-4, 11.4], [5, 11.4], [-6, -11.4], [3, -11.4], [-1, 11.4], [10.4, 8]])
    addMason(x, 0.55, z, 2, 11);
  // 2nd level courtyard
  for (const [x, z] of [[-4.4, 2], [-4.4, -2.5], [4.4, 3], [4.4, -1], [1.5, 4.8], [-2, 4.8], [2, -4.8], [-1.5, -4.8]])
    addMason(x, 1.35, z, 9.6, 17);
  // bakan top, between the towers
  for (const [x, z] of [[-1.6, 1.6], [1.6, 1.6], [-1.6, -1.6], [1.6, -1.6], [-2.2, 1.0], [2.2, -1.0], [-1.0, -2.2], [1.0, 2.2]])
    addMason(x, 2.8, z, 15, WORK_END);
  updaters.push((t) => {
    for (const m of masons) {
      const on = t >= m.t0 && t < m.t1;
      m.root.visible = on;
      if (!on) continue;
      const s = Math.sin(t * 2.2 + m.ph);
      // bend, lift a stone overhead-ish, set it down
      m.p.spine.rotation.z = -0.15 - Math.max(0, -s) * 0.6;
      for (const k of [0, 1]) {
        m.p.arm[k].rotation.set((k ? 1 : -1) * 0.15, 0, 0.6 + s * 0.7 + 0.5);
        m.p.fore[k].rotation.z = 0.4 + Math.max(0, s) * 0.6;
      }
    }
  });

  // ------------------------------------------------ bamboo scaffolding round the five towers
  const scaffolds: { m: THREE.Mesh; t0: number; t1: number }[] = [];
  const towers: [number, number, number, number, number, number][] = [
    [-3, -3, 0.56, 2.35, 17.6, 21.8], [3, -3, 0.56, 2.35, 17.6, 21.8], [-3, 3, 0.56, 2.35, 17.6, 21.8], [3, 3, 0.56, 2.35, 17.6, 21.8],
    [0, 0, 0.86, 3.7, 18.2, 23.8],
  ];
  for (const [x, z, r, H, t0, t1] of towers) {
    const gs: THREE.BufferGeometry[] = [];
    const h = r + 0.22, top = 2.8 + H * 0.85;
    const pole = (x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, rad = 0.018) => {
      const a = new THREE.Vector3(x0, y0, z0), b = new THREE.Vector3(x1, y1, z1), d = b.clone().sub(a);
      const g = new THREE.CylinderGeometry(rad, rad, d.length(), 5, 1);
      g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.clone().normalize()));
      g.translate(a.x + d.x / 2, a.y + d.y / 2, a.z + d.z / 2);
      gs.push(g);
    };
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) pole(x + sx * h, 2.8, z + sz * h, x + sx * h * 0.9, top, z + sz * h * 0.9, 0.022);
    for (const s of [-1, 0, 1]) {
      pole(x + s * h * 0.5, 2.8, z + h, x + s * h * 0.5, top * 0.97, z + h);
      pole(x + s * h * 0.5, 2.8, z - h, x + s * h * 0.5, top * 0.97, z - h);
    }
    for (let y = 3.15; y < top; y += 0.38) {
      const k = h * (1 - ((y - 2.8) / (top - 2.8)) * 0.1);
      pole(x - k, y, z + k, x + k, y, z + k);
      pole(x - k, y, z - k, x + k, y, z - k);
      pole(x + k, y, z - k, x + k, y, z + k);
      pole(x - k, y, z - k, x - k, y, z + k);
    }
    // diagonal braces
    pole(x - h, 2.8, z + h, x + h, top * 0.8, z + h);
    pole(x + h, 2.8, z - h, x - h, top * 0.8, z - h);
    const m = new THREE.Mesh(mergeGeometries(gs), bamboo);
    m.castShadow = true;
    site.add(m);
    scaffolds.push({ m, t0, t1 });
  }
  updaters.push((t) => {
    for (const s of scaffolds) s.m.visible = t >= s.t0 - 1.2 && t < s.t1;
  });

  return (t: number, dt: number) => {
    for (const u of updaters) u(t, dt);
  };
}

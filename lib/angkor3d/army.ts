import * as THREE from 'three';
import { CS, animateQuad, elephant } from './animals';
import { createCrowd, resetPose, type Crowd } from './crowd';
import { bakePerson, createPerson, poseRide, type Person } from './people';

/*
 * Khmer army as on the Angkor Wat "historic procession" reliefs: bare-chested soldiers in short
 * sampot, crossed chest straps, small crested helmets, long spears and tall shields.
 * Plus: palace guards along the causeway / gate / temple steps, two companies drilling,
 * a general on a war elephant, and a permanent crew of carvers & masons working on the temple.
 */

const smooth = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
const M = (g: THREE.BufferGeometry, color: number, x = 0, y = 0, z = 0) => {
  const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color, roughness: 0.6 }));
  m.position.set(x, y, z);
  return m;
};

function soldier(seed: number, cloth: number, shieldCol: number): Person {
  const p = createPerson({ seed, cloth });
  // crested bronze helmet
  const helm = new THREE.SphereGeometry(0.108, 14, 8, 0, Math.PI * 2, 0, Math.PI * 0.55);
  p.head.add(M(helm, 0x6b5326, 0.0, 0.115, 0));
  p.head.add(M(new THREE.ConeGeometry(0.03, 0.14, 8), 0x8a6a2a, -0.01, 0.27, 0));
  // crossed leather chest straps
  for (const s of [1, -1]) {
    const st = new THREE.BoxGeometry(0.012, 0.46, 0.035);
    st.rotateX(s * 0.55);
    p.spine.add(M(st, 0x3a2414, 0.11, 0.27, 0));
  }
  // tall shield carried on the left
  const sh = new THREE.BoxGeometry(0.035, 0.7, 0.42);
  p.spine.add(M(sh, shieldCol, 0.2, 0.14, 0.24));
  p.spine.add(M(new THREE.BoxGeometry(0.04, 0.62, 0.05), 0xb08a3a, 0.205, 0.14, 0.24)); // central rib
  p.spine.add(M(new THREE.SphereGeometry(0.05, 10, 6), 0xb08a3a, 0.225, 0.2, 0.24)); // boss
  // spear in the right hand, along the hand's local +x (upright when the forearm is level)
  const shaft = new THREE.CylinderGeometry(0.014, 0.016, 2.3, 6);
  shaft.rotateZ(-Math.PI / 2);
  shaft.translate(0.4, -0.02, 0);
  p.hand[1].add(M(shaft, 0x5e4128));
  const tip = new THREE.ConeGeometry(0.028, 0.2, 6);
  tip.rotateZ(-Math.PI / 2);
  tip.translate(1.65, -0.02, 0);
  p.hand[1].add(M(tip, 0xc0a060));
  return p;
}

/** Standing at attention, spear upright, shield on the left. */
function stand(p: Person, idle: number) {
  resetPose(p);
  p.arm[0].rotation.z = 0.3;
  p.fore[0].rotation.z = 1.0;
  p.arm[1].rotation.z = 0.12;
  p.fore[1].rotation.z = 1.45;
  p.hand[1].rotation.z = 0.1;
  p.head.rotation.y = Math.sin(idle) * 0.25;
  p.spine.rotation.z = Math.sin(idle * 0.7) * 0.02;
}

/** Spear-drill: lunge forward and thrust, recover. */
function thrust(p: Person, u: number) {
  resetPose(p);
  const k = smooth(0.0, 0.14, u) * (1 - smooth(0.45, 0.7, u));
  p.hips.position.y = 0.92 - 0.06 * k;
  p.thigh[0].rotation.z = 0.5 * k;
  p.shin[0].rotation.z = -0.3 * k;
  p.thigh[1].rotation.z = -0.35 * k;
  p.shin[1].rotation.z = -0.1 * k;
  p.spine.rotation.z = -0.25 * k;
  p.arm[1].rotation.z = lerp(0.12, 1.35, k);
  p.fore[1].rotation.z = lerp(1.45, 0.2, k);
  p.hand[1].rotation.z = lerp(0.1, -1.5, k);
  p.arm[0].rotation.z = 0.3 + 0.35 * k;
  p.fore[0].rotation.z = 1.0;
}

function worker(seed: number, cloth: number, carry = false): Person {
  const p = createPerson({ seed, cloth, hat: seed % 3 === 0 ? 'krama' : 'none' });
  if (carry) {
    // a dressed sandstone block on the right shoulder
    p.spine.add(M(new THREE.BoxGeometry(0.42, 0.22, 0.26), 0x9c8a70, 0.0, 0.62, -0.2));
  } else {
    // mallet + chisel
    const h = new THREE.CylinderGeometry(0.014, 0.014, 0.3, 5);
    p.hand[1].add(M(h, 0x5e4128, 0, -0.1, 0));
    p.hand[1].add(M(new THREE.CylinderGeometry(0.05, 0.05, 0.14, 8).rotateX(Math.PI / 2), 0x5e4128, 0, -0.25, 0));
    p.hand[0].add(M(new THREE.CylinderGeometry(0.012, 0.012, 0.22, 5), 0x3a3632, 0.05, -0.08, 0));
  }
  return p;
}

const yawTo = (dx: number, dz: number) => Math.atan2(-dz, dx);

export function createArmy(scene: THREE.Scene) {
  const crowds: Crowd[] = [];
  const updaters: ((t: number) => void)[] = [];
  const add = (c: Crowd) => (crowds.push(c), c);

  // ------------------------------------------------ drilling companies
  type Slot = { x: number; z: number; yaw: number; ph: number };
  const companies: Slot[] = [];
  // A: in the sunrise view, on the grass between the south pool and the temple, facing their captain
  for (let r = 0; r < 4; r++) for (let c = 0; c < 8; c++) companies.push({ x: -12.65 - r * 0.45, z: -7.9 - c * 0.48, yaw: Math.PI, ph: r * 0.04 });
  // B: the parade ground north of the temple (seen from the air), facing the general's elephant
  for (let r = 0; r < 6; r++) for (let c = 0; c < 10; c++) companies.push({ x: 1.2 + c * 0.85, z: 20.8 + r * 0.6, yaw: yawTo(0, -1), ph: c * 0.02 + r * 0.05 });
  const half = Math.ceil(companies.length / 2);
  const drillSets = [companies.slice(0, half), companies.slice(half)];
  drillSets.forEach((set, k) => {
    const c = add(
      createCrowd(scene, soldier(300 + k, k ? 0x7a1e18 : 0x2c3a68, k ? 0x5a3a20 : 0x6a2a1a), set.length, (p, i, t) => {
        const s = set[i];
        thrust(p, ((t / 2.4 + s.ph) % 1 + 1) % 1);
      }, { worldScale: CS }),
    );
    set.forEach((s, i) => {
      c.pos[i].set(s.x, 0.2, s.z);
      c.yaw[i] = s.yaw;
      c.scale[i] = 0.95 + ((i * 37) % 11) / 100;
    });
  });

  // captains in front of each company
  const captain = (x: number, z: number, yaw: number) => {
    const p = soldier(320, 0xa8822e, 0x8a1e1a);
    bakePerson(p);
    p.root.position.set(x, 0.2, z);
    p.root.rotation.y = yaw;
    p.root.scale.setScalar(CS * 1.05);
    scene.add(p.root);
    updaters.push((t) => {
      stand(p, t * 0.5);
      const u = ((t / 2.4) % 1 + 1) % 1;
      // raises the spear to call each thrust
      const r = u > 0.7 ? smooth(0.7, 0.92, u) : 1 - smooth(0.0, 0.12, u);
      p.arm[1].rotation.z = 0.12 + 1.6 * r;
      p.fore[1].rotation.z = 1.45 - 0.9 * r;
    });
  };
  captain(-14.8, -9.6, 0);

  // general on a war elephant reviewing company B
  {
    const ele = elephant();
    ele.root.scale.setScalar(CS);
    ele.root.position.set(5.0, 0.2, 18.6);
    ele.root.rotation.y = yawTo(0, 1);
    const mahout = createPerson({ seed: 41, hat: 'krama' });
    poseRide(mahout);
    mahout.root.position.set(0.95, 2.55, 0);
    ele.body.add(mahout.root);
    bakePerson(mahout);
    const gen = soldier(42, 0xc8a040, 0xb02820);
    poseRide(gen);
    gen.root.position.set(-0.1, 2.72, 0);
    ele.body.add(gen.root);
    bakePerson(gen);
    // parasol of rank
    const par = new THREE.Group();
    const pole = new THREE.CylinderGeometry(0.018, 0.018, 1.9, 6);
    pole.translate(0, 0.95, 0);
    par.add(M(pole, 0x5e4128));
    const can = new THREE.ConeGeometry(0.7, 0.28, 16, 1, true);
    can.translate(0, 1.95, 0);
    const cm = M(can, 0xb02820);
    (cm.material as THREE.MeshStandardMaterial).side = THREE.DoubleSide;
    par.add(cm);
    par.position.set(-0.45, 2.75, -0.35);
    ele.body.add(par);
    ele.root.traverse((o) => (o.castShadow = true));
    scene.add(ele.root);
    updaters.push((t) => animateQuad(ele, 0, 0, t, 0));
  }

  // ------------------------------------------------ guards
  const guards: { x: number; y: number; z: number; yaw: number }[] = [];
  // pairs along the causeway, facing across it
  for (const x of [-66, -60, -54, -44, -38, -32, -26, -20])
    for (const s of [1, -1]) guards.push({ x, y: 0.35, z: s * 0.95, yaw: yawTo(0, -s) });
  // either side of the west gate passage
  for (const x of [-47.4, -51]) for (const s of [1, -1]) guards.push({ x, y: 0.35, z: s * 1.5, yaw: yawTo(x < -49 ? -1 : 1, 0) });
  // at the foot of the temple's west steps and along the terrace front
  for (const z of [-2.1, 2.1, -6, 6, -10, 10]) guards.push({ x: -11.6, y: 0.2, z, yaw: Math.PI });
  // on the terrace corners and the east side
  for (const [x, z] of [[11.6, -2.1], [11.6, 2.1], [-2.1, 12.6], [2.1, 12.6], [-2.1, -12.6], [2.1, -12.6]] as const)
    guards.push({ x, y: 0.2, z, yaw: yawTo(x / 11.6, z / 12.6) });
  {
    const c = add(createCrowd(scene, soldier(330, 0x8c2a1c, 0x6a4422), guards.length, (p, i, t) => stand(p, t * 0.4 + i * 1.7), { worldScale: CS }));
    guards.forEach((g, i) => {
      c.pos[i].set(g.x, g.y, g.z);
      c.yaw[i] = g.yaw;
      c.scale[i] = 0.97 + ((i * 13) % 7) / 100;
    });
  }

  // ------------------------------------------------ permanent crew working on the temple
  type Job = { x: number; y: number; z: number; yaw: number };
  const carvers: Job[] = [], kneel: Job[] = [];
  // carving the bas-relief gallery (3rd enclosure) from the terrace
  for (let z = -9.2; z <= 9.3; z += 1.15) if (Math.abs(z) > 0.9) carvers.push({ x: -10.05, y: 0.55, z, yaw: 0 });
  for (let z = -9.2; z <= 9.3; z += 1.6) if (Math.abs(z) > 0.9) carvers.push({ x: 10.05, y: 0.55, z, yaw: Math.PI });
  for (let x = -8.6; x <= 8.7; x += 1.25) if (Math.abs(x) > 0.9) {
    carvers.push({ x, y: 0.55, z: 11.05, yaw: yawTo(0, -1) });
    carvers.push({ x, y: 0.55, z: -11.05, yaw: yawTo(0, 1) });
  }
  // dressing the walls of the central pyramid from the 2nd level
  for (const o of [-2.9, -1.1, 1.1, 2.9]) {
    carvers.push({ x: -3.85, y: 1.35, z: o, yaw: 0 }, { x: 3.85, y: 1.35, z: o, yaw: Math.PI });
    carvers.push({ x: o, y: 1.35, z: -3.85, yaw: yawTo(0, 1) }, { x: o, y: 1.35, z: 3.85, yaw: yawTo(0, -1) });
  }
  // polishing the paving on the top platform, between the towers
  for (const [x, z] of [[-1.6, 1.6], [1.6, 1.6], [-1.6, -1.6], [1.6, -1.6], [-2.2, 1.0], [2.2, -1.0], [-1.0, -2.2], [1.0, 2.2]] as const)
    kneel.push({ x, y: 2.8, z, yaw: Math.atan2(z, -x) });
  const halfC = Math.ceil(carvers.length / 2);
  [carvers.slice(0, halfC), carvers.slice(halfC)].forEach((set, k) => {
    const c = add(
      createCrowd(scene, worker(400 + k, k ? 0xd8ccb0 : 0x8c2a1c), set.length, (p, i, t) => {
        resetPose(p);
        const s = Math.sin(t * 6.5 + i * 1.9);
        p.spine.rotation.z = -0.08;
        p.head.rotation.z = -0.15;
        p.arm[0].rotation.set(-0.25, 0, 1.25 + 0.15 * (i % 3)); // chisel held against the wall
        p.fore[0].rotation.z = 0.5;
        p.arm[1].rotation.set(0.3, 0, 1.0 + Math.max(-0.3, s) * 0.55); // mallet swing
        p.fore[1].rotation.z = 0.9 - s * 0.35;
        p.thigh[0].rotation.z = 0.12;
        p.thigh[1].rotation.z = -0.08;
      }, { worldScale: CS }),
    );
    set.forEach((j, i) => {
      c.pos[i].set(j.x, j.y, j.z);
      c.yaw[i] = j.yaw + (((i * 7) % 5) - 2) * 0.08;
      c.scale[i] = 0.94 + ((i * 17) % 12) / 100;
    });
  });
  {
    const c = add(
      createCrowd(scene, worker(410, 0x3c5a3a), kneel.length, (p, i, t) => {
        resetPose(p);
        p.hips.position.y = 0.42;
        for (const k of [0, 1] as const) {
          p.thigh[k].rotation.z = 1.5;
          p.shin[k].rotation.z = -2.3;
        }
        const s = Math.sin(t * 3 + i);
        p.spine.rotation.z = -0.55;
        for (const k of [0, 1] as const) {
          p.arm[k].rotation.set((k ? 1 : -1) * 0.2, 0, 0.9 + s * 0.25);
          p.fore[k].rotation.z = 0.35;
        }
      }, { worldScale: CS }),
    );
    kneel.forEach((j, i) => {
      c.pos[i].set(j.x, j.y, j.z);
      c.yaw[i] = j.yaw;
    });
  }
  // block carriers walking the terrace
  {
    const lanes: [number, number, number, number][] = [
      [-10.6, -9, -10.6, 9], [-10.6, 9, -10.6, -9], [-10.6, -3, -10.6, 7],
      [-9, 11.55, 9, 11.55], [9, 11.55, -9, 11.55], [-9, -11.55, 9, -11.55], [10.6, 8, 10.6, -8],
    ];
    const n = lanes.length;
    const c = add(
      createCrowd(scene, worker(420, 0xa8822e, true), n, (p, i, t) => {
        resetPose(p);
        const ph = t * 5.5 + i * 2;
        const a = Math.sin(ph) * 0.4;
        p.thigh[0].rotation.z = a;
        p.thigh[1].rotation.z = -a;
        p.shin[0].rotation.z = -Math.max(0, Math.sin(ph - 1.2)) * 0.6;
        p.shin[1].rotation.z = -Math.max(0, Math.sin(ph + Math.PI - 1.2)) * 0.6;
        p.hips.position.y = 0.92 + Math.abs(Math.cos(ph)) * 0.02;
        p.arm[1].rotation.set(0.5, 0, 2.6); // steadying the block
        p.fore[1].rotation.z = 0.8;
        p.arm[0].rotation.z = a * 0.7;
      }, { worldScale: CS }),
    );
    updaters.push((t) => {
      lanes.forEach(([x0, z0, x1, z1], i) => {
        const L = Math.hypot(x1 - x0, z1 - z0), sp = 0.22, cyc = (2 * L) / sp;
        const tau = (((t + i * 13) % cyc) + cyc) % cyc;
        const fwd = tau < cyc / 2, u = fwd ? tau / (cyc / 2) : 2 - tau / (cyc / 2);
        c.pos[i].set(x0 + (x1 - x0) * u, 0.55, z0 + (z1 - z0) * u);
        c.yaw[i] = fwd ? yawTo(x1 - x0, z1 - z0) : yawTo(x0 - x1, z0 - z1);
      });
    });
  }

  return (t: number) => {
    for (const u of updaters) u(t);
    for (const c of crowds) c.update(t);
  };
}

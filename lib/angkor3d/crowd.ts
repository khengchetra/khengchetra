import * as THREE from 'three';
import { bakePerson, type Person } from './people';

/**
 * Instanced crowd: one jointed template rig, one InstancedMesh per body part.
 * Every frame the template is posed once per instance (cheap matrix maths) and each part's
 * world matrix is copied into its InstancedMesh — so a crowd of hundreds costs ~13 draw calls.
 */
export type CrowdPose = (p: Person, i: number, t: number) => void;

export type Crowd = {
  count: number;
  /** world placement of each member (feet), heading = yaw (model faces +x) */
  pos: THREE.Vector3[];
  yaw: number[];
  scale: number[];
  visible: boolean[];
  update: (t: number) => void;
  group: THREE.Group;
};

const ZERO = new THREE.Matrix4().makeScale(0, 0, 0);

export function createCrowd(
  scene: THREE.Scene,
  template: Person,
  count: number,
  pose: CrowdPose,
  opts: { castShadow?: boolean; worldScale?: number } = {},
): Crowd {
  bakePerson(template);
  const parts: { g: THREE.Object3D; im: THREE.InstancedMesh }[] = [];
  const group = new THREE.Group();
  template.root.updateMatrixWorld(true);
  template.root.traverse((o) => {
    const m = o as THREE.Mesh;
    if (!m.isMesh || !m.parent) return;
    const im = new THREE.InstancedMesh(m.geometry, m.material as THREE.Material, count);
    im.castShadow = !!opts.castShadow;
    im.receiveShadow = false;
    im.frustumCulled = false; // instances are spread out; bounding sphere of the template is meaningless
    parts.push({ g: m, im });
    group.add(im);
  });
  scene.add(group);

  const ws = opts.worldScale ?? 1;
  const c: Crowd = {
    count,
    pos: Array.from({ length: count }, () => new THREE.Vector3()),
    yaw: new Array(count).fill(0),
    scale: new Array(count).fill(1),
    visible: new Array(count).fill(true),
    group,
    update: (t) => {
      const root = template.root;
      for (let i = 0; i < count; i++) {
        if (!c.visible[i]) {
          for (const p of parts) p.im.setMatrixAt(i, ZERO);
          continue;
        }
        pose(template, i, t);
        root.position.copy(c.pos[i]);
        root.rotation.set(0, c.yaw[i], 0);
        root.scale.setScalar(ws * c.scale[i]);
        root.updateMatrixWorld(true);
        for (const p of parts) p.im.setMatrixAt(i, p.g.matrixWorld);
      }
      for (const p of parts) p.im.instanceMatrix.needsUpdate = true;
    },
  };
  return c;
}

/** Reset the joints a pose function may have touched, so poses don't leak between instances. */
export function resetPose(p: Person) {
  p.hips.position.set(0, 0.92, 0);
  p.hips.rotation.set(0, 0, 0);
  p.spine.rotation.set(0, 0, 0);
  p.head.rotation.set(0, 0, 0);
  for (const k of [0, 1] as const) {
    p.thigh[k].rotation.set(0, 0, 0);
    p.shin[k].rotation.set(0, 0, 0);
    p.arm[k].rotation.set(0, 0, 0);
    p.fore[k].rotation.set(0, 0, 0);
    p.hand[k].rotation.set(0, 0, 0);
  }
}

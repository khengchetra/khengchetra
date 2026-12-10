import * as THREE from 'three';
import type { Rng } from './geometry';
import { createTrees, type TreeSpec } from './trees';

/**
 * Cambodian sugar palms (ដើមត្នោត, Borassus flabellifer) from real photographs:
 * the crown + upper trunk is a cut-out photo billboard (/assets/palms.webp, two variants,
 * photos by P Jeganathan, CC BY 4.0, via Wikimedia Commons), and the lower trunk is a 3D
 * column underneath, tinted with the same lighting so the two join seamlessly.
 */
export type PalmSpec = { x: number; z: number; h: number; y?: number };

// measured from the atlas (cells are 512×1024, trunk centred at the bottom)
const CELLS = [
  { crownW: 0.43, visible: 0.98, trunkW: 0.065 }, // crown width / sprite height, visible palm height, trunk width / cell width
  { crownW: 0.237, visible: 0.55, trunkW: 0.033 },
];

export function addPalms(scene: THREE.Scene, rnd: Rng, specs: PalmSpec[]) {
  const sprites: TreeSpec[] = [];
  const trunks: { x: number; y: number; z: number; len: number; r: number; cell: number }[] = [];
  for (const p of specs) {
    const cell = rnd() < 0.6 ? 0 : 1, c = CELLS[cell];
    const crown = 0.95 + rnd() * 0.35; // crown ≈ 9.5–13 m across
    const size = crown / c.crownW; // billboard height
    const spriteH = size * c.visible;
    const y0 = p.y ?? 0.2;
    const len = Math.max(0.15, p.h - spriteH);
    trunks.push({ x: p.x, y: y0, z: p.z, len: len + 0.06, r: (c.trunkW * size * 0.5) / 2, cell });
    sprites.push({ x: p.x, y: y0 + len, z: p.z, size, cell, flip: rnd() < 0.5 });
  }
  const bb = createTrees(scene, sprites, { url: '/assets/palms.webp', cols: 2, aspect: 0.5, cut: 0.6 });

  // lower trunk: textured with a strip of the same photo's trunk (mapped across the trunk as seen
  // from the camera, so it shades exactly like the billboard above), tinted with the same lighting
  const geo = new THREE.CylinderGeometry(1, 1, 1, 12, 6, true);
  geo.translate(0, 0.5, 0);
  {
    const p = geo.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < p.count; i++) {
      const y = p.getY(i), k = 1 + 0.3 * Math.pow(1 - y, 8);
      p.setX(i, p.getX(i) * k);
      p.setZ(i, p.getZ(i) * k);
    }
  }
  const cellAttr = new Float32Array(trunks.length);
  trunks.forEach((t, i) => (cellAttr[i] = t.cell));
  geo.setAttribute('aCell', new THREE.InstancedBufferAttribute(cellAttr, 1));
  const mat = new THREE.ShaderMaterial({
    uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog, { map: { value: null }, uRim: { value: new THREE.Color() } }]),
    vertexShader: /* glsl */ `
      attribute float aCell;
      varying float vSide; varying float vY; varying float vCell; varying float vRad;
      #include <fog_pars_vertex>
      void main() {
        vec4 wp = modelMatrix * instanceMatrix * vec4(position, 1.0);
        vec3 base = vec3(instanceMatrix[3].x, wp.y, instanceMatrix[3].z);
        vec3 toCam = cameraPosition - base; toCam.y = 0.0;
        vec3 right = normalize(vec3(toCam.z, 0.0, -toCam.x) + 1e-5);
        vec3 nH = normalize(vec3(wp.x - instanceMatrix[3].x, 0.0, wp.z - instanceMatrix[3].z) + 1e-5);
        vSide = dot(nH, right);
        vY = wp.y;
        vCell = aCell;
        vRad = length(instanceMatrix[0].xyz);
        vec4 mvPosition = viewMatrix * wp;
        gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
      }`,
    fragmentShader: /* glsl */ `
      uniform sampler2D map; uniform vec3 uTint;
      varying float vSide; varying float vY; varying float vCell; varying float vRad;
      #include <fog_pars_fragment>
      void main() {
        // trunk strip in the atlas: cell centre ± half-width, rows near the bottom of the photo
        float hw = vCell < 0.5 ? 0.028 : 0.014;
        float v0 = 0.03, v1 = vCell < 0.5 ? 0.38 : 0.2;
        float L = vRad * 2.0 * (vCell < 0.5 ? 11.0 : 12.0);       // keep the photo's aspect
        float tv = abs(fract(vY / L) * 2.0 - 1.0);                  // mirrored repeat: no seams
        vec2 uv = vec2((vCell + 0.5 + clamp(vSide, -1.0, 1.0) * hw) * 0.5, mix(v0, v1, tv));
        vec3 col = texture2D(map, uv).rgb * uTint;
        gl_FragColor = vec4(col, 1.0);
        #include <fog_fragment>
      }`,
    fog: true,
  });
  mat.uniforms.map = bb.material.uniforms.map; // same photo atlas
  mat.uniforms.uTint = bb.material.uniforms.uTint; // shared: follows the time of day with the photos
  const im = new THREE.InstancedMesh(geo, mat, trunks.length);
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), v = new THREE.Vector3(), s = new THREE.Vector3();
  trunks.forEach((t, i) => im.setMatrixAt(i, m4.compose(v.set(t.x, t.y - 0.05, t.z), q, s.set(t.r, t.len, t.r))));
  im.computeBoundingSphere();
  scene.add(im);
  return bb.update;
}

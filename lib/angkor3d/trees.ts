import * as THREE from 'three';

/**
 * Photoreal trees as cylindrical billboards (always upright, turning to face the camera).
 * Atlas /assets/trees.webp = 4 renders of CC0 Poly Haven tree models, bottom-centred in 512px cells.
 */
export type TreeSpec = { x: number; y?: number; z: number; size: number; cell: number; flip?: boolean };

export type BillboardOpts = { url: string; cols: number; aspect: number; sink?: number[]; cut?: number };

export function createTrees(scene: THREE.Scene, specs: TreeSpec[], opts: BillboardOpts = { url: '/assets/trees.webp', cols: 4, aspect: 1, sink: [0, 0, 0.06, 0.055] }) {
  const map = new THREE.TextureLoader().load(opts.url);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 4;

  const geo = new THREE.PlaneGeometry(1, 1);
  geo.translate(0, 0.5, 0);
  const cells = new Float32Array(specs.length * 2);
  specs.forEach((s, i) => {
    cells[i * 2] = s.cell;
    cells[i * 2 + 1] = s.flip ? 1 : 0;
  });
  geo.setAttribute('aCell', new THREE.InstancedBufferAttribute(cells, 2));

  const mat = new THREE.ShaderMaterial({
    uniforms: THREE.UniformsUtils.merge([
      THREE.UniformsLib.fog,
      { map: { value: null }, uCols: { value: opts.cols }, uCut: { value: opts.cut ?? 0.45 }, uTint: { value: new THREE.Color(1, 1, 1) }, uRim: { value: new THREE.Color(0, 0, 0) } },
    ]),
    vertexShader: /* glsl */ `
      attribute vec2 aCell;
      uniform float uCols;
      varying vec2 vUv; varying float vH;
      #include <fog_pars_vertex>
      void main() {
        vec3 base = (modelMatrix * instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz;
        float sx = length(instanceMatrix[0].xyz), sy = length(instanceMatrix[1].xyz);
        vec3 toCam = cameraPosition - base; toCam.y = 0.0;
        vec3 right = normalize(vec3(toCam.z, 0.0, -toCam.x));
        vec3 wp = base + right * position.x * sx + vec3(0.0, position.y * sy, 0.0);
        vec4 mvPosition = viewMatrix * vec4(wp, 1.0);
        gl_Position = projectionMatrix * mvPosition;
        float u = aCell.y > 0.5 ? 1.0 - uv.x : uv.x;
        vUv = vec2((u + aCell.x) / uCols, uv.y);
        vH = uv.y;
        #include <fog_vertex>
      }`,
    fragmentShader: /* glsl */ `
      uniform sampler2D map; uniform vec3 uTint, uRim; uniform float uCut;
      varying vec2 vUv; varying float vH;
      #include <fog_pars_fragment>
      void main() {
        vec4 c = texture2D(map, vUv);
        if (c.a < uCut) discard;
        c.rgb *= mix(0.45, 1.0, smoothstep(uCut, 0.95, c.a)); // darken leftover sky fringe on cut-out edges
        // darker toward the trunk/inside, warm back-light on the canopy edge
        vec3 col = c.rgb * uTint * mix(0.6, 1.0, smoothstep(0.0, 0.6, vH));
        col += uRim * (1.0 - c.a * 0.85) * smoothstep(0.3, 0.9, vH);
        gl_FragColor = vec4(col, 1.0);
        #include <fog_fragment>
      }`,
    fog: true,
  });
  mat.uniforms.map.value = map;

  const im = new THREE.InstancedMesh(geo, mat, specs.length);
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), v = new THREE.Vector3(), sc = new THREE.Vector3();
  specs.forEach((s, i) => {
    m4.compose(v.set(s.x, (s.y ?? 0.1) - (opts.sink?.[s.cell] ?? 0) * s.size, s.z), q, sc.set(s.size * opts.aspect, s.size, s.size));
    im.setMatrixAt(i, m4);
  });
  im.frustumCulled = false;
  scene.add(im);

  const night = new THREE.Color(0.05, 0.06, 0.09), dawn = new THREE.Color(0.55, 0.42, 0.32), morning = new THREE.Color(1.5, 1.38, 1.15);
  const rim = new THREE.Color(0.9, 0.45, 0.15);
  /** day: 0 night → 1 morning */
  const update = (day: number) => {
    const t = mat.uniforms.uTint.value as THREE.Color;
    if (day < 0.5) t.copy(night).lerp(dawn, day * 2);
    else t.copy(dawn).lerp(morning, (day - 0.5) * 2);
    (mat.uniforms.uRim.value as THREE.Color).copy(rim).multiplyScalar(Math.sin(Math.PI * Math.min(1, day * 1.2)) * 0.5);
  };
  return { update, material: mat };
}

import * as THREE from 'three';

type ShaderLike = { vertexShader: string; fragmentShader: string; uniforms: Record<string, THREE.IUniform> };

// Photo-scanned CC0 textures from Poly Haven (polyhaven.com), served from /public/assets
const loader = new THREE.TextureLoader();
const cache = new Map<string, THREE.Texture>();
function tex(name: string, srgb: boolean) {
  let t = cache.get(name);
  if (!t) {
    t = loader.load(`/assets/${name}.jpg`);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.anisotropy = 8;
    if (srgb) t.colorSpace = THREE.SRGBColorSpace;
    cache.set(name, t);
  }
  return t;
}

type TriplanarOpts = {
  set: string; scale: number; tint: [number, number, number]; normal: number; weather: boolean;
  /** bas-relief carving on vertical faces: tile size (world units) and relief depth */
  relief?: { tile: number; depth: number };
};

// Bas-relief height map (devatas in niches, lotus friezes, bead bands, flower "tapestry")
let reliefTex: THREE.Texture | null = null;
function relief() {
  if (!reliefTex) {
    reliefTex = loader.load('/assets/relief.png');
    reliefTex.wrapS = reliefTex.wrapT = THREE.RepeatWrapping;
    reliefTex.anisotropy = 8;
  }
  return reliefTex;
}

/**
 * Triplanar-mapped photo texture (colour + normal map) driven by world position,
 * so merged/irregular geometry needs no UVs. Optional weathering: per-block tone,
 * dark rain streaks and green moss near the water line.
 */
export function triplanar(o: TriplanarOpts) {
  return (sh: ShaderLike) => {
    sh.uniforms.uTpMap = { value: tex(`${o.set}_diff`, true) };
    sh.uniforms.uTpNor = { value: tex(`${o.set}_nor_gl`, false) };
    sh.uniforms.uTpScale = { value: o.scale };
    sh.uniforms.uTpTint = { value: new THREE.Color(...o.tint) };
    sh.uniforms.uTpNorStr = { value: o.normal };
    if (o.relief) {
      sh.uniforms.uRelief = { value: relief() };
      sh.uniforms.uRelScale = { value: 1 / o.relief.tile };
      sh.uniforms.uRelDepth = { value: o.relief.depth };
    }
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vWPos;\nvarying vec3 vWNrm;')
      .replace(
        '#include <project_vertex>',
        `#include <project_vertex>
        vWPos = (modelMatrix * vec4(transformed, 1.0)).xyz;
        vWNrm = normalize(mat3(modelMatrix) * objectNormal);`,
      );
    sh.fragmentShader = sh.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        varying vec3 vWPos; varying vec3 vWNrm;
        uniform sampler2D uTpMap, uTpNor; uniform float uTpScale, uTpNorStr; uniform vec3 uTpTint;
        float sh21(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
        float sNoise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f);
          return mix(mix(sh21(i), sh21(i+vec2(1,0)), f.x), mix(sh21(i+vec2(0,1)), sh21(i+vec2(1,1)), f.x), f.y); }
        vec3 tpW(){ vec3 w = pow(abs(normalize(vWNrm)), vec3(6.0)); return w / dot(w, vec3(1.0)); }
        ${o.relief ? `uniform sampler2D uRelief; uniform float uRelScale, uRelDepth;
        float relH(vec2 uv){ return texture2D(uRelief, uv).r; }
        // carved height + its gradient (per world unit) on a wall facing x (uses z,y) or z (uses x,y)
        vec3 relief3(vec2 w){
          vec2 uv = w * uRelScale;
          float e = max(1.2 / 1024.0, length(fwidth(uv)) * 0.7);
          float h = relH(uv);
          float du = (relH(uv + vec2(e, 0.0)) - relH(uv - vec2(e, 0.0))) / (2.0 * e);
          float dv = (relH(uv + vec2(0.0, e)) - relH(uv - vec2(0.0, e))) / (2.0 * e);
          // fade the bumps out where the pattern is below pixel size (avoids shimmering)
          float fade = smoothstep(60.0 / 1024.0, 20.0 / 1024.0, length(fwidth(uv)));
          return vec3(h, du * uRelScale * fade, dv * uRelScale * fade);
        }` : ''}`,
      )
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        vec3 tw = tpW();
        vec3 tp = vWPos * uTpScale;
        vec3 tcol = texture2D(uTpMap, tp.zy).rgb * tw.x + texture2D(uTpMap, tp.xz).rgb * tw.y + texture2D(uTpMap, tp.xy).rgb * tw.z;
        diffuseColor.rgb *= tcol * uTpTint;
        ${o.relief ? `{
          float vert = smoothstep(0.35, 0.05, tw.y);
          float h = relief3(vWPos.zy).x * tw.x + relief3(vWPos.xy).x * tw.z;
          h /= max(tw.x + tw.z, 1e-3);
          diffuseColor.rgb *= mix(1.0, 0.42 + 0.85 * h, vert); // recesses darker, raised figures catch light
        }` : ''}
        ${
          o.weather
            ? `float n = sNoise(vWPos.xz * 1.7 + vWPos.y * 1.3) * 0.6 + sNoise(vWPos.xy * 7.0 + vWPos.z * 5.0) * 0.4;
        diffuseColor.rgb *= 0.78 + 0.34 * n;
        float moss = smoothstep(1.4, 0.15, vWPos.y) * sNoise(vWPos.xz * 1.3 + 4.0);
        diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(0.55, 0.62, 0.45), moss * 0.75);
        float streak = sNoise(vec2(vWPos.x * 5.0 + vWPos.z * 5.0, vWPos.y * 0.5));
        diffuseColor.rgb *= mix(1.0, 0.62, smoothstep(0.55, 0.9, streak) * (1.0 - tw.y));`
            : ''
        }`,
      )
      .replace(
        '#include <normal_fragment_maps>',
        `#include <normal_fragment_maps>
        {
          vec3 tw2 = tpW(); vec3 tp2 = vWPos * uTpScale;
          vec3 nx = texture2D(uTpNor, tp2.zy).xyz * 2.0 - 1.0;
          vec3 ny = texture2D(uTpNor, tp2.xz).xyz * 2.0 - 1.0;
          vec3 nz = texture2D(uTpNor, tp2.xy).xyz * 2.0 - 1.0;
          vec3 wn = normalize(vWNrm);
          vec3 pert = vec3(0.0, nx.y, nx.x) * tw2.x + vec3(ny.x, 0.0, ny.y) * tw2.y + vec3(nz.x, nz.y, 0.0) * tw2.z;
          wn = normalize(wn + pert * uTpNorStr);
          ${o.relief ? `{
            float vert = smoothstep(0.35, 0.05, tw2.y);
            vec3 rx = relief3(vWPos.zy), rz = relief3(vWPos.xy);
            vec3 g = vec3(0.0, rx.z, rx.y) * tw2.x + vec3(rz.y, rz.z, 0.0) * tw2.z;
            wn = normalize(wn - g * uRelDepth * vert);
          }` : ''}
          normal = normalize((viewMatrix * vec4(wn, 0.0)).xyz);
        }`,
      );
  };
}

/** Grey Angkor sandstone with lichen and weathering. */
export const stoneShader = triplanar({
  set: 'large_sandstone_blocks', scale: 2.2, tint: [1.95, 1.86, 1.72], normal: 0.6, weather: true,
  relief: { tile: 0.62, depth: 0.012 },
});
/** Rust-red laterite (foundation stones / slabs). */
export const lateriteShader = triplanar({ set: 'red_laterite_soil_stones', scale: 1.4, tint: [1.15, 1.02, 0.95], normal: 1.0, weather: true });

export function createStoneMaterial() {
  const m = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.9, metalness: 0 });
  m.onBeforeCompile = stoneShader;
  m.customProgramCacheKey = () => 'stone-relief';
  return m;
}

export function createLateriteMaterial() {
  const m = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.95, metalness: 0 });
  m.onBeforeCompile = lateriteShader;
  m.customProgramCacheKey = () => 'laterite';
  return m;
}

/**
 * Real grass ground (Poly Haven "grass_ground", CC0), sampled at two scales plus a large-scale
 * patchiness so the tiling never shows from the air or along the ground.
 */
export function createGrassMaterial(tint: [number, number, number] = [1, 1, 1]) {
  const m = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 1, metalness: 0 });
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uGMap = { value: tex('grass_ground_diff', true) };
    sh.uniforms.uGNor = { value: tex('grass_ground_nor_gl', false) };
    sh.uniforms.uGTint = { value: new THREE.Color(...tint) };
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vGPos;')
      .replace('#include <project_vertex>', '#include <project_vertex>\nvGPos = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    sh.fragmentShader = sh.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        varying vec3 vGPos; uniform sampler2D uGMap, uGNor; uniform vec3 uGTint;
        float gh(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
        float gn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f);
          return mix(mix(gh(i), gh(i+vec2(1,0)), f.x), mix(gh(i+vec2(0,1)), gh(i+vec2(1,1)), f.x), f.y); }`,
      )
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        {
          vec2 p = vGPos.xz;
          vec3 c1 = texture2D(uGMap, p * 2.6).rgb;
          vec3 c2 = texture2D(uGMap, p * 0.23 + 0.31).rgb;
          vec3 c = mix(c1, c2, 0.4);
          float gpatch = gn(p * 0.12) * 0.65 + gn(p * 0.5) * 0.35;
          c *= mix(vec3(0.8, 0.86, 0.72), vec3(1.15, 1.08, 0.95), gpatch); // greener / drier patches
          diffuseColor.rgb *= c * vec3(1.25, 1.45, 1.05) * uGTint; // a little greener (early wet season)
        }`,
      )
      .replace(
        '#include <normal_fragment_maps>',
        `#include <normal_fragment_maps>
        {
          vec3 n = texture2D(uGNor, vGPos.xz * 2.6).xyz * 2.0 - 1.0;
          normal = normalize((viewMatrix * vec4(normalize(vec3(n.x, 1.6, -n.y)), 0.0)).xyz);
        }`,
      );
  };
  m.customProgramCacheKey = () => 'grass';
  return m;
}

import * as THREE from 'three';
import { Sky } from 'three/addons/objects/Sky.js';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { clamp, createRng, easeOutCubic, lerp, smooth } from './geometry';
import { createStoneMaterial, stoneShader } from './stone';
import { buildTemple } from './temple';
import { addLandscape, addWater, TGT_END } from './landscape';
import { addLotus } from './lotus';
import { createBoats } from './boats';
import { createAnimals } from './animals';
import { createConstruction } from './construction';
import { createArmy } from './army';
import { createWildlife } from './wildlife';

/** Seconds until the cinematic ends and the user can orbit the camera. */
export const T_END = 36;
const DUR = 1.3; // how long one stone takes to drop into place

const STAGES: [number, string][] = [
  [0, 'កំពុងគូសប្លង់ប្រាសាទ…'],
  [2, 'ចាក់គ្រឹះ និងរៀបរាបស្មើ'],
  [4.6, 'សាងសង់រោងជុំទីមួយ'],
  [8, 'លើកខ្លោងទ្វារ និងប៉មជ្រុង'],
  [9.6, 'សាងសង់ថែវជាន់ទីពីរ'],
  [14, 'សាងសង់បាកាន (ជាន់កំពូល)'],
  [17.6, 'លើកកំពូលទាំងប្រាំ'],
  [24.8, 'ការសាងសង់បានបញ្ចប់ ✦'],
];

export type HudState = { stage: string; pct: number; showHud: boolean; showTitle: boolean; showHint: boolean };

type Piece = {
  mesh: THREE.Mesh<THREE.BufferGeometry, THREE.MeshStandardMaterial>;
  edges: THREE.LineSegments<THREE.EdgesGeometry, THREE.LineBasicMaterial>;
  c: THREE.Vector3;
  size: THREE.Vector3;
  start: number;
  baseY: number;
  landed: boolean;
};

export type EngineOptions = {
  /** Background mode: no orbit/zoom (page scroll stays free), gentle pointer parallax instead. */
  embedded?: boolean;
};

export function createAngkor3D(host: HTMLElement, onHud: (s: HudState) => void, startAt = 0, opts: EngineOptions = {}) {
  const embedded = !!opts.embedded;
  const rnd = createRng(3);
  const W = () => host.clientWidth || window.innerWidth;
  const H = () => host.clientHeight || window.innerHeight;

  // ---------------- renderer / scene ----------------
  const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, embedded ? 1.5 : 2));
  renderer.setSize(W(), H());
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 0.4;
  host.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  const fog = new THREE.FogExp2(0x0a0d1a, 0.0042);
  scene.fog = fog;

  const camera = new THREE.PerspectiveCamera(40, W() / H(), 0.1, 20000);
  const controls = new OrbitControls(camera, renderer.domElement);
  controls.enabled = false;
  controls.enableDamping = true;
  controls.maxPolarAngle = Math.PI * 0.535;
  controls.minDistance = 8;
  controls.maxDistance = 120;
  // OrbitControls sets touch-action:none, which would block page scrolling on phones
  if (embedded) renderer.domElement.style.touchAction = 'auto';

  // ---- sky ----
  const sky = new Sky();
  sky.scale.setScalar(10000);
  scene.add(sky);
  const su = sky.material.uniforms;
  su.turbidity.value = 3.5;
  su.rayleigh.value = 2.8;
  su.mieCoefficient.value = 0.0009;
  su.mieDirectionalG.value = 0.95; // small tight halo, no big white blob
  // we draw our own, nicer sun (below), so remove the tiny built-in disc
  sky.material.fragmentShader = sky.material.fragmentShader.replace('L0 += ( vSunE * 19000.0 * Fex ) * sundisk;', '');
  sky.material.needsUpdate = true;

  // ---- custom sun: glowing disc + soft halo + slow rays (billboard far away) ----
  const SUN_DIST = 2500;
  const SUN_SPAN = 2 * SUN_DIST * Math.tan(THREE.MathUtils.degToRad(16)); // quad covers ±16°
  const sunMat = new THREE.ShaderMaterial({
    uniforms: {
      uColor: { value: new THREE.Color(1, 0.5, 0.2) },
      uCore: { value: new THREE.Color(1, 0.95, 0.8) },
      uIntensity: { value: 0 },
      uGlow: { value: 0 },
      uTime: { value: 0 },
    },
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv * 2.0 - 1.0; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `
      uniform vec3 uColor, uCore; uniform float uIntensity, uGlow, uTime; varying vec2 vUv;
      void main(){
        float r = length(vUv);
        float a = atan(vUv.y, vUv.x + 1e-4); // avoid atan(0,0) = NaN (bloom would smear it everywhere)
        const float RD = 0.05;                        // disc radius (~0.8°)
        float disc = smoothstep(RD, RD * 0.96, r);
        float limb = 1.0 - pow(clamp(r / RD, 0.0, 1.0), 2.0) * 0.45;   // limb darkening
        vec3 discCol = mix(uColor, uCore, limb) * limb * 3.2;
        float halo = exp(-r * 45.0) * 0.7 + exp(-r * 14.0) * 0.07;
        float rays = pow(abs(sin(a * 9.0 + uTime * 0.05)), 14.0) * 0.6
                   + pow(abs(sin(a * 5.0 - uTime * 0.035 + 1.3)), 22.0) * 0.5
                   + pow(abs(sin(a * 13.0 + uTime * 0.02 + 2.1)), 30.0) * 0.35;
        rays *= exp(-r * 9.0) * smoothstep(RD * 0.8, RD * 2.0, r) * 0.12;
        vec3 col = discCol * disc * uIntensity + uColor * (halo + rays) * uGlow;
        col *= smoothstep(1.0, 0.75, r);
        gl_FragColor = vec4(clamp(col, 0.0, 50.0), 1.0);
      }`,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    fog: false,
  });
  const sunMesh = new THREE.Mesh(new THREE.PlaneGeometry(SUN_SPAN, SUN_SPAN), sunMat);
  sunMesh.frustumCulled = false;
  sunMesh.renderOrder = 1;
  scene.add(sunMesh);

  // ---- stars ----
  const starPos: number[] = [];
  for (let i = 0; i < 2500; i++) {
    const th = rnd() * Math.PI * 2, ph = Math.acos(rnd() * 0.95);
    starPos.push(Math.sin(ph) * Math.cos(th) * 4000, Math.cos(ph) * 4000, Math.sin(ph) * Math.sin(th) * 4000);
  }
  const starGeo = new THREE.BufferGeometry();
  starGeo.setAttribute('position', new THREE.Float32BufferAttribute(starPos, 3));
  const starMat = new THREE.PointsMaterial({ color: 0xffffff, size: 1.6, sizeAttenuation: false, transparent: true, fog: false, depthWrite: false });
  const stars = new THREE.Points(starGeo, starMat);
  scene.add(stars);

  // ---- lights ----
  const hemi = new THREE.HemisphereLight(0x1a2040, 0x1a1410, 0.6);
  scene.add(hemi);
  const sunLight = new THREE.DirectionalLight(0xffaa66, 0);
  sunLight.castShadow = true;
  sunLight.shadow.mapSize.set(2048, 2048);
  Object.assign(sunLight.shadow.camera, { left: -26, right: 26, top: 26, bottom: -26, near: 1, far: 220 });
  sunLight.shadow.bias = -0.0004;
  sunLight.shadow.normalBias = 0.02;
  scene.add(sunLight, sunLight.target);
  const moonLight = new THREE.DirectionalLight(0x7f90ff, 0.8);
  moonLight.position.set(-40, 50, 30);
  scene.add(moonLight);
  // soft warm fill from behind the camera so the backlit facades aren't pure silhouette
  const fillLight = new THREE.DirectionalLight(0xffd6b0, 0);
  fillLight.position.set(-70, 28, 20);
  scene.add(fillLight);

  // ---------------- temple pieces ----------------
  const stoneMat = createStoneMaterial();
  const lineMatBase = new THREE.LineBasicMaterial({
    color: new THREE.Color(2.4, 1.6, 0.7), transparent: true, opacity: 0,
    blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false,
  });
  const pieces: Piece[] = [];
  buildTemple((geoms, start) => {
    const g = mergeGeometries(geoms);
    geoms.forEach((x) => x.dispose());
    g.computeBoundingBox();
    const c = new THREE.Vector3(), size = new THREE.Vector3();
    g.boundingBox!.getCenter(c);
    g.boundingBox!.getSize(size);
    g.translate(-c.x, -c.y, -c.z);
    const mat = stoneMat.clone();
    mat.onBeforeCompile = stoneShader;
    mat.customProgramCacheKey = () => 'stone-relief';
    mat.emissive = new THREE.Color(0xffa040);
    mat.emissiveIntensity = 0;
    const mesh = new THREE.Mesh(g, mat);
    mesh.position.copy(c);
    mesh.castShadow = mesh.receiveShadow = true;
    mesh.visible = false;
    const edges = new THREE.LineSegments(new THREE.EdgesGeometry(g, 28), lineMatBase.clone());
    edges.position.copy(c);
    scene.add(mesh, edges);
    pieces.push({ mesh, edges, c, size, start, baseY: g.boundingBox!.min.y + c.y, landed: false });
  }, rnd);
  const TOTAL = pieces.length;

  // ---------------- landscape ----------------
  const updateTrees = addLandscape(scene, stoneMat, rnd);
  const water = addWater(scene, rnd);
  addLotus(scene, rnd);
  const updateWildlife = createWildlife(scene);
  const updateBoats = createBoats(scene);
  const updateAnimals = createAnimals(scene);
  const updateConstruction = createConstruction(scene, stoneMat);
  const updateArmy = createArmy(scene);

  // ---- dust when stones land ----
  const DUST = 900;
  const dustPos = new Float32Array(DUST * 3).fill(-999), dustVel = new Float32Array(DUST * 3), dustLife = new Float32Array(DUST);
  const dustGeo = new THREE.BufferGeometry();
  dustGeo.setAttribute('position', new THREE.BufferAttribute(dustPos, 3));
  scene.add(new THREE.Points(dustGeo, new THREE.PointsMaterial({
    color: 0xffd9a8, size: 0.12, transparent: true, opacity: 0.75, depthWrite: false, blending: THREE.AdditiveBlending,
  })));
  let dustIdx = 0;
  const puff = (p: Piece) => {
    const n = Math.min(26, (8 + p.size.x * p.size.z * 2) | 0);
    for (let i = 0; i < n; i++) {
      const k = dustIdx++ % DUST;
      dustPos[k * 3] = p.c.x + (Math.random() - 0.5) * p.size.x;
      dustPos[k * 3 + 1] = p.baseY + 0.05;
      dustPos[k * 3 + 2] = p.c.z + (Math.random() - 0.5) * p.size.z;
      const a = Math.random() * 6.28, sp = 0.6 + Math.random() * 1.4;
      dustVel[k * 3] = Math.cos(a) * sp;
      dustVel[k * 3 + 1] = 0.4 + Math.random() * 0.9;
      dustVel[k * 3 + 2] = Math.sin(a) * sp;
      dustLife[k] = 1.2 + Math.random();
    }
  };

  // ---- floating golden motes ----
  const MOTES = 260, motePos = new Float32Array(MOTES * 3);
  const moteSeed = Array.from({ length: MOTES }, () => [(rnd() * 2 - 1) * 16, rnd() * 9, (rnd() * 2 - 1) * 16, rnd() * 6.28]);
  const moteGeo = new THREE.BufferGeometry();
  moteGeo.setAttribute('position', new THREE.BufferAttribute(motePos, 3));
  const moteMat = new THREE.PointsMaterial({
    color: 0xffc070, size: 0.09, transparent: true, opacity: 0.8, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false,
  });
  scene.add(new THREE.Points(moteGeo, moteMat));

  // ---------------- post processing ----------------
  const composer = new EffectComposer(renderer);
  composer.addPass(new RenderPass(scene, camera));
  const bloom = new UnrealBloomPass(new THREE.Vector2(W(), H()), 0.22, 0.2, 2.6);
  composer.addPass(bloom);
  const grade = new ShaderPass({
    uniforms: { tDiffuse: { value: null }, warmth: { value: 0 }, sat: { value: 1.3 } },
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `uniform sampler2D tDiffuse; uniform float warmth; uniform float sat; varying vec2 vUv;
      void main(){
        vec4 c = texture2D(tDiffuse, vUv);
        float l = dot(c.rgb, vec3(0.2126, 0.7152, 0.0722));
        c.rgb = max(mix(vec3(l), c.rgb, sat), 0.0);
        // warm the horizon & scene, keep the upper sky clean blue
        float w = warmth * mix(1.0, 0.25, smoothstep(0.55, 1.0, vUv.y));
        c.rgb *= mix(vec3(1.0), vec3(1.22, 0.96, 0.74), w);
        vec2 d = vUv - 0.5; c.rgb *= 1.0 - dot(d, d) * 0.55;
        gl_FragColor = c;
      }`,
  });
  composer.addPass(grade);
  composer.addPass(new OutputPass());

  // ---------------- camera path: (azimuth, radius, height) ----------------
  const camKeys = new THREE.CatmullRomCurve3(
    [
      new THREE.Vector3(2.5, 48, 32),
      new THREE.Vector3(1.7, 36, 19),
      new THREE.Vector3(0.95, 31, 9),
      new THREE.Vector3(0.45, 31, 3.5),
      new THREE.Vector3(Math.atan2(9.9, 33.9), 31.0, 1.5),
    ],
    false,
    'centripetal',
  );
  const placeCamera = (u: number) => {
    const k = camKeys.getPoint(clamp(u));
    camera.position.set(-Math.cos(k.x) * k.y, k.z, Math.sin(k.x) * k.y);
  };

  // ---------------- animation ----------------
  const sunDir = new THREE.Vector3();
  const cSunLow = new THREE.Color(0xff6a2a), cSunHigh = new THREE.Color(0xfff0d8);
  const fogNight = new THREE.Color(0x0b0e1c), fogDawn = new THREE.Color(0xb57e70), fogDay = new THREE.Color(0xd6a88a);
  const hemiSkyN = new THREE.Color(0x1c2448), hemiSkyD = new THREE.Color(0xa8c0dc);
  const hemiGrN = new THREE.Color(0x14100c), hemiGrD = new THREE.Color(0x8a7458);
  const target = new THREE.Vector3();
  // sun rises behind the temple, slightly right of the central tower as seen from the final camera
  const SUN_H = new THREE.Vector2(33.9, -9.9).normalize().rotateAround(new THREE.Vector2(), THREE.MathUtils.degToRad(-10));

  let cinematicDone = false;
  // background mode aims a little lower so temple + sun sit in the top half, clear of page text
  const EMB_DROP = embedded ? 4.5 : 0;
  const pointer = { x: 0, y: 0 };
  let px = 0, py = 0;
  const onPointer = (e: PointerEvent) => {
    pointer.x = (e.clientX / window.innerWidth) * 2 - 1;
    pointer.y = (e.clientY / window.innerHeight) * 2 - 1;
  };
  if (embedded) window.addEventListener('pointermove', onPointer, { passive: true });
  const update = (t: number, dt: number) => {
    // ---- sun & atmosphere ----
    const elev = t < 21 ? lerp(-8, 0.5, t / 21) : lerp(0.5, 6, smooth((t - 21) / 15));
    const e = THREE.MathUtils.degToRad(elev);
    sunDir.set(SUN_H.x * Math.cos(e), Math.sin(e), SUN_H.y * Math.cos(e));
    su.sunPosition.value.copy(sunDir);
    water.material.uniforms.sunDirection.value.copy(sunDir);
    const day = smooth((elev + 6) / 13); // 0 night -> 1 morning
    renderer.toneMappingExposure = lerp(0.3, 0.36, day);
    grade.uniforms.warmth.value = smooth((elev + 5) / 6) * 0.9;
    grade.uniforms.sat.value = lerp(1.1, 1.35, day);
    starMat.opacity = clamp(1 - (elev + 7) / 6);
    stars.visible = starMat.opacity > 0.01;

    const sl = clamp((elev + 1.5) / 9);
    sunLight.intensity = 3.2 * sl;
    sunLight.color.copy(cSunLow).lerp(cSunHigh, clamp(elev / 14));
    sunLight.position.copy(sunDir).multiplyScalar(90);
    water.material.uniforms.sunColor.value.copy(sunLight.color).multiplyScalar(sl);
    moonLight.intensity = lerp(1.6, 0.25, day);
    hemi.color.copy(hemiSkyN).lerp(hemiSkyD, day);
    hemi.groundColor.copy(hemiGrN).lerp(hemiGrD, day);
    hemi.intensity = lerp(1.2, 2.6, day);
    fillLight.intensity = lerp(0.25, 1.5, day);
    if (day < 0.5) fog.color.copy(fogNight).lerp(fogDawn, day * 2);
    else fog.color.copy(fogDawn).lerp(fogDay, (day - 0.5) * 2);
    water.material.uniforms.time.value += dt * 0.45;
    updateWildlife(t, dt);
    updateBoats(t);
    updateAnimals(t, dt);
    updateConstruction(t, dt);
    updateArmy(t);
    updateTrees(day);

    // ---- construction ----
    let landed = 0;
    for (const p of pieces) {
      const k = (t - p.start) / DUR;
      const bp = clamp((t - 0.3 - p.baseY * 0.35) / 1.4);
      const fadeOut = 1 - clamp((t - p.start - DUR) / 0.9);
      const lo = 0.85 * bp * fadeOut * (0.85 + 0.15 * Math.sin(t * 4 + p.c.x));
      p.edges.material.opacity = lo;
      p.edges.visible = lo > 0.01;

      if (k <= 0) {
        p.mesh.visible = false;
        p.landed = false;
        continue;
      }
      p.mesh.visible = true;
      const ek = easeOutCubic(k);
      p.mesh.position.set(p.c.x, p.c.y + (1 - ek) * (3 + p.size.y * 2), p.c.z);
      p.mesh.rotation.y = (1 - ek) * 0.35;
      p.mesh.scale.setScalar(0.88 + 0.12 * ek);
      const glow = k < 1 ? 3.5 * k : 3.5 * Math.max(0, 1 - (t - p.start - DUR) / 1.4);
      p.mesh.material.emissiveIntensity = glow * (1 - day * 0.6);
      if (k >= 1) {
        landed++;
        if (!p.landed) {
          p.landed = true;
          if (t - p.start - DUR < 0.3) puff(p);
        }
      }
    }

    // ---- dust ----
    for (let i = 0; i < DUST; i++) {
      if (dustLife[i] <= 0) continue;
      dustLife[i] -= dt;
      dustVel[i * 3 + 1] -= dt * 0.6;
      for (let a = 0; a < 3; a++) {
        dustVel[i * 3 + a] *= 0.96;
        dustPos[i * 3 + a] += dustVel[i * 3 + a] * dt;
      }
      if (dustLife[i] <= 0) dustPos[i * 3 + 1] = -999;
    }
    dustGeo.attributes.position.needsUpdate = true;

    // ---- motes ----
    for (let i = 0; i < MOTES; i++) {
      const [x, y, z, ph] = moteSeed[i];
      motePos[i * 3] = x + Math.sin(t * 0.3 + ph) * 1.2;
      motePos[i * 3 + 1] = 0.5 + ((y + t * 0.25) % 9);
      motePos[i * 3 + 2] = z + Math.cos(t * 0.25 + ph) * 1.2;
    }
    moteGeo.attributes.position.needsUpdate = true;
    moteMat.opacity = 0.35 + 0.4 * (1 - day);

    // ---- camera ----
    if (t < T_END) {
      placeCamera(smooth(t / T_END) * 0.85 + (t / T_END) * 0.15);
      target.set(0, lerp(1.5, 3.2, smooth(t / 26)) - EMB_DROP * smooth(t / T_END), 0);
      camera.lookAt(target);
      controls.target.copy(target);
      controls.enabled = false;
      cinematicDone = false;
    } else if (!cinematicDone) {
      cinematicDone = true;
      placeCamera(1);
      controls.target.copy(TGT_END);
      controls.enabled = !embedded;
    }
    if (embedded && t >= T_END) {
      // slow breathing drift + pointer parallax around the final sunrise view
      px += (pointer.x - px) * Math.min(1, dt * 2);
      py += (pointer.y - py) * Math.min(1, dt * 2);
      const k = camKeys.getPoint(1);
      const az = k.x + Math.sin((t - T_END) * 0.05) * 0.04 - px * 0.05;
      camera.position.set(-Math.cos(az) * k.y, k.z + py * 0.6, Math.sin(az) * k.y);
      camera.lookAt(TGT_END.x, TGT_END.y - EMB_DROP, TGT_END.z);
    }
    if (controls.enabled) controls.update();

    // ---- custom sun: fixed in the sky (moves with the camera), deep orange low -> golden higher ----
    sunMesh.position.copy(camera.position).addScaledVector(sunDir, SUN_DIST);
    sunMesh.lookAt(camera.position);
    const warm = clamp(elev / 7);
    sunMat.uniforms.uColor.value.setRGB(1.0, lerp(0.34, 0.62, warm), lerp(0.08, 0.26, warm));
    sunMat.uniforms.uCore.value.setRGB(1.0, lerp(0.8, 0.96, warm), lerp(0.5, 0.78, warm));
    sunMat.uniforms.uIntensity.value = smooth((elev + 1.2) / 2.5) * lerp(0.9, 1.2, warm);
    sunMat.uniforms.uGlow.value = smooth((elev + 6) / 7) * lerp(0.75, 0.55, warm);
    sunMat.uniforms.uTime.value = t;

    // ---- HUD ----
    let si = 0;
    for (let i = 0; i < STAGES.length; i++) if (t >= STAGES[i][0]) si = i;
    onHud({
      stage: STAGES[si][1],
      pct: Math.round((landed / TOTAL) * 100),
      showHud: t <= 27,
      showTitle: t > 28,
      showHint: t > T_END,
    });
  };

  // ---------------- loop & controls ----------------
  let start = performance.now(), last = start, paused = false, pausedAt = 0, tOffset = startAt, raf = 0;
  let active = true;
  const frame = (now: number) => {
    if (!active) return;
    raf = requestAnimationFrame(frame);
    if (paused) {
      if (controls.enabled) controls.update();
      composer.render();
      return;
    }
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    update((now - start) / 1000 + tOffset, dt);
    composer.render();
  };

  const resize = () => {
    const w = W(), h = H();
    camera.aspect = w / h;
    camera.fov = w < h ? 58 : 40;
    camera.updateProjectionMatrix();
    renderer.setSize(w, h);
    composer.setSize(w, h);
  };
  window.addEventListener('resize', resize);
  resize();
  raf = requestAnimationFrame(frame);

  return {
    togglePause() {
      if (!paused) {
        paused = true;
        pausedAt = performance.now();
      } else {
        start += performance.now() - pausedAt;
        last = performance.now();
        paused = false;
      }
      return paused;
    },
    replay() {
      start = last = performance.now();
      tOffset = 0;
      dustLife.fill(0);
      dustPos.fill(-999);
      paused = false;
    },
    /** Stop rendering while off-screen; the animation clock is frozen meanwhile. */
    setActive(on: boolean) {
      if (on === active) return;
      active = on;
      if (on) {
        const now = performance.now();
        start += now - pausedAt;
        last = now;
        raf = requestAnimationFrame(frame);
      } else {
        pausedAt = performance.now();
        cancelAnimationFrame(raf);
      }
    },
    dispose() {
      cancelAnimationFrame(raf);
      window.removeEventListener('pointermove', onPointer);
      window.removeEventListener('resize', resize);
      controls.dispose();
      scene.traverse((o) => {
        const m = o as THREE.Mesh;
        m.geometry?.dispose();
        const mat = m.material as THREE.Material | THREE.Material[] | undefined;
        (Array.isArray(mat) ? mat : mat ? [mat] : []).forEach((x) => x.dispose());
      });
      composer.dispose();
      renderer.dispose();
      renderer.domElement.remove();
    },
  };
}

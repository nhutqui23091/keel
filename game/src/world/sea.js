// The sea: one far-reaching shader plane (deep teal far, bright teal near,
// turquoise on the shelf), an orange sun-glint path toward the low sun, and a
// foam ribbon built from the real shoreline of the island.
import * as THREE from '../../vendor/three.module.min.js';

const VERT = /* glsl */`
uniform float uTime;
uniform float uTide;
varying vec3 vW;
varying vec3 vN;
varying float vWave;

float wave(vec2 p) {
  return sin(p.x * 0.115 + uTime * 0.85) * 0.26
       + sin(p.y * 0.095 - uTime * 0.65) * 0.20
       + sin((p.x + p.y) * 0.062 + uTime * 0.48) * 0.14
       + sin(p.x * 0.31 - uTime * 1.5) * 0.045;
}
void main() {
  vec3 p = position;
  float h = wave(p.xz);
  p.y += h + uTide * sin(uTime * 3.4 + p.x * 0.18) * 0.22;
  float e = 0.9;
  float dx = wave(p.xz + vec2(e, 0.0)) - wave(p.xz - vec2(e, 0.0));
  float dz = wave(p.xz + vec2(0.0, e)) - wave(p.xz - vec2(0.0, e));
  vN = normalize(vec3(-dx / (2.0 * e), 1.0, -dz / (2.0 * e)));
  vWave = h;
  vec4 wp = modelMatrix * vec4(p, 1.0);
  vW = wp.xyz;
  gl_Position = projectionMatrix * viewMatrix * wp;
}`;

const FRAG = /* glsl */`
uniform float uTime;
uniform vec3 uDeep;
uniform vec3 uNear;
uniform vec3 uShallow;
uniform vec3 uGlint;
uniform vec3 uSunDir;
uniform vec3 uFogColor;
uniform float uFogDensity;
uniform float uSeaLevel;
varying vec3 vW;
varying vec3 vN;
varying float vWave;

float hash(vec2 p) {
  return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
}
void main() {
  vec3 n = normalize(vN);
  vec3 viewDir = normalize(cameraPosition - vW);
  float dIsl = length(vW.xz);
  float dist = length(vW.xz - cameraPosition.xz);

  // water body: turquoise shallows at the shore, bright teal near, deep far
  float shallowMix = 1.0 - smoothstep(18.0, 36.0, dIsl);
  float nearMix = 1.0 - smoothstep(28.0, 120.0, dIsl);
  vec3 col = mix(uDeep, uNear, nearMix);
  col = mix(col, uShallow, shallowMix * 0.88);

  // sky sheen on the swell, kept teal so the water never turns pink
  float fres = pow(1.0 - clamp(dot(n, viewDir), 0.0, 1.0), 4.0);
  col = mix(col, mix(uNear, uShallow, 0.45), fres * 0.34);

  // orange glint path: a wide sparkling lane from the viewer toward the sun
  vec2 toFrag = normalize(vW.xz - cameraPosition.xz);
  vec2 sunAz = normalize(uSunDir.xz);
  float toward = max(dot(toFrag, sunAz), 0.0);
  float path = pow(toward, 22.0);
  float reach = smoothstep(4.0, 28.0, dist) * (1.0 - smoothstep(190.0, 460.0, dist));
  float wob = 0.55 + 0.45 * sin(vW.x * 0.55 + uTime * 1.4) * sin(vW.z * 0.38 - uTime * 1.1);
  col = mix(col, uGlint, clamp(path * reach * (0.55 + 0.45 * wob), 0.0, 0.9));

  // specular + sparkles on the lane
  vec3 refl = reflect(-normalize(uSunDir), n);
  float spec = pow(max(dot(refl, viewDir), 0.0), 90.0);
  col += uGlint * spec * 1.6;
  vec2 cell = floor(vW.xz * 2.4 + vec2(uTime * 0.4, -uTime * 0.3));
  float spark = step(0.988, hash(cell)) * (0.5 + 0.5 * sin(uTime * 3.0 + hash(cell + 7.0) * 30.0));
  col += uGlint * spark * (0.30 + path * 1.9) * (0.4 + fres);

  // crests read without a normal map
  col += vec3(0.10, 0.26, 0.26) * smoothstep(0.16, 0.5, vWave) * 0.5;

  // thin foam lace just off the shoreline
  float lace = smoothstep(30.5, 26.5, dIsl) * smoothstep(21.0, 25.0, dIsl);
  float laceNoise = hash(floor(vW.xz * 3.0) + floor(uTime * 0.6));
  col = mix(col, vec3(0.94, 0.98, 1.0), lace * (0.25 + 0.45 * laceNoise));

  // clear near the island so the giant under the surface shows through
  float alpha = mix(0.62, 0.96, smoothstep(26.0, 72.0, dIsl));

  // warm haze only at the far horizon, where it meets the golden sky
  float fog = 1.0 - exp(-pow(uFogDensity * dist, 2.0));
  col = mix(col, uFogColor, clamp(fog, 0.0, 0.92));

  gl_FragColor = vec4(col, alpha);
}`;

function shorelineRibbon(world, seaLevel) {
  // for each degree, find the island's outer edge and build a two-vertex foam strip
  const steps = 180;
  const positions = [];
  const alphas = [];
  const inner = [];
  const outer = [];
  for (let i = 0; i <= steps; i++) {
    const a = (i / steps) * Math.PI * 2;
    let rim = 0;
    for (let r = 6; r < (world.radius || 28) + 4; r += 0.5) {
      const x = Math.round(Math.cos(a) * r);
      const z = Math.round(Math.sin(a) * r);
      const h = world.heights.get(`${x},${z}`);
      if (h != null && h > seaLevel + 0.4) rim = r;
    }
    if (rim === 0) rim = (world.radius || 28) - 2;
    const jitter = (Math.sin(i * 1.7) * 0.5 + Math.sin(i * 0.61) * 0.5) * 0.9;
    inner.push(new THREE.Vector3(Math.cos(a) * (rim + 0.15 + jitter), seaLevel + 0.06, Math.sin(a) * (rim + 0.15 + jitter)));
    outer.push(new THREE.Vector3(Math.cos(a) * (rim + 1.5 + jitter), seaLevel + 0.04, Math.sin(a) * (rim + 1.5 + jitter)));
  }
  for (let i = 0; i < steps; i++) {
    const a0 = inner[i], a1 = outer[i], b0 = inner[i + 1], b1 = outer[i + 1];
    positions.push(a0.x, a0.y, a0.z, a1.x, a1.y, a1.z, b1.x, b1.y, b1.z);
    positions.push(a0.x, a0.y, a0.z, b1.x, b1.y, b1.z, b0.x, b0.y, b0.z);
    alphas.push(0.40, 0.0, 0.0, 0.40, 0.0, 0.40);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('aAlpha', new THREE.Float32BufferAttribute(alphas, 1));
  const mat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide,
    uniforms: { uTime: { value: 0 }, uColor: { value: new THREE.Color(0xfff6e8) } },
    vertexShader: 'attribute float aAlpha; varying float vA; void main(){ vA = aAlpha; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
    fragmentShader: 'uniform float uTime; uniform vec3 uColor; varying float vA; void main(){ float s = 0.72 + 0.28 * sin(uTime * 2.2 + vA * 18.0); gl_FragColor = vec4(uColor, vA * s * 0.85); }',
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.frustumCulled = false;
  return mesh;
}

export function createSea({ scene, world, seaLevel = -2, islandRadius = 28 }) {
  const geo = new THREE.PlaneGeometry(1600, 1600, 160, 160);
  geo.rotateX(-Math.PI / 2);
  const mat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    toneMapped: false,
    uniforms: {
      uTime: { value: 0 },
      uTide: { value: 0 },
      uSeaLevel: { value: seaLevel },
      uDeep: { value: new THREE.Color(0x0E3B4F) },
      uNear: { value: new THREE.Color(0x1F7A84) },
      // stays true to the art bible: the ACES curve crushed the teal to navy
      uShallow: { value: new THREE.Color(0x4FD1C5) },
      uGlint: { value: new THREE.Color(0xFFA24A) },
      uSunDir: { value: new THREE.Vector3(0.886, 0.10, -0.463).normalize() },
      uFogColor: { value: new THREE.Color(0xF0A068) },
      uFogDensity: { value: 0.0026 },
    },
    vertexShader: VERT,
    fragmentShader: FRAG,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.y = seaLevel;
  mesh.frustumCulled = false;
  mesh.renderOrder = 1;
  scene.add(mesh);

  const foam = shorelineRibbon(world, seaLevel);
  foam.renderOrder = 2;
  scene.add(foam);

  return {
    mesh, material: mat, foam,
    get level() { return mesh.position.y; },
    setLevel(y) { mesh.position.y = y; },
    update(t, dt, { seaLevel: level, diving = false, underwater = false } = {}) {
      mat.uniforms.uTime.value = t;
      mat.uniforms.uTide.value = diving ? 1 : 0;
      if (level != null) mesh.position.y = level;
      foam.material.uniforms.uTime.value = t;
      foam.visible = !underwater;
      foam.position.y = 0;
    },
  };
}

export default createSea;

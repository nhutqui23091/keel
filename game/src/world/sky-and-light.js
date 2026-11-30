// Sky and light: a painted dome with a crisp horizon, deep violet overhead into
// warm orange and gold at the line, a low golden sun, drifting cloud slabs and a
// warm key light with a teal fill. Pink and rose live only above the horizon.
import * as THREE from '../../vendor/three.module.min.js';

const SUN_DIR = new THREE.Vector3(0.886, 0.10, -0.463).normalize();
const HORIZON = 256;

function skyTexture() {
  const c = document.createElement('canvas');
  c.width = 1024; c.height = 512;
  const x = c.getContext('2d');
  const g = x.createLinearGradient(0, 0, 0, 512);
  g.addColorStop(0.00, '#150F2B');
  g.addColorStop(0.16, '#211840');
  g.addColorStop(0.30, '#2A1F46');
  g.addColorStop(0.40, '#362A4E');
  g.addColorStop(0.455, '#573D52');
  g.addColorStop(0.478, '#AE5A45');
  g.addColorStop(0.492, '#EE8A4A');
  g.addColorStop(0.499, '#FFB45F');
  g.addColorStop(0.500, '#FFD08A');
  g.addColorStop(0.504, '#2E5560');
  g.addColorStop(0.62, '#0E3B4F');
  g.addColorStop(1.00, '#08222D');
  x.fillStyle = g; x.fillRect(0, 0, 1024, 512);

  // sun + halo, clipped so none of the warmth spills below the horizon
  x.save();
  x.beginPath(); x.rect(0, 0, 1024, HORIZON + 2); x.clip();
  const sx = 690, sy = 250;
  const halo = x.createRadialGradient(sx, sy, 0, sx, sy, 320);
  halo.addColorStop(0, 'rgba(255,240,196,0.95)');
  halo.addColorStop(0.06, 'rgba(255,226,160,0.78)');
  halo.addColorStop(0.20, 'rgba(255,170,110,0.32)');
  halo.addColorStop(0.52, 'rgba(255,140,100,0.10)');
  halo.addColorStop(1, 'rgba(255,120,90,0)');
  x.fillStyle = halo; x.fillRect(0, 0, 1024, HORIZON + 2);
  const disc = x.createRadialGradient(sx, sy, 0, sx, sy, 42);
  disc.addColorStop(0, '#FFFDF2');
  disc.addColorStop(0.55, '#FFEFC0');
  disc.addColorStop(1, 'rgba(255,220,150,0)');
  x.fillStyle = disc;
  x.beginPath(); x.arc(sx, sy, 42, 0, Math.PI * 2); x.fill();

  // thin warm stratus catching the last light
  for (let i = 0; i < 22; i++) {
    const y = 150 + Math.random() * 100;
    const w = 90 + Math.random() * 320;
    const h = 2 + Math.random() * 7;
    x.fillStyle = `rgba(255,${190 + Math.random() * 40 | 0},${165 + Math.random() * 45 | 0},${0.05 + Math.random() * 0.13})`;
    x.beginPath(); x.ellipse(Math.random() * 1024, y, w, h, 0, 0, Math.PI * 2); x.fill();
  }
  // stars high up
  for (let i = 0; i < 80; i++) {
    x.fillStyle = `rgba(255,255,255,${0.05 + Math.random() * 0.25})`;
    x.fillRect(Math.random() * 1024, Math.random() * 100, 1, 1);
  }
  x.restore();

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.magFilter = THREE.LinearFilter;
  return tex;
}

function sunTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const x = c.getContext('2d');
  const g = x.createRadialGradient(128, 128, 0, 128, 128, 128);
  g.addColorStop(0, 'rgba(255,253,240,1)');
  g.addColorStop(0.18, 'rgba(255,240,196,0.96)');
  g.addColorStop(0.34, 'rgba(255,198,124,0.5)');
  g.addColorStop(0.62, 'rgba(255,150,96,0.16)');
  g.addColorStop(1, 'rgba(255,120,90,0)');
  x.fillStyle = g; x.fillRect(0, 0, 256, 256);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function cloudTexture() {
  const c = document.createElement('canvas');
  c.width = 128; c.height = 64;
  const x = c.getContext('2d');
  x.clearRect(0, 0, 128, 64);
  for (let i = 0; i < 26; i++) {
    const cx = 16 + Math.random() * 96;
    const cy = 24 + Math.random() * 20;
    const r = 9 + Math.random() * 16;
    const g = x.createRadialGradient(cx, cy, 0, cx, cy, r);
    const warm = 236 + Math.random() * 19 | 0;
    g.addColorStop(0, `rgba(${warm},${208 + Math.random() * 24 | 0},${178},0.5)`);
    g.addColorStop(1, 'rgba(255,200,160,0)');
    x.fillStyle = g;
    x.beginPath(); x.arc(cx, cy, r, 0, Math.PI * 2); x.fill();
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export function createSkyAndLight(scene, renderer) {
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.32;
  renderer.outputColorSpace = THREE.SRGBColorSpace;

  // warm horizon haze; the sea shader fades into this same colour
  scene.fog = new THREE.FogExp2(0xF0A068, 0.0026);

  const domeMat = new THREE.MeshBasicMaterial({
    map: skyTexture(), side: THREE.BackSide, depthWrite: false, fog: false, toneMapped: false,
  });
  const dome = new THREE.Mesh(new THREE.SphereGeometry(260, 48, 32), domeMat);
  dome.frustumCulled = false;
  dome.renderOrder = -10;
  scene.add(dome);
  scene.background = null;

  const sunTex = sunTexture();
  const sunSprite = new THREE.Sprite(new THREE.SpriteMaterial({
    map: sunTex, blending: THREE.AdditiveBlending, depthWrite: false, depthTest: true,
    transparent: true, opacity: 0.9, fog: false, toneMapped: false,
  }));
  sunSprite.scale.set(110, 110, 1);
  scene.add(sunSprite);
  const sunCore = new THREE.Sprite(new THREE.SpriteMaterial({
    map: sunTex, blending: THREE.AdditiveBlending, depthWrite: false, depthTest: true,
    transparent: true, opacity: 1, fog: false, toneMapped: false,
  }));
  sunCore.scale.set(34, 34, 1);
  scene.add(sunCore);

  const key = new THREE.DirectionalLight(0xffd9a8, 2.8);
  key.position.copy(SUN_DIR).multiplyScalar(120);
  key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048);
  key.shadow.bias = -0.0004;
  key.shadow.normalBias = 0.035;
  const cam = key.shadow.camera;
  cam.near = 20; cam.far = 260; cam.left = -70; cam.right = 70; cam.top = 70; cam.bottom = -70;
  key.shadow.radius = 2.5;
  scene.add(key);
  scene.add(key.target);

  const fill = new THREE.HemisphereLight(0xa9cfe0, 0x2f5a5c, 1.55);
  scene.add(fill);

  // soft warm fill from the camera side so the island is not a black backlit lump,
  // and enough of it to hold detail in the shadow side at golden hour
  const front = new THREE.DirectionalLight(0xffc48c, 1.35);
  front.position.set(-40, 34, 90);
  scene.add(front);

  const rim = new THREE.DirectionalLight(0x6fd0ff, 0.55);
  rim.position.set(-70, 30, 90);
  scene.add(rim);

  // gold rim light from the sun side, grazing the island top and the leaves
  const sunRim = new THREE.DirectionalLight(0xffc27a, 0.7);
  sunRim.position.copy(SUN_DIR).multiplyScalar(90).add(new THREE.Vector3(0, 26, 0));
  scene.add(sunRim);

  // warm bounce from the water back onto the island's underside
  const bounce = new THREE.DirectionalLight(0xff9e5e, 0.5);
  bounce.position.set(10, -40, -30);
  scene.add(bounce);

  const cloudMat = new THREE.MeshBasicMaterial({
    map: cloudTexture(), transparent: true, opacity: 0.15, depthWrite: false, fog: false, toneMapped: false,
  });
  const clouds = [];
  const cloudGeo = new THREE.PlaneGeometry(58, 22);
  for (let i = 0; i < 7; i++) {
    const m = new THREE.Mesh(cloudGeo, cloudMat.clone());
    const a = (i / 10) * Math.PI * 2 + Math.random();
    const dist = 170 + Math.random() * 70;
    m.position.set(Math.cos(a) * dist, 56 + Math.random() * 48, Math.sin(a) * dist);
    m.lookAt(0, m.position.y * 0.6, 0);
    m.material.opacity = 0.22 + Math.random() * 0.3;
    m.scale.setScalar(0.8 + Math.random() * 0.7);
    m.userData.spin = (0.004 + Math.random() * 0.006) * (Math.random() < 0.5 ? -1 : 1);
    m.userData.radius = dist;
    m.userData.angle = a;
    scene.add(m);
    clouds.push(m);
  }

  const sunPos = new THREE.Vector3();
  return {
    dome, key, fill, rim, sunSprite,
    sunDir: SUN_DIR.clone(),
    update(dt, t, camera) {
      dome.position.copy(camera.position);
      sunPos.copy(SUN_DIR).multiplyScalar(230).add(camera.position);
      sunSprite.position.copy(sunPos);
      sunCore.position.copy(sunPos);
      for (const c of clouds) {
        c.userData.angle += dt * c.userData.spin;
        const a = c.userData.angle;
        c.position.x = Math.cos(a) * c.userData.radius;
        c.position.z = Math.sin(a) * c.userData.radius;
        c.lookAt(0, c.position.y * 0.5, 0);
      }
      key.position.copy(SUN_DIR).multiplyScalar(110);
      key.target.position.set(0, 4, 0);
      key.target.updateMatrixWorld();
    },
  };
}

export default createSkyAndLight;

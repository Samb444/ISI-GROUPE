(() => {
'use strict';

const DATA = window.ISI_DATA;
const POLES = DATA.POLES, FORMATIONS = DATA.FORMATIONS;
const $ = s => document.querySelector(s);
const poleById = id => POLES.find(p => p.id === id);

const POLE_COLOR = { informatique: 0x4a6fd8, gestion: 0xc98a4b, commerce: 0x4fa36b, reseaux: 0xb24d86 };
const NAVY = 0x14213d, ORANGE = 0xf28c28, CREAM = 0xf6f2e9;
const hex = n => '#' + n.toString(16).padStart(6, '0');
const SERIF = '"Cormorant Garamond", Georgia, serif';
const SANS = 'Inter, system-ui, sans-serif';

function fail() { $('#loader').classList.add('hide'); $('#nogl').hidden = false; }
if (!window.THREE) { fail(); return; }

let renderer;
try {
  renderer = new THREE.WebGLRenderer({ canvas: $('#scene'), antialias: true, powerPreference: 'high-performance' });
} catch (e) { fail(); return; }

/* On attend les polices (utilisées dans les textures canvas) */
let started = false;
function boot() { if (started) return; started = true; init(); }
const fontsReady = (document.fonts && document.fonts.load)
  ? Promise.all([document.fonts.load('600 64px "Cormorant Garamond"'), document.fonts.load('400 32px Inter')])
  : Promise.resolve();
fontsReady.then(boot, boot);
setTimeout(boot, 2000);

function init() {
  const canvas = renderer.domElement;
  const SPEED = matchMedia('(prefers-reduced-motion: reduce)').matches ? 0.3 : 1;

  /* ================= Scène, caméra, lumières ================= */
  const scene = new THREE.Scene();
  const SKY = 0xcfe6f5;
  scene.background = new THREE.Color(SKY);
  scene.fog = new THREE.Fog(SKY, 110, 380);

  const camera = new THREE.PerspectiveCamera(50, 1, 0.1, 700);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  scene.add(new THREE.HemisphereLight(0xffffff, 0xd9c9a3, 0.8));
  const sun = new THREE.DirectionalLight(0xfff1d6, 0.9);
  sun.position.set(60, 90, 50);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -85, right: 85, top: 85, bottom: -85, near: 10, far: 280 });
  sun.shadow.camera.updateProjectionMatrix();
  scene.add(sun);

  /* ================= Utilitaires ================= */
  function mulberry32(a) {
    return function () {
      let t = a += 0x6D2B79F5;
      t = Math.imul(t ^ t >>> 15, t | 1);
      t ^= t + Math.imul(t ^ t >>> 7, t | 61);
      return ((t ^ t >>> 14) >>> 0) / 4294967296;
    };
  }
  const rnd = mulberry32(2026);

  const mat = (color, o) => new THREE.MeshStandardMaterial(Object.assign({ color, roughness: 0.85, metalness: 0.02 }, o));
  const boxGeo = (w, h, d) => new THREE.BoxGeometry(w, h, d);

  function mesh(geo, material, x, y, z, parent, cast, recv) {
    const m = new THREE.Mesh(geo, material);
    m.position.set(x || 0, y || 0, z || 0);
    m.castShadow = cast !== false;
    m.receiveShadow = recv !== false;
    (parent || scene).add(m);
    return m;
  }
  function ground(w, d, color, x, y, z, parent, extra) {
    const g = new THREE.PlaneGeometry(w, d);
    g.rotateX(-Math.PI / 2);
    return mesh(g, mat(color, Object.assign({ roughness: 0.95 }, extra)), x, y, z, parent, false, true);
  }
  function canvasTex(w, h, draw) {
    const c = document.createElement('canvas');
    c.width = w; c.height = h;
    const g = c.getContext('2d');
    draw(g, w, h);
    const t = new THREE.CanvasTexture(c);
    t.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
    return t;
  }
  function wrapText(g, text, x, y, maxW, lh) {
    const words = text.split(' ');
    let line = '';
    for (const w of words) {
      const test = line ? line + ' ' + w : w;
      if (g.measureText(test).width > maxW && line) { g.fillText(line, x, y); line = w; y += lh; }
      else line = test;
    }
    if (line) { g.fillText(line, x, y); y += lh; }
    return y;
  }

  /* ================= Interactions : registre ================= */
  const clickables = [];
  const hoverSet = new Set();
  function addClickable(objs, actions, hoverObj) {
    objs.forEach(o => {
      o.userData.actions = Object.assign(o.userData.actions || {}, actions);
      o.userData.hoverObj = hoverObj || null;
      clickables.push(o);
    });
    if (hoverObj && !hoverObj.userData.s0) {
      hoverObj.userData.s0 = hoverObj.scale.clone();
      hoverSet.add(hoverObj);
    }
  }

  /* ================= Monde : océan, île ================= */
  const oceanGeo = new THREE.PlaneGeometry(700, 700, 80, 80);
  oceanGeo.rotateX(-Math.PI / 2);
  const oceanPos = oceanGeo.attributes.position;
  const ox = new Float32Array(oceanPos.count), oz = new Float32Array(oceanPos.count);
  for (let i = 0; i < oceanPos.count; i++) { ox[i] = oceanPos.getX(i); oz[i] = oceanPos.getZ(i); }
  mesh(oceanGeo, mat(0x2f8fbf, { roughness: 0.35, metalness: 0.15, flatShading: true }), 0, -1.5, 0, scene, false, true);

  mesh(new THREE.CylinderGeometry(75, 79, 3, 72), mat(0xe8d7a9), 0, -1.5, 0, scene, false, true);
  mesh(new THREE.CylinderGeometry(83, 86, 1.2, 72), mat(0xf4e9c8), 0, -1.1, 0, scene, false, true);

  const CAMPUS = new THREE.Vector3(26, 0, -14);
  const ROAD_Z = CAMPUS.z + 27;

  /* Quartiers */
  const palette = [0xf3ead8, 0xe9cfa6, 0xd9a37a, 0xc9775a, 0xf7f3ea, 0xa9bfd0, 0xe2d3b8];
  for (let i = 0; i < 90; i++) {
    const a = rnd() * Math.PI * 2, r = 8 + Math.sqrt(rnd()) * 58;
    const x = Math.cos(a) * r, z = Math.sin(a) * r;
    if (Math.hypot(x - CAMPUS.x, z - CAMPUS.z) < 32) continue;
    if (Math.abs(z - ROAD_Z) < 7) continue;
    const w = 3 + rnd() * 4, d = 3 + rnd() * 4, h = 2.5 + Math.pow(rnd(), 2) * (x < 0 ? 16 : 8);
    const b = mesh(boxGeo(w, h, d), mat(palette[Math.floor(rnd() * palette.length)]), x, h / 2, z);
    b.rotation.y = (rnd() - 0.5) * 0.5;
    const roof = mesh(boxGeo(w + 0.3, 0.25, d + 0.3), mat(0xb8ae9c), x, h + 0.12, z);
    roof.rotation.y = b.rotation.y;
  }

  /* Route, trottoirs, voitures */
  ground(170, 8, 0x3a3d42, 0, 0.05, ROAD_Z, scene);
  ground(170, 1.6, 0xd8d2c4, 0, 0.045, ROAD_Z - 5, scene);
  ground(170, 1.6, 0xd8d2c4, 0, 0.045, ROAD_Z + 5, scene);
  const dashGeo = boxGeo(2.2, 0.02, 0.25), dashMat = mat(0xffffff);
  for (let i = 0; i < 28; i++) mesh(dashGeo, dashMat, -80 + i * 6, 0.07, ROAD_Z, scene, false, false);

  function makeCar(color) {
    const g = new THREE.Group();
    mesh(boxGeo(3.2, 0.8, 1.6), mat(color, { roughness: 0.35, metalness: 0.4 }), 0, 0.65, 0, g);
    mesh(boxGeo(1.7, 0.65, 1.4), mat(0xdfe8f0, { roughness: 0.2, metalness: 0.5 }), -0.15, 1.3, 0, g);
    [[-1, 0.8], [1, 0.8], [-1, -0.8], [1, -0.8]].forEach(([x, z]) => {
      const w = mesh(new THREE.CylinderGeometry(0.35, 0.35, 0.3, 14), mat(0x111111), x, 0.35, z, g);
      w.rotation.x = Math.PI / 2;
    });
    scene.add(g);
    return g;
  }
  const cars = [
    { m: makeCar(0xe74c3c), x: -60, v: 9, lane: -1.6 },
    { m: makeCar(0xf1c40f), x: 20, v: 7, lane: -1.6 },
    { m: makeCar(0x3498db), x: 50, v: -8, lane: 1.6 },
    { m: makeCar(0xffffff), x: -30, v: -10, lane: 1.6 }
  ];
  cars.forEach(c => { c.m.rotation.y = c.v < 0 ? Math.PI : 0; });

  /* Palmiers et baobabs */
  function palm(x, z, h, s) {
    const g = new THREE.Group();
    g.position.set(x, 0, z);
    const trunk = mesh(new THREE.CylinderGeometry(0.18 * s, 0.3 * s, h, 8), mat(0x8a6a45), 0, h / 2, 0, g);
    trunk.rotation.z = 0.1;
    const crown = new THREE.Group();
    crown.position.set(0, h, 0);
    g.add(crown);
    for (let i = 0; i < 8; i++) {
      const pivot = new THREE.Group();
      pivot.rotation.y = (i / 8) * Math.PI * 2;
      pivot.rotation.z = 1.15;
      const f = mesh(new THREE.ConeGeometry(0.55 * s, 3.6 * s, 4), mat(0x3f8f4a), 0, 1.8 * s, 0, pivot);
      f.scale.z = 0.22;
      crown.add(pivot);
    }
    scene.add(g);
  }
  function baobab(x, z, s) {
    const g = new THREE.Group();
    g.position.set(x, 0, z);
    mesh(new THREE.CylinderGeometry(1.7 * s, 2.5 * s, 6 * s, 14), mat(0x8c7355), 0, 3 * s, 0, g);
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const br = mesh(new THREE.CylinderGeometry(0.25 * s, 0.4 * s, 3.2 * s, 6), mat(0x8c7355), Math.cos(a) * 1.4 * s, 7 * s, Math.sin(a) * 1.4 * s, g);
      br.rotation.z = Math.cos(a) * 0.5; br.rotation.x = Math.sin(a) * 0.5;
    }
    const leaf = mat(0x5f9a4a, { flatShading: true });
    [[0, 9.2, 0, 3], [-2.2, 8.4, 1, 2.2], [2.3, 8.6, -1, 2.3], [0.5, 8.4, 2.4, 2], [-0.6, 8.6, -2.4, 2.1]].forEach(([px, py, pz, r]) => {
      const c = mesh(new THREE.SphereGeometry(r * s, 10, 8), leaf, px * s, py * s, pz * s, g);
      c.scale.y = 0.7;
    });
    scene.add(g);
  }
  [[-18, 14], [-18, 20], [18, 14], [18, 20], [-22, 2], [22, 2], [-22, -8], [22, -8], [-12, -16], [12, -16]]
    .forEach(([x, z], i) => palm(CAMPUS.x + x, CAMPUS.z + z, 5.5 + (i % 3) * 0.8, 1));
  baobab(CAMPUS.x - 32, CAMPUS.z - 6, 1);
  baobab(CAMPUS.x + 36, CAMPUS.z - 2, 1.2);

  /* Nuages */
  const clouds = [];
  for (let i = 0; i < 7; i++) {
    const g = new THREE.Group();
    const n = 3 + Math.floor(rnd() * 3);
    for (let k = 0; k < n; k++) {
      const s = mesh(new THREE.SphereGeometry(4 + rnd() * 4, 12, 10),
        mat(0xffffff, { roughness: 1, transparent: true, opacity: 0.55 }),
        k * 5 - n * 2.5, rnd() * 2, rnd() * 3 - 1.5, g, false, false);
      s.scale.y = 0.55;
    }
    g.position.set(rnd() * 260 - 130, 38 + rnd() * 12, rnd() * 200 - 110);
    scene.add(g);
    clouds.push(g);
  }

  /* ================= Campus (bâtiment) ================= */
  const campus = new THREE.Group();
  campus.position.copy(CAMPUS);
  scene.add(campus);

  const W = 30, D = 22, H = 9, T = 0.6, DOOR_W = 5.6, DOOR_H = 6;
  const wallMat = mat(CREAM, { roughness: 0.9 });
  const navyMat = mat(NAVY, { roughness: 0.6 });
  const orangeMat = mat(ORANGE, { roughness: 0.5 });
  const shell = [];

  /* Pelouse, parvis, socle */
  ground(60, 52, 0xbcd29a, 0, 0.02, 5, campus);
  ground(36, 11, 0xe8e1d0, 0, 0.04, 17.5, campus);
  mesh(boxGeo(W + 3, 0.5, D + 3), mat(0xd9d3c4), 0, -0.19, 0, campus, false, true);

  /* Murs */
  const wall = (w, h, d, x, y, z) => { const m = mesh(boxGeo(w, h, d), wallMat, x, y, z, campus); shell.push(m); return m; };
  wall(W, H, T, 0, H / 2, -D / 2);
  wall(T, H, D, -W / 2, H / 2, 0);
  wall(T, H, D, W / 2, H / 2, 0);
  const sideW = (W - DOOR_W) / 2;
  wall(sideW, H, T, -(DOOR_W / 2 + sideW / 2), H / 2, D / 2);
  wall(sideW, H, T, (DOOR_W / 2 + sideW / 2), H / 2, D / 2);
  wall(DOOR_W, H - DOOR_H, T, 0, DOOR_H + (H - DOOR_H) / 2, D / 2);

  /* Toit */
  shell.push(mesh(boxGeo(W + 2, 0.7, D + 2), navyMat, 0, H + 0.35, 0, campus));

  /* Façade : colonnes, bandeau, enseigne, auvent */
  const FZ = D / 2 + T / 2;
  [-W / 2, W / 2, -(DOOR_W / 2 + 0.45), DOOR_W / 2 + 0.45].forEach(x => {
    shell.push(mesh(boxGeo(0.9, H, 0.5), navyMat, x, H / 2, FZ + 0.15, campus));
  });
  shell.push(mesh(boxGeo(W + 0.2, 0.25, 0.4), orangeMat, 0, H - 0.2, FZ + 0.12, campus));

  const signTex = canvasTex(1100, 180, (g, w, h) => {
    g.fillStyle = hex(NAVY); g.fillRect(0, 0, w, h);
    g.fillStyle = hex(ORANGE); g.fillRect(0, h - 10, w, 10);
    g.fillStyle = '#fff'; g.textBaseline = 'middle'; g.textAlign = 'center';
    g.font = '600 96px ' + SERIF;
    g.fillText('GROUPE ISI', w / 2, h / 2 - 6);
  });
  mesh(new THREE.PlaneGeometry(11, 1.8), new THREE.MeshBasicMaterial({ map: signTex }), 0, 7.65, FZ + 0.04, campus, false, false);

  mesh(boxGeo(9, 0.25, 3.6), navyMat, 0, 6.45, FZ + 1.9, campus);
  mesh(boxGeo(9, 0.06, 3.6), orangeMat, 0, 6.6, FZ + 1.9, campus, false, false);
  [-4.1, 4.1].forEach(x => mesh(new THREE.CylinderGeometry(0.08, 0.08, 6.4, 10), mat(0xcfd3da, { metalness: 0.8, roughness: 0.3 }), x, 3.2, FZ + 3.5, campus));

  /* Fenêtres (dehors et dedans) */
  const glassTex = canvasTex(128, 256, (g, w, h) => {
    const gr = g.createLinearGradient(0, 0, 0, h);
    gr.addColorStop(0, '#8fbfe3'); gr.addColorStop(1, '#1c3557');
    g.fillStyle = gr; g.fillRect(0, 0, w, h);
    g.fillStyle = 'rgba(255,255,255,.18)';
    g.beginPath(); g.moveTo(0, h * 0.25); g.lineTo(w, 0); g.lineTo(w, h * 0.12); g.lineTo(0, h * 0.45); g.fill();
  });
  const glassMat = mat(0xffffff, { map: glassTex, roughness: 0.15, metalness: 0.3 });
  const winGeo = new THREE.PlaneGeometry(2.4, 3.2);
  [-12.2, -8.6, -5.0, 5.0, 8.6, 12.2].forEach(x => {
    mesh(winGeo, glassMat, x, 3.0, FZ + 0.03, campus, false, false);
    const inner = mesh(winGeo, glassMat, x, 3.0, D / 2 - T / 2 - 0.03, campus, false, false);
    inner.rotation.y = Math.PI;
  });

  /* Portes vitrées */
  const doorMat = mat(0x16345c, { roughness: 0.2, metalness: 0.6, emissive: 0x08182d });
  function makeDoor(side) {
    const pivot = new THREE.Group();
    pivot.position.set(side * DOOR_W / 2, 0, D / 2);
    const dw = DOOR_W / 2;
    const leaf = mesh(boxGeo(dw - 0.05, DOOR_H, 0.16), doorMat, -side * dw / 2, DOOR_H / 2, 0, pivot);
    mesh(boxGeo(0.08, 1.6, 0.12), mat(0xcfd3da, { metalness: 0.9, roughness: 0.2 }), -side * (dw - 0.3), 3, 0.14, pivot);
    campus.add(pivot);
    shell.push(leaf);
    return pivot;
  }
  const doorL = makeDoor(-1), doorR = makeDoor(1);

  /* Drapeaux */
  const flagTex = canvasTex(256, 150, (g, w, h) => {
    g.fillStyle = hex(NAVY); g.fillRect(0, 0, w, h);
    g.fillStyle = hex(ORANGE); g.fillRect(0, h - 22, w, 22);
    g.fillStyle = '#fff'; g.font = '600 70px ' + SERIF; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText('ISI', w / 2, h / 2 - 8);
  });
  const flags = [];
  [-13, 13].forEach(x => {
    mesh(new THREE.CylinderGeometry(0.08, 0.08, 8, 8), mat(0xcfd3da, { metalness: 0.8 }), x, 4, 17.5, campus);
    const pivot = new THREE.Group();
    pivot.position.set(x, 7.2, 17.5);
    campus.add(pivot);
    mesh(new THREE.PlaneGeometry(2.2, 1.3), new THREE.MeshBasicMaterial({ map: flagTex, side: THREE.DoubleSide }), 1.1, 0, 0, pivot, false, false);
    flags.push(pivot);
  });

  /* ================= Intérieur ================= */
  const floorTex = canvasTex(256, 256, (g, w, h) => {
    g.fillStyle = '#ece8df'; g.fillRect(0, 0, w, h);
    g.strokeStyle = '#d6d0c3'; g.lineWidth = 3; g.strokeRect(0, 0, w, h);
  });
  floorTex.wrapS = floorTex.wrapT = THREE.RepeatWrapping;
  floorTex.repeat.set((W - T) / 3, (D - T) / 3);
  const floor = new THREE.PlaneGeometry(W - T, D - T); floor.rotateX(-Math.PI / 2);
  mesh(floor, mat(0xffffff, { map: floorTex, roughness: 0.28, metalness: 0.1 }), 0, 0.07, 0, campus, false, true);

  const ceil = new THREE.PlaneGeometry(W - T, D - T); ceil.rotateX(Math.PI / 2);
  mesh(ceil, mat(0xfaf8f2, { emissive: 0xfff8ea, emissiveIntensity: 0.35 }), 0, H - 0.01, 0, campus, false, false);
  [-6, 0, 6].forEach(z => mesh(boxGeo(W - 8, 0.06, 0.5), new THREE.MeshBasicMaterial({ color: 0xffffff }), 0, H - 0.05, z, campus, false, false));

  const il1 = new THREE.PointLight(0xfff4e0, 0.8, 40, 2); il1.position.set(0, 7.5, 2); campus.add(il1);
  const il2 = new THREE.PointLight(0xfff4e0, 0.7, 40, 2); il2.position.set(0, 7.5, -7); campus.add(il2);

  /* Tapis d'accueil */
  ground(4.4, 19, 0x1b2a4a, 0, 0.09, 1.2, campus);
  [-2.3, 2.3].forEach(x => ground(0.12, 19, ORANGE, x, 0.095, 1.2, campus));

  /* Bannière du fond */
  const bannerTex = canvasTex(1400, 380, (g, w, h) => {
    const gr = g.createLinearGradient(0, 0, w, 0);
    gr.addColorStop(0, hex(NAVY)); gr.addColorStop(1, '#27406f');
    g.fillStyle = gr; g.fillRect(0, 0, w, h);
    g.fillStyle = hex(ORANGE); g.fillRect(0, h - 14, w, 14);
    g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.font = '600 150px ' + SERIF; g.fillText('GROUPE ISI', w / 2, h / 2 - 30);
    g.font = '400 38px ' + SANS; g.fillStyle = 'rgba(255,255,255,.85)';
    g.fillText('FORMER LES TALENTS DE DEMAIN', w / 2, h / 2 + 90);
  });
  mesh(new THREE.PlaneGeometry(16, 4.34), new THREE.MeshBasicMaterial({ map: bannerTex }), 0, 5.2, -D / 2 + T / 2 + 0.03, campus, false, false);

  /* Piédestaux = pôles */
  const spots = [[-6.5, -2.5], [-2.4, -5.8], [2.4, -5.8], [6.5, -2.5]];
  const shapeGeos = [
    new THREE.OctahedronGeometry(1, 0), new THREE.IcosahedronGeometry(1, 0),
    new THREE.TorusKnotGeometry(0.7, 0.25, 96, 12), new THREE.DodecahedronGeometry(1, 0)
  ];
  const floaters = [];
  POLES.forEach((p, i) => {
    const col = POLE_COLOR[p.id];
    const g = new THREE.Group();
    g.position.set(spots[i][0], 0.07, spots[i][1]);
    campus.add(g);

    const base = mesh(new THREE.CylinderGeometry(1.5, 1.75, 1.1, 40), mat(0xf4f1ea, { roughness: 0.4 }), 0, 0.55, 0, g);
    const ring = mesh(new THREE.TorusGeometry(1.52, 0.07, 12, 48), new THREE.MeshBasicMaterial({ color: col }), 0, 1.1, 0, g, false, false);
    ring.rotation.x = Math.PI / 2;
    const shape = mesh(shapeGeos[i % 4], mat(col, { roughness: 0.25, metalness: 0.35, emissive: col, emissiveIntensity: 0.35 }), 0, 3.1, 0, g);
    shape.scale.setScalar(0.95);
    const wire = new THREE.Mesh(shapeGeos[i % 4], new THREE.MeshBasicMaterial({ color: 0xffffff, wireframe: true, transparent: true, opacity: 0.35 }));
    wire.scale.setScalar(1.12);
    shape.add(wire);
    const light = new THREE.PointLight(col, 0.9, 9, 2); light.position.set(0, 2.6, 0); g.add(light);

    const tex = canvasTex(1024, 256, (c, w, h) => {
      c.fillStyle = 'rgba(20,33,61,.9)';
      c.beginPath(); c.moveTo(40, 0); c.lineTo(w - 40, 0); c.quadraticCurveTo(w, 0, w, 40); c.lineTo(w, h - 40);
      c.quadraticCurveTo(w, h, w - 40, h); c.lineTo(40, h); c.quadraticCurveTo(0, h, 0, h - 40); c.lineTo(0, 40); c.quadraticCurveTo(0, 0, 40, 0); c.fill();
      c.fillStyle = hex(col); c.fillRect(0, h - 12, w, 12);
      c.fillStyle = '#fff'; c.textAlign = 'center'; c.textBaseline = 'middle';
      c.font = '600 92px ' + SERIF; c.fillText(p.nom, w / 2, h / 2 - 28);
      c.font = '400 34px ' + SANS; c.fillStyle = 'rgba(255,255,255,.8)'; c.fillText(p.sous, w / 2, h / 2 + 52);
    });
    const label = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false }));
    label.scale.set(5.2, 1.3, 1);
    label.position.set(0, 5.2, 0);
    g.add(label);

    addClickable([base, shape, label], { 2: () => openPanel(p.id) }, g);
    floaters.push({ shape, phase: i * 1.3 });
  });

  /* Affiches = formations */
  const POSTER_Z = [-8, -4, 0, 4];
  FORMATIONS.forEach((f, i) => {
    const left = i < 4, idx = i % 4;
    const col = POLE_COLOR[f.pole];
    const tex = canvasTex(512, 680, (g, w, h) => {
      const gr = g.createLinearGradient(0, 0, 0, h);
      gr.addColorStop(0, hex(col)); gr.addColorStop(1, hex(NAVY));
      g.fillStyle = gr; g.fillRect(0, 0, w, h);
      g.fillStyle = 'rgba(255,255,255,.14)'; g.beginPath(); g.arc(w * 0.85, h * 0.12, 150, 0, Math.PI * 2); g.fill();
      g.textBaseline = 'top'; g.textAlign = 'left';
      g.fillStyle = '#fff'; g.font = '500 26px ' + SANS; g.fillText(poleById(f.pole).nom, 44, 54);
      g.fillStyle = hex(ORANGE); g.fillRect(44, 102, 70, 4);
      const size = f.nom.length > 34 ? 44 : 62;
      g.fillStyle = '#fff'; g.font = '600 ' + size + 'px ' + SERIF;
      const yEnd = wrapText(g, f.nom, 44, 140, w - 88, size * 1.12);
      g.font = '400 24px ' + SANS; g.fillStyle = 'rgba(255,255,255,.82)';
      const desc = f.desc.length > 95 ? f.desc.slice(0, 92) + '…' : f.desc;
      wrapText(g, desc, 44, Math.max(yEnd + 20, 340), w - 88, 34);
      g.font = '500 26px ' + SANS; g.fillStyle = '#fff'; g.fillText(f.niveau + ' · ' + f.duree, 44, h - 70);
    });
    const pg = new THREE.Group();
    pg.position.set((left ? -1 : 1) * (W / 2 - T / 2 - 0.1), 4.3, POSTER_Z[idx]);
    pg.rotation.y = left ? Math.PI / 2 : -Math.PI / 2;
    campus.add(pg);
    const frame = mesh(boxGeo(4.3, 5.6, 0.12), navyMat, 0, 0, -0.05, pg, false, false);
    const plane = mesh(new THREE.PlaneGeometry(4, 5.3), mat(0xffffff, { map: tex, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: 0.3, roughness: 0.6 }), 0, 0, 0.03, pg, false, false);
    addClickable([frame, plane], { 2: () => openPanel(f.pole, f.id) }, pg);
  });

  /* Accueil + plantes */
  const desk = new THREE.Group();
  desk.position.set(-9.5, 0.07, 7.6);
  campus.add(desk);
  mesh(boxGeo(5, 1.15, 1.7), navyMat, 0, 0.575, 0, desk);
  mesh(boxGeo(5.3, 0.12, 2), mat(CREAM, { roughness: 0.4 }), 0, 1.21, 0, desk);
  const deskTex = canvasTex(512, 128, (g, w, h) => {
    g.fillStyle = hex(NAVY); g.fillRect(0, 0, w, h);
    g.fillStyle = '#fff'; g.font = '500 54px ' + SANS; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText('ACCUEIL', w / 2, h / 2);
  });
  const deskSign = mesh(new THREE.PlaneGeometry(2.4, 0.6), new THREE.MeshBasicMaterial({ map: deskTex }), 2.52, 0.6, 0, desk, false, false);
  deskSign.rotation.y = Math.PI / 2;

  function plant(x, z, s) {
    const g = new THREE.Group();
    g.position.set(x, 0.07, z);
    mesh(new THREE.CylinderGeometry(0.5 * s, 0.38 * s, 0.8 * s, 16), mat(0xf2eee6, { roughness: 0.5 }), 0, 0.4 * s, 0, g);
    for (let k = 0; k < 6; k++) {
      const l = mesh(new THREE.SphereGeometry(0.45 * s, 10, 8), mat(0x3f8f4a), (rnd() - 0.5) * 0.6 * s, (1.0 + rnd() * 1.1) * s, (rnd() - 0.5) * 0.6 * s, g);
      l.scale.set(1, 1.3, 1);
    }
    campus.add(g);
  }
  [[-13.4, -9.6], [13.4, -9.6], [-13.4, 9.6], [13.4, 9.6], [-1.2, 9.8], [1.2, 9.8]].forEach(([x, z]) => plant(x, z, 1.1));

  /* Les murs du bâtiment sont cliquables depuis la ville et le quartier */
  addClickable(shell, { 0: toCampus, 1: enter }, null);

  /* ================= Repère (pin) sur l'île ================= */
  const pin = new THREE.Group();
  pin.position.set(CAMPUS.x, 0, CAMPUS.z);
  scene.add(pin);
  const pinHead = new THREE.Group();
  pinHead.position.y = 14;
  pin.add(pinHead);
  const pinMat = mat(ORANGE, { emissive: ORANGE, emissiveIntensity: 0.5, roughness: 0.4 });
  const cone = mesh(new THREE.ConeGeometry(2.4, 6, 24), pinMat, 0, 3, 0, pinHead, false, false);
  cone.rotation.x = Math.PI;
  const ball = mesh(new THREE.SphereGeometry(2.6, 24, 16), pinMat, 0, 6.8, 0, pinHead, false, false);
  const dot = mesh(new THREE.SphereGeometry(1, 16, 12), mat(0xffffff), 0, 6.8, 0, pinHead, false, false);
  const hit = mesh(new THREE.SphereGeometry(6, 12, 10), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false }), 0, 5, 0, pinHead, false, false);
  mesh(new THREE.CylinderGeometry(0.15, 0.15, 14, 8), new THREE.MeshBasicMaterial({ color: ORANGE, transparent: true, opacity: 0.4 }), 0, 7, 0, pin, false, false);
  const ringG = new THREE.RingGeometry(21, 21.7, 72); ringG.rotateX(-Math.PI / 2);
  const pulse = mesh(ringG, new THREE.MeshBasicMaterial({ color: ORANGE, transparent: true, opacity: 0.7, side: THREE.DoubleSide }), 0, 0.15, 0, pin, false, false);
  addClickable([cone, ball, dot, hit], { 0: toCampus }, pinHead);

  /* ================= Caméra : vues et transitions ================= */
  const view = k => {
    const f = camera.aspect < 1 ? 1.5 : 1;
    if (k === 0) return { pos: new THREE.Vector3(8 - 14 * f, 74 * f, -8 + 126 * f), target: new THREE.Vector3(8, 0, -8) };
    if (k === 1) return { pos: CAMPUS.clone().add(new THREE.Vector3(15 * f, 8.5, 40 * f)), target: CAMPUS.clone().add(new THREE.Vector3(0, 4.2, 0)) };
    if (k === 'door') return { pos: CAMPUS.clone().add(new THREE.Vector3(0, 3.4, 20)), target: CAMPUS.clone().add(new THREE.Vector3(0, 3.4, 8)) };
    return { pos: CAMPUS.clone().add(new THREE.Vector3(0, 3.1, 7.8)), target: CAMPUS.clone().add(new THREE.Vector3(0, 3.6, -8)) };
  };

  const cam = { pos: new THREE.Vector3(), target: new THREE.Vector3() };
  let tween = null;
  const ease = k => (k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2);
  function flyTo(v, dur, arc) {
    return new Promise(res => {
      tween = {
        fromP: cam.pos.clone(), fromT: cam.target.clone(), toP: v.pos, toT: v.target,
        t0: performance.now(), dur: dur * SPEED, arc: arc || 0, res
      };
    });
  }

  /* ================= État et navigation ================= */
  let stage = 0, busy = false;
  let doorOpen = 0, doorTarget = 0, pinVis = 1, pinTarget = 1;

  const hud = { eyebrow: $('#hud-eyebrow'), title: $('#hud-title'), hint: $('#hud-hint') };
  const STAGES = [
    { eyebrow: 'Dakar · Sénégal', title: 'Le Groupe ISI', hint: 'Cliquez sur le repère orange pour découvrir le quartier.' },
    { eyebrow: 'Établissement', title: 'Campus Groupe ISI', hint: 'Cliquez sur le bâtiment pour entrer.' },
    { eyebrow: 'Intérieur', title: 'La Collection', hint: 'Cliquez sur un pôle ou une affiche. Bougez la souris pour regarder autour de vous.' }
  ];
  const crumbs = Array.from(document.querySelectorAll('#crumbs li'));
  const backBtn = $('#back');
  const panel = $('#panel');
  const pinLabel = $('#pin-label');
  let active = [];

  const refreshActive = () => { active = clickables.filter(m => m.userData.actions && m.userData.actions[stage]); };
  function ui() {
    const s = STAGES[stage];
    hud.eyebrow.textContent = s.eyebrow; hud.title.textContent = s.title; hud.hint.textContent = s.hint;
    crumbs.forEach(li => li.classList.toggle('on', +li.dataset.stage === stage));
    backBtn.hidden = stage === 0 || busy;
    document.body.classList.toggle('busy', busy);
    if (busy) canvas.style.cursor = 'default';
  }

  async function toCampus() {
    if (busy || stage !== 0) return;
    busy = true; closePanel(); ui(); pinTarget = 0;
    await flyTo(view(1), 2800, 14);
    stage = 1; busy = false; refreshActive(); ui();
  }
  async function toCity() {
    if (busy || stage !== 1) return;
    busy = true; ui(); pinTarget = 1;
    await flyTo(view(0), 2600, 12);
    stage = 0; busy = false; refreshActive(); ui();
  }
  async function enter() {
    if (busy || stage !== 1) return;
    busy = true; ui(); doorTarget = 1;
    await flyTo(view('door'), 1900, 0);
    await flyTo(view(2), 2300, 0);
    doorTarget = 0; stage = 2; busy = false; refreshActive(); ui();
  }
  async function leave() {
    if (busy || stage !== 2) return;
    busy = true; closePanel(); ui(); doorTarget = 1;
    await flyTo(view('door'), 2000, 0);
    await flyTo(view(1), 2200, 2);
    doorTarget = 0; stage = 1; busy = false; refreshActive(); ui();
  }
  async function goTo(n) {
    if (busy) return;
    while (!busy && stage > n) { await (stage === 2 ? leave() : toCity()); }
    while (!busy && stage < n) { await (stage === 0 ? toCampus() : enter()); }
  }
  function goBack() {
    if (!panel.hidden && panel.classList.contains('open')) { closePanel(); return; }
    if (stage === 2) leave(); else if (stage === 1) toCity();
  }

  /* ================= Panneau d'infos ================= */
  function openPanel(poleId, highlightId) {
    const p = poleById(poleId);
    const list = FORMATIONS.filter(f => f.pole === poleId);
    panel.style.setProperty('--c', hex(POLE_COLOR[poleId]));
    panel.innerHTML =
      '<button class="panel-close" aria-label="Fermer">×</button>' +
      '<p class="eyebrow" style="color:#6b6b6b">Pôle</p>' +
      '<h2>' + p.nom + '</h2><p class="sub">' + p.sous + '</p>' +
      '<div class="cards">' + list.map(f =>
        '<article class="card ' + (f.id === highlightId ? 'hl' : '') + '" id="card-' + f.id + '">' +
        '<h3>' + f.nom + '</h3><p class="meta">' + f.niveau + ' · ' + f.duree + '</p><p>' + f.desc + '</p>' +
        '<a class="btn" href="mailto:' + DATA.CONTACT_EMAIL + '?subject=' + encodeURIComponent("Demande d'information : " + f.nom) + '">Demander des informations</a>' +
        '</article>').join('') + '</div>';
    panel.hidden = false;
    requestAnimationFrame(() => requestAnimationFrame(() => panel.classList.add('open')));
    if (highlightId) {
      const el = panel.querySelector('#card-' + highlightId);
      if (el) setTimeout(() => el.scrollIntoView({ block: 'center', behavior: 'smooth' }), 300);
    }
  }
  function closePanel() {
    panel.classList.remove('open');
    setTimeout(() => { if (!panel.classList.contains('open')) { panel.hidden = true; panel.innerHTML = ''; } }, 400);
  }
  panel.addEventListener('click', e => { if (e.target.closest('.panel-close')) closePanel(); });

  /* ================= Entrées utilisateur ================= */
  const ray = new THREE.Raycaster();
  const ndc = new THREE.Vector2();
  const mouse = { x: 0, y: 0, tx: 0, ty: 0 };
  let pointerSeen = false, hoverObj = null, hovered = null;

  function pick() {
    if (!active.length) return null;
    ray.setFromCamera(ndc, camera);
    const hits = ray.intersectObjects(active, false);
    return hits.length ? hits[0].object : null;
  }
  canvas.addEventListener('pointermove', e => {
    ndc.set((e.clientX / innerWidth) * 2 - 1, -(e.clientY / innerHeight) * 2 + 1);
    mouse.tx = ndc.x; mouse.ty = ndc.y; pointerSeen = true;
  });
  canvas.addEventListener('click', e => {
    if (busy) return;
    ndc.set((e.clientX / innerWidth) * 2 - 1, -(e.clientY / innerHeight) * 2 + 1);
    const h = pick();
    if (h) h.userData.actions[stage]();
  });
  backBtn.addEventListener('click', goBack);
  crumbs.forEach(li => li.addEventListener('click', () => goTo(+li.dataset.stage)));
  addEventListener('keydown', e => { if (e.key === 'Escape') goBack(); });

  /* ================= Redimensionnement ================= */
  function resize() {
    const w = innerWidth, h = innerHeight;
    renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 2));
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.fov = w / h < 1 ? 72 : 50;
    camera.updateProjectionMatrix();
    if (!tween && !busy) { const v = view(stage); cam.pos.copy(v.pos); cam.target.copy(v.target); }
  }
  addEventListener('resize', resize);
  resize();
  { const v = view(0); cam.pos.copy(v.pos); cam.target.copy(v.target); }
  refreshActive();
  ui();

  /* ================= Boucle de rendu ================= */
  const clock = new THREE.Clock();
  const UP = new THREE.Vector3(0, 1, 0);
  const tmpP = new THREE.Vector3(), tmpT = new THREE.Vector3(), tmpS = new THREE.Vector3(), tmpV = new THREE.Vector3();
  let parA = 1, parB = 0, lookK = 0;

  function frame() {
    requestAnimationFrame(frame);
    const dt = Math.min(clock.getDelta(), 0.05), t = clock.elapsedTime;
    const kk = 1 - Math.exp(-dt * 3);

    /* Océan */
    for (let i = 0; i < oceanPos.count; i++) {
      oceanPos.setY(i, Math.sin(ox[i] * 0.05 + t * 0.9) * 0.45 + Math.cos(oz[i] * 0.06 + t * 1.1) * 0.35);
    }
    oceanPos.needsUpdate = true;

    /* Trajet de caméra */
    if (tween) {
      const k = Math.min((performance.now() - tween.t0) / tween.dur, 1), e = ease(k);
      cam.pos.lerpVectors(tween.fromP, tween.toP, e);
      cam.pos.y += Math.sin(Math.PI * e) * tween.arc;
      cam.target.lerpVectors(tween.fromT, tween.toT, e);
      if (k >= 1) { const r = tween.res; tween = null; r(); }
    }

    /* Portes, repère, éléments animés */
    doorOpen += (doorTarget - doorOpen) * (1 - Math.exp(-dt * 2.2));
    doorL.rotation.y = -1.9 * doorOpen;
    doorR.rotation.y = 1.9 * doorOpen;

    pinVis += (pinTarget - pinVis) * kk;
    pin.visible = pinVis > 0.02;
    pin.scale.setScalar(Math.max(pinVis, 0.001));
    pinHead.position.y = 14 + Math.sin(t * 2) * 0.8;
    const ps = 1 + 0.08 * Math.sin(t * 2.4);
    pulse.scale.set(ps, 1, ps);
    pulse.material.opacity = 0.45 + 0.25 * Math.sin(t * 2.4);

    cars.forEach(c => {
      c.x += c.v * dt;
      if (c.x > 85) c.x = -85;
      if (c.x < -85) c.x = 85;
      c.m.position.set(c.x, 0, ROAD_Z + c.lane);
    });
    clouds.forEach(c => { c.position.x += dt * 2; if (c.position.x > 150) c.position.x = -150; });
    floaters.forEach(f => {
      f.shape.rotation.y += dt * 0.6;
      f.shape.rotation.x += dt * 0.2;
      f.shape.position.y = 3.1 + Math.sin(t * 1.2 + f.phase) * 0.18;
    });
    flags.forEach((f, i) => { f.rotation.y = Math.sin(t * 2 + i) * 0.18; });

    /* Survol */
    if (pointerSeen && !busy) {
      const h = pick();
      if (h !== hovered) { hovered = h; hoverObj = h ? h.userData.hoverObj : null; canvas.style.cursor = h ? 'pointer' : 'default'; }
    }
    hoverSet.forEach(o => {
      const k = o === hoverObj ? 1.07 : 1;
      o.scale.lerp(tmpS.copy(o.userData.s0).multiplyScalar(k), 1 - Math.exp(-dt * 10));
    });

    /* Caméra finale : parallaxe (ville / campus) et regard libre (intérieur) */
    mouse.x += (mouse.tx - mouse.x) * kk;
    mouse.y += (mouse.ty - mouse.y) * kk;
    parA += ((stage === 0 ? 1 : 0) - parA) * kk;
    parB += ((stage === 1 ? 1 : 0) - parB) * kk;
    lookK += (((stage === 2 && !busy) ? 1 : 0) - lookK) * kk;

    const p = tmpP.copy(cam.pos), g = tmpT.copy(cam.target);
    p.x += mouse.x * (5 * parA + 2.5 * parB);
    p.y += -mouse.y * (3 * parA + 1.2 * parB);
    if (lookK > 0.001) {
      tmpV.copy(g).sub(p).applyAxisAngle(UP, -mouse.x * 1.15 * lookK);
      g.copy(p).add(tmpV);
      g.y += -mouse.y * 1.6 * lookK;
    }
    camera.position.copy(p);
    camera.lookAt(g);
    camera.updateMatrixWorld();

    /* Étiquette du repère */
    tmpV.set(CAMPUS.x, 27 + Math.sin(t * 2) * 0.8, CAMPUS.z).project(camera);
    const show = stage === 0 && !busy && pinVis > 0.5 && tmpV.z < 1;
    pinLabel.classList.toggle('show', show);
    if (show) {
      const sx = (tmpV.x * 0.5 + 0.5) * innerWidth, sy = (-tmpV.y * 0.5 + 0.5) * innerHeight;
      pinLabel.style.transform = 'translate(' + sx + 'px,' + sy + 'px) translate(-50%,-100%)';
    }

    renderer.render(scene, camera);
  }
  frame();
  requestAnimationFrame(() => $('#loader').classList.add('hide'));
}
})();
(() => {
'use strict';

const DATA = window.ISI_DATA;
const POLES = DATA.POLES, FORMATIONS = DATA.FORMATIONS;
const $ = s => document.querySelector(s);

const POLE_COLOR = { informatique: 0x4a6fd8, gestion: 0xc98a4b, commerce: 0x4fa36b, reseaux: 0xb24d86 };
const NAVY = 0x14213d, ORANGE = 0xf28c28, CREAM = 0xf6f2e9;
const hex = n => '#' + n.toString(16).padStart(6, '0');
const SERIF = '"Cormorant Garamond", Georgia, serif';
const SANS = 'Inter, system-ui, sans-serif';

/* ---------- Contenu généré depuis data.js ---------- */
$('#pole-sections').innerHTML = POLES.map((p, i) => {
  const list = FORMATIONS.filter(f => f.pole === p.id);
  return '<section class="screen pole ' + (i % 2 === 0 ? 'left' : 'right') + '">' +
    '<div class="card" style="--c:' + hex(POLE_COLOR[p.id]) + '">' +
    '<p class="eyebrow">Pôle 0' + (i + 1) + '</p>' +
    '<h2>' + p.nom + '</h2><p class="sub">' + p.sous + '</p>' +
    '<ul class="forms">' + list.map(f => '<li>' + f.nom + '<small>' + f.niveau + ' · ' + f.duree + '</small></li>').join('') + '</ul>' +
    '<a class="btn" href="boutique.html">Explorer en 3D</a></div></section>';
}).join('');
$('#stat-poles').textContent = POLES.length;
$('#stat-formations').textContent = FORMATIONS.length;
$('#year').textContent = new Date().getFullYear();
$('#mail').textContent = DATA.CONTACT_EMAIL;

const screens = Array.from(document.querySelectorAll('.screen'));
const dots = $('#dots');
dots.innerHTML = screens.map((_, i) => '<button aria-label="Section ' + (i + 1) + '"></button>').join('');
const dotBtns = Array.from(dots.children);
dotBtns.forEach((b, i) => b.addEventListener('click', () => screens[i].scrollIntoView({ behavior: 'smooth' })));

const io = new IntersectionObserver(es => es.forEach(e => e.target.classList.toggle('in', e.isIntersecting)), { threshold: 0.35 });
screens.forEach(s => io.observe(s));

/* ---------- Rendu 3D ---------- */
function fail() { $('#loader').classList.add('hide'); $('#nogl').hidden = false; }
if (!window.THREE) { fail(); return; }
let renderer;
try {
  renderer = new THREE.WebGLRenderer({ canvas: $('#scene'), antialias: true, powerPreference: 'high-performance' });
} catch (e) { fail(); return; }

let started = false;
function boot() { if (started) return; started = true; init(); }
const fontsReady = (document.fonts && document.fonts.load)
  ? Promise.all([document.fonts.load('600 64px "Cormorant Garamond"'), document.fonts.load('400 32px Inter')])
  : Promise.resolve();
fontsReady.then(boot, boot);
setTimeout(boot, 2000);

function init() {
  const V3 = THREE.Vector3;
  const scene = new THREE.Scene();
  const SKY = 0xcfe6f5;
  scene.background = new THREE.Color(SKY);
  scene.fog = new THREE.Fog(SKY, 90, 330);
  const camera = new THREE.PerspectiveCamera(50, 1, 0.1, 600);

  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  scene.add(new THREE.HemisphereLight(0xffffff, 0xd9c9a3, 0.85));
  const sun = new THREE.DirectionalLight(0xfff1d6, 0.9);
  sun.position.set(30, 50, 40);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -32, right: 32, top: 32, bottom: -32, near: 10, far: 200 });
  sun.shadow.camera.updateProjectionMatrix();
  scene.add(sun);

  /* ----- Utilitaires ----- */
  function mulberry32(a) {
    return function () {
      let t = a += 0x6D2B79F5;
      t = Math.imul(t ^ t >>> 15, t | 1);
      t ^= t + Math.imul(t ^ t >>> 7, t | 61);
      return ((t ^ t >>> 14) >>> 0) / 4294967296;
    };
  }
  const rnd = mulberry32(77);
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
  function ground(w, d, color, x, y, z, parent) {
    const g = new THREE.PlaneGeometry(w, d);
    g.rotateX(-Math.PI / 2);
    return mesh(g, mat(color, { roughness: 0.95 }), x, y, z, parent, false, true);
  }
  function canvasTex(w, h, draw) {
    const c = document.createElement('canvas');
    c.width = w; c.height = h;
    draw(c.getContext('2d'), w, h);
    const t = new THREE.CanvasTexture(c);
    t.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
    return t;
  }

  /* ----- Océan animé, loin sous l'île ----- */
  const oceanGeo = new THREE.PlaneGeometry(500, 500, 60, 60);
  oceanGeo.rotateX(-Math.PI / 2);
  const oPos = oceanGeo.attributes.position;
  const ox = new Float32Array(oPos.count), oz = new Float32Array(oPos.count);
  for (let i = 0; i < oPos.count; i++) { ox[i] = oPos.getX(i); oz[i] = oPos.getZ(i); }
  mesh(oceanGeo, mat(0x2f8fbf, { roughness: 0.35, metalness: 0.15, flatShading: true }), 0, -26, 0, scene, false, true);

  /* ----- Île flottante ----- */
  const island = new THREE.Group();
  scene.add(island);
  mesh(new THREE.CylinderGeometry(17, 19, 4, 64), mat(0xe8d7a9), 0, -2, 0, island, false, true);
  mesh(new THREE.CylinderGeometry(16.5, 16.5, 0.3, 64), mat(0xbcd29a), 0, 0.05, 0, island, false, true);
  const rock = mesh(new THREE.ConeGeometry(19, 16, 20), mat(0xa88f6a, { flatShading: true }), 0, -12, 0, island, true, false);
  rock.rotation.x = Math.PI;

  /* ----- Bâtiment ISI ----- */
  const b = new THREE.Group();
  b.position.set(0, 0, -2);
  island.add(b);
  const BW = 14, BD = 9, BH = 6, FZ = BD / 2;
  const navyMat = mat(NAVY, { roughness: 0.6 }), orangeMat = mat(ORANGE, { roughness: 0.5 });
  mesh(boxGeo(BW, BH, BD), mat(CREAM, { roughness: 0.9 }), 0, BH / 2, 0, b);
  mesh(boxGeo(BW + 1, 0.5, BD + 1), navyMat, 0, BH + 0.25, 0, b);
  mesh(boxGeo(BW + 0.1, 0.2, 0.2), orangeMat, 0, BH - 0.3, FZ + 0.1, b, false, false);
  [-BW / 2, BW / 2, -1.9, 1.9].forEach(x => mesh(boxGeo(0.6, BH, 0.4), navyMat, x, BH / 2, FZ + 0.1, b));
  mesh(boxGeo(2.4, 3.6, 0.15), mat(ORANGE, { emissive: ORANGE, emissiveIntensity: 0.55, roughness: 0.4 }), 0, 1.8, FZ + 0.05, b, false, false);

  const glassTex = canvasTex(128, 256, (g, w, h) => {
    const gr = g.createLinearGradient(0, 0, 0, h);
    gr.addColorStop(0, '#8fbfe3'); gr.addColorStop(1, '#1c3557');
    g.fillStyle = gr; g.fillRect(0, 0, w, h);
    g.fillStyle = 'rgba(255,255,255,.18)';
    g.beginPath(); g.moveTo(0, h * 0.25); g.lineTo(w, 0); g.lineTo(w, h * 0.12); g.lineTo(0, h * 0.45); g.fill();
  });
  const glassMat = mat(0xffffff, { map: glassTex, roughness: 0.15, metalness: 0.3 });
  [-5.2, -3.4, 3.4, 5.2].forEach(x => mesh(new THREE.PlaneGeometry(1.5, 2.3), glassMat, x, 2.6, FZ + 0.03, b, false, false));

  const signTex = canvasTex(900, 150, (g, w, h) => {
    g.fillStyle = hex(NAVY); g.fillRect(0, 0, w, h);
    g.fillStyle = hex(ORANGE); g.fillRect(0, h - 8, w, 8);
    g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.font = '600 82px ' + SERIF; g.fillText('GROUPE ISI', w / 2, h / 2 - 4);
  });
  mesh(new THREE.PlaneGeometry(7, 1.17), new THREE.MeshBasicMaterial({ map: signTex }), 0, 4.9, FZ + 0.04, b, false, false);
  mesh(boxGeo(5, 0.15, 2.2), navyMat, 0, 3.95, FZ + 1.1, b);
  [-2.3, 2.3].forEach(x => mesh(new THREE.CylinderGeometry(0.06, 0.06, 3.9, 8), mat(0xcfd3da, { metalness: 0.8, roughness: 0.3 }), x, 1.95, FZ + 2.1, b));
  ground(3, 10, 0xe8e1d0, 0, 0.12, FZ + 5, b);
  const doorGlow = new THREE.PointLight(ORANGE, 0.7, 12, 2);
  doorGlow.position.set(0, 2, FZ + 1.5);
  b.add(doorGlow);

  /* ----- Palmiers, baobabs ----- */
  function palm(x, z, h) {
    const g = new THREE.Group();
    g.position.set(x, 0, z);
    const trunk = mesh(new THREE.CylinderGeometry(0.18, 0.3, h, 8), mat(0x8a6a45), 0, h / 2, 0, g);
    trunk.rotation.z = 0.1;
    const crown = new THREE.Group();
    crown.position.y = h;
    g.add(crown);
    for (let i = 0; i < 8; i++) {
      const pivot = new THREE.Group();
      pivot.rotation.y = (i / 8) * Math.PI * 2;
      pivot.rotation.z = 1.15;
      const f = mesh(new THREE.ConeGeometry(0.55, 3.6, 4), mat(0x3f8f4a), 0, 1.8, 0, pivot);
      f.scale.z = 0.22;
      crown.add(pivot);
    }
    island.add(g);
  }
  function baobab(x, z, s) {
    const g = new THREE.Group();
    g.position.set(x, 0, z);
    mesh(new THREE.CylinderGeometry(1.7 * s, 2.5 * s, 6 * s, 14), mat(0x8c7355), 0, 3 * s, 0, g);
    const leaf = mat(0x5f9a4a, { flatShading: true });
    [[0, 9, 0, 3], [-2.2, 8.2, 1, 2.2], [2.3, 8.4, -1, 2.3], [0.5, 8.2, 2.4, 2]].forEach(([px, py, pz, r]) => {
      const c = mesh(new THREE.SphereGeometry(r * s, 10, 8), leaf, px * s, py * s, pz * s, g);
      c.scale.y = 0.7;
    });
    island.add(g);
  }
  [[-9, 6], [9, 6], [-12, -1], [12, -1], [-6, 10.5], [6, 11]].forEach(([x, z], i) => palm(x, z, 5 + (i % 3) * 0.7));
  baobab(-8, -9, 0.8);
  baobab(10, -8, 0.7);

  /* ----- Pôles en orbite devant l'île ----- */
  const R = 22, RING_Y = 9, n = POLES.length;
  const polePos = [];
  const shapeGeos = [
    new THREE.OctahedronGeometry(1, 0), new THREE.IcosahedronGeometry(1, 0),
    new THREE.TorusKnotGeometry(0.7, 0.25, 96, 12), new THREE.DodecahedronGeometry(1, 0)
  ];
  const ringGeo = new THREE.TorusGeometry(R, 0.05, 8, 160);
  ringGeo.rotateX(Math.PI / 2);
  mesh(ringGeo, new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.4 }), 0, RING_Y, 0, scene, false, false);

  const floaters = [];
  POLES.forEach((p, i) => {
    const col = POLE_COLOR[p.id];
    const th = (i - (n - 1) / 2) * 0.75;
    const pos = new V3(Math.sin(th) * R, RING_Y, Math.cos(th) * R);
    polePos.push(pos);

    const g = new THREE.Group();
    g.position.copy(pos);
    scene.add(g);
    const shape = mesh(shapeGeos[i % 4], mat(col, { roughness: 0.25, metalness: 0.35, emissive: col, emissiveIntensity: 0.4 }), 0, 0, 0, g);
    shape.scale.setScalar(1.7);
    const wire = new THREE.Mesh(shapeGeos[i % 4], new THREE.MeshBasicMaterial({ color: 0xffffff, wireframe: true, transparent: true, opacity: 0.35 }));
    wire.scale.setScalar(1.12);
    shape.add(wire);
    const halo = mesh(new THREE.TorusGeometry(3, 0.06, 10, 64), new THREE.MeshBasicMaterial({ color: col }), 0, 0, 0, g, false, false);
    halo.rotation.x = Math.PI / 2.4;
    const light = new THREE.PointLight(col, 1.1, 20, 2);
    g.add(light);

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
    label.scale.set(6.4, 1.6, 1);
    label.position.set(0, 4.4, 0);
    g.add(label);

    floaters.push({ g, shape, halo, y0: pos.y, phase: i * 1.4 });
  });

  /* ----- Nuages (hors du secteur de la caméra) ----- */
  const clouds = [];
  for (let i = 0; i < 14; i++) {
    const grp = new THREE.Group();
    const k = 3 + Math.floor(rnd() * 3);
    for (let j = 0; j < k; j++) {
      const s = mesh(new THREE.SphereGeometry(4 + rnd() * 4, 12, 10),
        mat(0xffffff, { roughness: 1, transparent: true, opacity: 0.5 }),
        j * 5 - k * 2.5, rnd() * 2, rnd() * 3 - 1.5, grp, false, false);
      s.scale.y = 0.55;
    }
    let a = rnd() * Math.PI * 2;
    if (Math.abs(Math.atan2(Math.sin(a), Math.cos(a))) < 0.6) a += Math.PI;
    const r = 45 + rnd() * 40;
    grp.position.set(Math.sin(a) * r, -8 + rnd() * 36, Math.cos(a) * r);
    scene.add(grp);
    clouds.push(grp);
  }

  /* ----- Trajet de caméra piloté par le défilement ----- */
  let keys = [];
  function buildKeys() {
    const wide = camera.aspect >= 1, f = wide ? 1 : 1.5;
    keys = [];
    keys.push({ p: new V3(0, 14 * f, 50 * f), t: new V3(wide ? -6 : 0, 6, 0) });          // accueil
    keys.push({ p: new V3(-34 * f, 11, 26 * f), t: new V3(wide ? 6 : 0, 5, 0) });          // présentation
    polePos.forEach((pp, i) => {                                                           // un arrêt par pôle
      const off = wide ? (i % 2 === 0 ? -5 : 5) : 0;
      keys.push({ p: new V3(pp.x * 0.6, pp.y + 2, pp.z + 14 * f), t: new V3(pp.x + off, pp.y - 0.5, pp.z) });
    });
    keys.push({ p: new V3(0, 48 * f, 62 * f), t: new V3(0, 0, 0) });                       // invitation
  }

  let sT = 0, s = 0;
  const mouse = { x: 0, y: 0, tx: 0, ty: 0 };
  function onScroll() {
    const max = document.documentElement.scrollHeight - innerHeight;
    sT = max > 0 ? (scrollY / max) * (keys.length - 1) : 0;
  }
  addEventListener('scroll', onScroll, { passive: true });
  addEventListener('pointermove', e => {
    mouse.tx = (e.clientX / innerWidth) * 2 - 1;
    mouse.ty = -(e.clientY / innerHeight) * 2 + 1;
  });

  function resize() {
    const w = innerWidth, h = innerHeight;
    renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 2));
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.fov = w / h < 1 ? 72 : 50;
    camera.updateProjectionMatrix();
    buildKeys();
    onScroll();
  }
  addEventListener('resize', resize);
  resize();
  s = sT;

  /* ----- Boucle de rendu ----- */
  const clock = new THREE.Clock();
  const tmpP = new V3(), tmpT = new V3();
  let lastDot = -1;

  function frame() {
    requestAnimationFrame(frame);
    const dt = Math.min(clock.getDelta(), 0.05), t = clock.elapsedTime;

    for (let i = 0; i < oPos.count; i++) {
      oPos.setY(i, Math.sin(ox[i] * 0.05 + t * 0.9) * 0.8 + Math.cos(oz[i] * 0.06 + t * 1.1) * 0.6);
    }
    oPos.needsUpdate = true;

    island.position.y = Math.sin(t * 0.8) * 0.4;
    floaters.forEach(f => {
      f.shape.rotation.y += dt * 0.6;
      f.shape.rotation.x += dt * 0.2;
      f.halo.rotation.z += dt * 0.8;
      f.g.position.y = f.y0 + Math.sin(t * 1.2 + f.phase) * 0.5;
    });
    clouds.forEach(c => { c.position.x += dt * 1.5; if (c.position.x > 100) c.position.x = -100; });

    s += (sT - s) * (1 - Math.exp(-dt * 4));
    const i = Math.max(0, Math.min(Math.floor(s), keys.length - 2));
    const fr = Math.min(Math.max(s - i, 0), 1), e = fr * fr * (3 - 2 * fr);
    tmpP.lerpVectors(keys[i].p, keys[i + 1].p, e);
    tmpT.lerpVectors(keys[i].t, keys[i + 1].t, e);

    const mk = 1 - Math.exp(-dt * 3);
    mouse.x += (mouse.tx - mouse.x) * mk;
    mouse.y += (mouse.ty - mouse.y) * mk;
    tmpP.x += mouse.x * 2;
    tmpP.y += -mouse.y * 1.2;
    camera.position.copy(tmpP);
    camera.lookAt(tmpT);

    const d = Math.round(s);
    if (d !== lastDot) { dotBtns.forEach((bt, k) => bt.classList.toggle('on', k === d)); lastDot = d; }

    renderer.render(scene, camera);
  }
  frame();
  requestAnimationFrame(() => $('#loader').classList.add('hide'));
}
})();
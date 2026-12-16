// AGAM 3D thali. Procedural geometry only: every dish on the plate is its own mesh,
// so highlighting a dish lights up the real object that represents it.
// One renderer serves the whole page; callers move the plate with setFrame().
import * as THREE from "/vendor/three.js";

let seed = 7;
const rand = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
const range = (a, b) => a + rand() * (b - a);

function canvasTexture(size, draw, repeat = 1, color = true) {
  const c = document.createElement("canvas");
  c.width = c.height = size;
  draw(c.getContext("2d"), size);
  const t = new THREE.CanvasTexture(c);
  if (color) t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(repeat, repeat);
  t.anisotropy = 4;
  return t;
}
function speckle(g, n, size, colors, r0, r1, alpha = 1) {
  for (let i = 0; i < n; i++) {
    g.globalAlpha = alpha * range(0.4, 1);
    g.fillStyle = colors[Math.floor(rand() * colors.length)];
    g.beginPath();
    g.ellipse(range(0, size), range(0, size), range(r0, r1), range(r0, r1) * range(0.5, 1), range(0, 3), 0, 7);
    g.fill();
  }
  g.globalAlpha = 1;
}
// A food surface: base gradient plus specks of spice, vegetables or oil.
function surface(base, edge, specks = [], gloss = 0.3) {
  const map = canvasTexture(256, (g, s) => {
    const grad = g.createRadialGradient(s / 2, s / 2, s * 0.05, s / 2, s / 2, s / 2);
    grad.addColorStop(0, base);
    grad.addColorStop(1, edge);
    g.fillStyle = grad;
    g.fillRect(0, 0, s, s);
    for (const [n, colors, r0, r1, a] of specks) speckle(g, n, s, colors, r0, r1, a);
  });
  return new THREE.MeshPhysicalMaterial({
    map,
    envMapIntensity: 0.3,
    roughness: 1 - gloss,
    clearcoat: gloss > 0.5 ? 0.6 : 0,
    clearcoatRoughness: 0.25,
  });
}
// Displace a geometry along its normals for organic, hand-made shapes.
function lumpy(geo, amount, scale = 3) {
  const p = geo.attributes.position,
    v = new THREE.Vector3();
  const o = [range(0, 9), range(0, 9), range(0, 9)];
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    const n =
      Math.sin(v.x * scale * 3.1 + o[0]) * Math.sin(v.y * scale * 2.3 + o[1]) * Math.sin(v.z * scale * 2.7 + o[2]) +
      0.5 * Math.sin(v.x * scale * 7 + v.z * scale * 5 + o[1]);
    v.multiplyScalar(1 + n * amount);
    p.setXYZ(i, v.x, v.y, v.z);
  }
  geo.computeVertexNormals();
  return geo;
}

export async function createPlatter(canvas, options = {}) {
  const lite = !!options.lite;
  const renderer = new THREE.WebGLRenderer({
    canvas,
    alpha: true,
    antialias: !lite,
    powerPreference: "high-performance",
  });
  renderer.setClearColor(0x000000, 0);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 0.92;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;

  const scene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envScene = new THREE.RoomEnvironment();
  scene.environment = pmrem.fromScene(envScene, 0.04).texture;
  scene.environmentIntensity = 0.75;
  envScene.traverse((o) => o.geometry?.dispose());
  pmrem.dispose();

  const camera = new THREE.PerspectiveCamera(28, 1, 0.1, 60);
  const key = new THREE.DirectionalLight(0xffe2b0, 2.6);
  key.position.set(-2.5, 5, 2.2);
  key.castShadow = true;
  key.shadow.mapSize.set(lite ? 512 : 1024, lite ? 512 : 1024);
  Object.assign(key.shadow.camera, { left: -1.6, right: 1.6, top: 1.6, bottom: -1.6, near: 1, far: 12 });
  key.shadow.bias = -0.0008;
  key.shadow.normalBias = 0.02;
  key.shadow.radius = 4;
  const rim = new THREE.DirectionalLight(0xd06a9a, 0.9);
  rim.position.set(3, 2, -3);
  scene.add(key, rim, new THREE.HemisphereLight(0xfff4df, 0x1d3a26, 0.55));

  const world = new THREE.Group(); // pointer and scroll rotation
  const spin = new THREE.Group(); // slow idle rotation
  world.add(spin);
  scene.add(world);

  // ---------- materials ----------
  const brushed = canvasTexture(512, (g, s) => {
    g.fillStyle = "#808080";
    g.fillRect(0, 0, s, s);
    for (let r = 2; r < s * 0.72; r += range(1, 3)) {
      g.strokeStyle = `rgba(${rand() > 0.5 ? 255 : 0},${rand() > 0.5 ? 255 : 0},${rand() > 0.5 ? 255 : 0},${range(0.03, 0.12)})`;
      g.beginPath();
      g.arc(s / 2, s / 2, r, 0, 7);
      g.stroke();
    }
  }, 1, false);
  const brass = new THREE.MeshPhysicalMaterial({
    color: 0xc99a3c,
    metalness: 1,
    roughness: 0.24,
    roughnessMap: brushed,
    clearcoat: 0.35,
    clearcoatRoughness: 0.3,
  });
  const bowlBrass = brass.clone();
  bowlBrass.color = new THREE.Color(0xd2a346);
  const leaf = canvasTexture(512, (g, s) => {
    const grad = g.createLinearGradient(0, 0, s, 0);
    grad.addColorStop(0, "#123d12");
    grad.addColorStop(0.5, "#2a6a1f");
    grad.addColorStop(1, "#164615");
    g.fillStyle = grad;
    g.fillRect(0, 0, s, s);
    for (let y = -s; y < s * 2; y += range(5, 11)) {
      g.strokeStyle = `rgba(${rand() > 0.5 ? "200,240,160" : "10,40,10"},${range(0.08, 0.22)})`;
      g.lineWidth = range(0.6, 1.6);
      g.beginPath();
      g.moveTo(s / 2, y);
      g.lineTo(0, y - s * 0.35);
      g.moveTo(s / 2, y);
      g.lineTo(s, y - s * 0.35);
      g.stroke();
    }
    g.fillStyle = "#8fb862";
    g.fillRect(s / 2 - 3, 0, 6, s);
  });
  const leafMat = new THREE.MeshPhysicalMaterial({
    map: leaf,
    roughness: 0.45,
    clearcoat: 0.5,
    clearcoatRoughness: 0.4,
    side: THREE.DoubleSide,
    envMapIntensity: 0.5,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  });
  const golden = (light, dark, n = 260) =>
    surface(light, dark, [[n, [dark, "#7a3d0c", "#f4c66a"], 1, 4, 0.5]], 0.35);
  const M = {
    sambar: surface("#b8520f", "#7a2e06", [[90, ["#f39a3a", "#6a8f2a", "#e3c27a"], 3, 9, 0.8], [140, ["#2c1a0a"], 1, 2, 0.8]], 0.7),
    rasam: surface("#a0300f", "#5a1406", [[60, ["#4d8c2a", "#2f6b1c"], 2, 6, 0.9], [80, ["#e0a060"], 1, 3, 0.4]], 0.85),
    poriyal: surface("#d9a92a", "#a8761a", [[220, ["#f3e08a", "#7fae3a", "#4f8a22", "#fff3c0"], 3, 8, 0.9], [120, ["#1a120a"], 1, 2, 0.9]], 0.25),
    kootu: surface("#b39a2e", "#7d6a1a", [[160, ["#86a83a", "#e8dc8a", "#5d7f22"], 3, 7, 0.8]], 0.35),
    avial: surface("#e6cf86", "#c2a254", [[180, ["#e8862a", "#7aa83a", "#f6f0d8", "#d9b04a"], 3, 10, 0.9]], 0.3),
    curd: surface("#efe9dc", "#d6cdb8", [[50, ["#d65a7a", "#4d8c2a"], 2, 5, 0.8]], 0.5),
    payasam: surface("#e8c98a", "#c99c52", [[60, ["#c48a3c", "#f8efd8"], 3, 7, 0.8]], 0.65),
    pickle: surface("#a8251a", "#5e0f0a", [[160, ["#e8a23a", "#3b0a06", "#d1442a"], 2, 6, 0.9]], 0.75),
    chutney: surface("#f4efe0", "#ddd3b8", [[70, ["#2a1a10", "#e6a22a", "#3e7a20"], 1, 4, 0.9]], 0.3),
    redChutney: surface("#c5432a", "#8a2414", [[90, ["#3a120a", "#e88a4a"], 1, 4, 0.9]], 0.4),
    greenChutney: surface("#7fa83c", "#4d7a22", [[80, ["#2a3a10", "#d8e8a0"], 1, 3, 0.9]], 0.4),
    pongal: surface("#f0dc9e", "#cfb46a", [[180, ["#1d140c"], 1, 2, 0.9], [40, ["#f6e6c2", "#c98a2a"], 3, 6, 0.9]], 0.35),
    kurma: surface("#e8b86a", "#c08a3a", [[140, ["#f2e2b0", "#7aa83a", "#e8862a"], 3, 8, 0.8]], 0.55),
    paneerGravy: surface("#d9641f", "#a8400e", [[60, ["#f7f0e0"], 4, 9, 0.6]], 0.65),
    coffee: surface("#c99a6a", "#8a5a32", [[90, ["#e8c9a0", "#6a3a1a"], 2, 6, 0.5]], 0.6),
    tea: surface("#c48a52", "#8a5428", [[40, ["#e0b080"], 2, 6, 0.4]], 0.6),
    syrup: surface("#c98a2a", "#8a4e10", [], 0.9),
    rice: new THREE.MeshStandardMaterial({ color: 0xeeeae0, roughness: 0.7, envMapIntensity: 0.35 }),
    biryani: new THREE.MeshStandardMaterial({ color: 0xe9b65a, roughness: 0.6 }),
    idli: new THREE.MeshStandardMaterial({
      map: canvasTexture(256, (g, s) => {
        g.fillStyle = "#f7f4ec";
        g.fillRect(0, 0, s, s);
        speckle(g, 900, s, ["#e1dccd", "#fffdf6"], 0.8, 2.6, 0.7);
      }),
      roughness: 0.92,
      envMapIntensity: 0.3,
      color: 0xf3eee2,
    }),
    vada: golden("#c9852f", "#7b3f10", 380),
    dosa: golden("#d9973a", "#8a4a12", 520),
    poori: golden("#e4ac4a", "#a8661e", 200),
    fried: golden("#c57a26", "#6e3408", 320),
    chapati: surface("#e8cf98", "#cba868", [[160, ["#7a4a1a", "#9a6224"], 2, 7, 0.7]], 0.15),
    appalam: surface("#f2dc9c", "#dcc27a", [[240, ["#c9a45a", "#fff2c0"], 2, 5, 0.7], [40, ["#2a1a10"], 1, 1.5, 0.6]], 0.2),
    appam: surface("#fbf6ea", "#e9d6aa", [[300, ["#d8b87a", "#fffaf0"], 1, 3, 0.6]], 0.2),
    jamun: new THREE.MeshPhysicalMaterial({ color: 0x5a2410, roughness: 0.35, clearcoat: 0.9 }),
    ladoo: surface("#f0a030", "#d0801a", [[400, ["#ffcf70", "#c06a10"], 1, 3, 0.9]], 0.3),
    mysorePak: surface("#e8b34a", "#b8801e", [[200, ["#8a5a12", "#ffd780"], 1, 4, 0.8]], 0.2),
    curryLeaf: new THREE.MeshPhysicalMaterial({ color: 0x2f6b1c, roughness: 0.4, clearcoat: 0.6, side: THREE.DoubleSide }),
    chilli: new THREE.MeshPhysicalMaterial({ color: 0x8a1408, roughness: 0.35, clearcoat: 0.8 }),
    cashew: new THREE.MeshStandardMaterial({ color: 0xe8cf98, roughness: 0.6 }),
    veg: [0xe8862a, 0x7aa83a, 0xf3e08a, 0x4f8a22].map((c) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.5 })),
    paneer: new THREE.MeshStandardMaterial({ color: 0xfaf3e2, roughness: 0.7 }),
  };

  // ---------- reusable geometry ----------
  const lathe = (pts, seg = 64) =>
    new THREE.LatheGeometry(pts.map(([x, y]) => new THREE.Vector2(x, y)), seg);
  const plateGeo = lathe([
    [0, 0], [0.9, 0], [0.97, 0.012], [1.03, 0.06], [1.08, 0.1], [1.1, 0.104],
    [1.1, 0.092], [1.07, 0.088], [1.02, 0.05], [0.96, 0.024], [0.9, 0.016], [0, 0.016],
  ], 96);
  const bowlGeo = lathe([
    [0, 0], [0.12, 0], [0.155, 0.01], [0.178, 0.05], [0.188, 0.096], [0.192, 0.104],
    [0.184, 0.106], [0.178, 0.094], [0.168, 0.052], [0.142, 0.018], [0, 0.016],
  ]);
  const tumblerGeo = lathe([
    [0, 0], [0.085, 0], [0.09, 0.02], [0.095, 0.24], [0.1, 0.25], [0.093, 0.252], [0.088, 0.24], [0.082, 0.02], [0, 0.016],
  ]);
  const davaraGeo = lathe([
    [0, 0], [0.13, 0], [0.165, 0.03], [0.17, 0.1], [0.176, 0.106], [0.166, 0.106], [0.158, 0.034], [0.128, 0.012], [0, 0.012],
  ]);
  const grainGeo = new THREE.SphereGeometry(0.0085, 6, 4);
  grainGeo.scale(1, 1, 2.6);
  const leafGeo = (() => {
    const s = new THREE.Shape();
    s.moveTo(0, -1);
    s.bezierCurveTo(0.55, -0.6, 0.55, 0.6, 0, 1);
    s.bezierCurveTo(-0.55, 0.6, -0.55, -0.6, 0, -1);
    const g = new THREE.ShapeGeometry(s, 24);
    g.rotateX(-Math.PI / 2);
    return g;
  })();

  const shadow = (o) => {
    o.traverse((m) => {
      if (m.isMesh) {
        m.castShadow = true;
        m.receiveShadow = true;
      }
    });
    return o;
  };
  function curryLeaf(scale = 0.05) {
    const m = new THREE.Mesh(leafGeo, M.curryLeaf);
    m.scale.setScalar(scale);
    m.rotation.set(range(-0.3, 0.3), range(0, 6), range(-0.3, 0.3));
    return m;
  }
  function scatter(group, geo, mats, n, radius, y, size = 1) {
    for (let i = 0; i < n; i++) {
      const m = new THREE.Mesh(geo, mats[i % mats.length]);
      const a = range(0, 6.28),
        r = Math.sqrt(rand()) * radius;
      m.position.set(Math.cos(a) * r, y + range(0, 0.012), Math.sin(a) * r);
      m.rotation.set(range(0, 3), range(0, 3), range(0, 3));
      m.scale.setScalar(size * range(0.7, 1.2));
      group.add(m);
    }
  }
  const cube = new THREE.BoxGeometry(0.022, 0.016, 0.022);
  const pea = new THREE.SphereGeometry(0.01, 8, 6);

  // ---------- dish builders ----------
  function katori(fill, options = {}) {
    const g = new THREE.Group();
    g.add(new THREE.Mesh(bowlGeo, bowlBrass));
    const level = options.level ?? 0.082;
    const top = new THREE.Mesh(new THREE.CircleGeometry(0.172, 40), fill);
    top.rotation.x = -Math.PI / 2;
    top.position.y = level;
    g.add(top);
    if (options.mound) {
      const m = new THREE.Mesh(lumpy(new THREE.SphereGeometry(0.16, 32, 16, 0, 6.29, 0, 1.4), 0.08, 6), fill);
      m.scale.y = 0.55;
      m.position.y = level - 0.03;
      g.add(m);
    }
    if (options.chunks) scatter(g, cube, M.veg, options.chunks, 0.13, level + 0.008);
    if (options.paneer) scatter(g, cube, [M.paneer], options.paneer, 0.12, level + 0.01, 1.6);
    if (options.peas) scatter(g, pea, [M.veg[1]], options.peas, 0.13, level + 0.006);
    if (options.cashews)
      scatter(g, new THREE.TorusGeometry(0.012, 0.006, 6, 12, 3.6), [M.cashew], options.cashews, 0.12, level + 0.01);
    if (options.balls)
      for (let i = 0; i < options.balls; i++) {
        const b = new THREE.Mesh(new THREE.SphereGeometry(0.05, 24, 16), options.ballMat || M.jamun);
        const a = (i / options.balls) * 6.28 + 0.4;
        b.position.set(Math.cos(a) * 0.07, level + 0.02, Math.sin(a) * 0.07);
        g.add(b);
      }
    if (options.leaf !== false && rand() > 0.35) {
      const l = curryLeaf(0.045);
      l.position.set(range(-0.06, 0.06), level + 0.012, range(-0.06, 0.06));
      g.add(l);
    }
    return shadow(g);
  }
  function riceMound(mat = M.rice, radius = 0.32, grains = lite ? 500 : 1300) {
    const g = new THREE.Group();
    const mound = new THREE.Mesh(
      lumpy(new THREE.SphereGeometry(radius, 48, 24, 0, 6.29, 0, Math.PI / 2), 0.05, 5),
      mat,
    );
    mound.scale.y = 0.62;
    g.add(mound);
    const inst = new THREE.InstancedMesh(grainGeo, mat, grains);
    const d = new THREE.Object3D();
    for (let i = 0; i < grains; i++) {
      const u = range(0, 6.28),
        v = Math.acos(range(0.05, 1));
      const n = new THREE.Vector3(Math.sin(v) * Math.cos(u), Math.cos(v), Math.sin(v) * Math.sin(u));
      d.position.set(n.x * radius * 1.02, n.y * radius * 0.62 * 1.02, n.z * radius * 1.02);
      d.rotation.set(range(0, 6.28), range(0, 6.28), range(0, 6.28));
      d.updateMatrix();
      inst.setMatrixAt(i, d.matrix);
    }
    g.add(inst);
    if (mat === M.biryani) scatter(g, cube, M.veg, 40, radius * 0.9, 0.05);
    const l = curryLeaf(0.07);
    l.position.set(0.02, radius * 0.62 + 0.01, 0);
    g.add(l);
    return shadow(g);
  }
  function idli(n = 3) {
    const g = new THREE.Group();
    for (let i = 0; i < n; i++) {
      const m = new THREE.Mesh(lumpy(new THREE.SphereGeometry(0.15, 40, 20, 0, 6.29, 0, Math.PI / 2), 0.015, 8), M.idli);
      m.scale.y = 0.5;
      const a = (i / n) * 6.28;
      m.position.set(Math.cos(a) * 0.15, 0, Math.sin(a) * 0.15);
      g.add(m);
    }
    return shadow(g);
  }
  function vada(n = 2) {
    const g = new THREE.Group();
    for (let i = 0; i < n; i++) {
      const m = new THREE.Mesh(lumpy(new THREE.TorusGeometry(0.11, 0.06, 20, 48), 0.06, 9), M.vada);
      m.rotation.x = -Math.PI / 2 + range(-0.15, 0.15);
      m.scale.z = 0.8;
      m.position.set(i * 0.17 - (n - 1) * 0.085, 0.045 + i * 0.03, i * 0.04);
      g.add(m);
    }
    return shadow(g);
  }
  function dosa(length = 1.2) {
    const g = new THREE.Group();
    const m = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.11, length, 40, 1, true), M.dosa);
    m.material = M.dosa.clone();
    m.material.side = THREE.DoubleSide;
    m.rotation.z = Math.PI / 2;
    m.position.y = 0.1;
    g.add(m);
    return shadow(g);
  }
  function flat(mat, radius, n = 1, puffed = 0) {
    const g = new THREE.Group();
    for (let i = 0; i < n; i++) {
      const geo = puffed
        ? new THREE.SphereGeometry(radius, 40, 16)
        : lumpy(new THREE.CylinderGeometry(radius, radius, 0.014, 48, 1), 0.02, 6);
      const m = new THREE.Mesh(geo, mat);
      if (puffed) m.scale.y = puffed;
      m.position.set(i * 0.05, (puffed ? radius * puffed * 0.7 : 0.008) + i * 0.018, i * 0.03);
      m.rotation.y = range(0, 6);
      g.add(m);
    }
    return shadow(g);
  }
  function appalam() {
    const geo = lumpy(new THREE.CylinderGeometry(0.26, 0.26, 0.008, 64, 1), 0.03, 10);
    const m = new THREE.Mesh(geo, M.appalam);
    m.rotation.z = 0.35;
    m.position.y = 0.09;
    return shadow(new THREE.Group().add(m));
  }
  function tumbler(fill) {
    const g = new THREE.Group();
    g.add(new THREE.Mesh(davaraGeo, bowlBrass));
    const t = new THREE.Mesh(tumblerGeo, brass);
    t.position.set(0, 0.012, 0);
    g.add(t);
    const top = new THREE.Mesh(new THREE.CircleGeometry(0.085, 32), fill);
    top.rotation.x = -Math.PI / 2;
    top.position.y = 0.232;
    g.add(top);
    return shadow(g);
  }
  function fritters(n, mat = M.fried, size = 0.07) {
    const g = new THREE.Group();
    for (let i = 0; i < n; i++) {
      const m = new THREE.Mesh(lumpy(new THREE.IcosahedronGeometry(size, 3), 0.14, 14), mat);
      const a = range(0, 6.28),
        r = Math.sqrt(rand()) * 0.13;
      m.position.set(Math.cos(a) * r, size * 0.8 + (i > n * 0.6 ? size : 0), Math.sin(a) * r);
      m.scale.set(range(0.8, 1.3), range(0.6, 0.9), range(0.8, 1.2));
      g.add(m);
    }
    return shadow(g);
  }
  function murukku() {
    const pts = [];
    for (let t = 0; t < 5.5 * 6.28; t += 0.12) {
      const r = 0.015 + t * 0.0052;
      pts.push(new THREE.Vector3(Math.cos(t) * r, 0.02 + Math.sin(t * 7) * 0.004, Math.sin(t) * r));
    }
    const geo = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 400, 0.012, 6);
    return shadow(new THREE.Group().add(new THREE.Mesh(lumpy(geo, 0.04, 30), M.fried)));
  }
  function idiyappam() {
    const g = new THREE.Group();
    const geo = new THREE.TorusGeometry(0.004, 0.003, 3, 8);
    const inst = new THREE.InstancedMesh(new THREE.TorusKnotGeometry(0.07, 0.004, 120, 4, 3, 7), M.rice, lite ? 8 : 14);
    const d = new THREE.Object3D();
    for (let i = 0; i < inst.count; i++) {
      d.position.set(range(-0.06, 0.06), 0.03 + range(0, 0.04), range(-0.06, 0.06));
      d.rotation.set(range(-0.6, 0.6), range(0, 6), range(-0.6, 0.6));
      d.scale.set(1.4, 0.5, 1.4);
      d.updateMatrix();
      inst.setMatrixAt(i, d.matrix);
    }
    geo.dispose();
    g.add(inst);
    return shadow(g);
  }
  function sweets(kind) {
    if (kind === "mysorePak") {
      const g = new THREE.Group();
      for (let i = 0; i < 4; i++) {
        const m = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.07, 0.1), M.mysorePak);
        m.position.set((i % 2) * 0.11 - 0.055, 0.035 + (i > 1 ? 0 : 0), Math.floor(i / 2) * 0.11 - 0.055);
        m.rotation.y = range(-0.2, 0.2);
        g.add(m);
      }
      return shadow(g);
    }
    const g = new THREE.Group();
    for (let i = 0; i < 3; i++) {
      const m = new THREE.Mesh(lumpy(new THREE.SphereGeometry(0.065, 28, 18), 0.03, 20), M.ladoo);
      const a = (i / 3) * 6.28;
      m.position.set(Math.cos(a) * 0.07, 0.06, Math.sin(a) * 0.07);
      g.add(m);
    }
    return shadow(g);
  }
  function banana(length = 1.25, width = 0.62) {
    const m = new THREE.Mesh(leafGeo, leafMat);
    m.scale.set(width, 1, length / 2);
    m.position.y = 0.01;
    m.receiveShadow = true;
    return m;
  }

  // ---------- arrangements ----------
  // Each entry: [key, builder, angle on ring (deg) or [x, z], ring radius]
  const ring = (deg, r = 0.76) => [Math.cos((deg * Math.PI) / 180) * r, Math.sin((deg * Math.PI) / 180) * r];
  const recipes = {
    lunch: () => [
      ["leaf", () => banana(1.3, 0.7), [0, 0.02]],
      ["rice", () => riceMound(), [-0.04, 0.02]],
      ["appalam", appalam, [0.26, 0.2]],
      ["sambar", () => katori(M.sambar, { chunks: 6 }), ring(270)],
      ["rasam", () => katori(M.rasam, { level: 0.086 }), ring(315)],
      ["poriyal", () => katori(M.poriyal, { mound: true, chunks: 10 }), ring(0)],
      ["kootu", () => katori(M.kootu, { mound: true, peas: 10 }), ring(45)],
      ["payasam", () => katori(M.payasam, { cashews: 5, leaf: false }), ring(90)],
      ["avial", () => katori(M.avial, { mound: true, chunks: 12 }), ring(135)],
      ["curd", () => katori(M.curd, { leaf: false }), ring(180)],
      ["pickle", () => katori(M.pickle, { chunks: 4, leaf: false }), ring(225)],
    ],
    breakfast: () => [
      ["leaf", () => banana(1.3, 0.7), [0, 0], 0.5],
      ["idli", () => idli(3), [-0.12, 0.08]],
      ["vada", () => vada(1), [0.2, -0.22]],
      ["dosa", () => dosa(1.05), [0.05, 0.42], 0.25],
      ["sambar", () => katori(M.sambar, { chunks: 6 }), ring(250)],
      ["chutney", () => katori(M.chutney, { leaf: true }), ring(300)],
      ["red-chutney", () => katori(M.redChutney, { leaf: false }), ring(345)],
      ["green-chutney", () => katori(M.greenChutney, { leaf: false }), ring(30)],
      ["pongal", () => katori(M.pongal, { mound: true, cashews: 4 }), ring(190)],
      ["coffee", () => tumbler(M.coffee), ring(140, 0.74)],
    ],
    snacks: () => [
      ["leaf", () => banana(1.2, 0.66), [0, 0], 1.2],
      ["vada", () => vada(2), [-0.18, -0.12]],
      ["bonda", () => fritters(3, M.vada, 0.075), [0.22, -0.1]],
      ["pakoda", () => fritters(9, M.fried, 0.045), [0.02, 0.24]],
      ["murukku", murukku, [-0.32, 0.3]],
      ["sweet", () => sweets("ladoo"), ring(60, 0.72)],
      ["chutney", () => katori(M.chutney), ring(240)],
      ["coffee", () => tumbler(M.coffee), ring(300, 0.74)],
      ["tea", () => tumbler(M.tea), ring(0, 0.74)],
      ["mysore-pak", () => sweets("mysorePak"), ring(150, 0.72)],
    ],
    dinner: () => [
      ["leaf", () => banana(1.25, 0.68), [0, 0], 2.1],
      ["chapati", () => flat(M.chapati, 0.26, 2), [-0.12, 0.05]],
      ["dosa", () => dosa(0.9), [0.12, -0.28], -0.3],
      ["appam", () => flat(M.appam, 0.2, 1, 0.12), [0.28, 0.22]],
      ["idiyappam", idiyappam, ring(200, 0.72)],
      ["kurma", () => katori(M.kurma, { chunks: 8, peas: 6 }), ring(250)],
      ["paneer", () => katori(M.paneerGravy, { paneer: 6 }), ring(300)],
      ["biryani", () => katori(M.biryani, { mound: true, chunks: 6 }), ring(350)],
      ["payasam", () => katori(M.payasam, { cashews: 5, leaf: false }), ring(40)],
      ["jamun", () => katori(M.syrup, { balls: 3, leaf: false, level: 0.07 }), ring(90)],
      ["poori", () => flat(M.poori, 0.15, 1, 0.3), ring(145, 0.74)],
    ],
  };

  const plate = shadow(new THREE.Mesh(plateGeo, brass));
  plate.castShadow = false;
  spin.add(plate);
  const contact = new THREE.Mesh(
    new THREE.CircleGeometry(1.6, 48),
    new THREE.MeshBasicMaterial({
      map: canvasTexture(128, (g, s) => {
        const r = g.createRadialGradient(s / 2, s / 2, s * 0.2, s / 2, s / 2, s / 2);
        r.addColorStop(0, "rgba(0,0,0,0.55)");
        r.addColorStop(0.6, "rgba(0,0,0,0.2)");
        r.addColorStop(1, "rgba(0,0,0,0)");
        g.fillStyle = r;
        g.fillRect(0, 0, s, s);
      }),
      transparent: true,
      depthWrite: false,
    }),
  );
  contact.rotation.x = -Math.PI / 2;
  contact.position.y = -0.03;
  world.add(contact);

  // Gold motes drifting around the plate.
  const motes = (() => {
    const n = lite ? 60 : 140,
      pos = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      const a = range(0, 6.28),
        r = range(1.2, 2.4);
      pos.set([Math.cos(a) * r, range(-0.2, 1.4), Math.sin(a) * r], i * 3);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    const sprite = canvasTexture(64, (g, s) => {
      const r = g.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2);
      r.addColorStop(0, "rgba(255,226,140,1)");
      r.addColorStop(0.3, "rgba(212,160,23,0.6)");
      r.addColorStop(1, "rgba(212,160,23,0)");
      g.fillStyle = r;
      g.fillRect(0, 0, s, s);
    });
    return new THREE.Points(
      geo,
      new THREE.PointsMaterial({
        size: 0.05,
        map: sprite,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      }),
    );
  })();
  world.add(motes);

  const halo = new THREE.Mesh(
    new THREE.RingGeometry(0.205, 0.25, 64),
    new THREE.MeshBasicMaterial({ color: 0xf5d77a, transparent: true, opacity: 0, depthWrite: false }),
  );
  halo.rotation.x = -Math.PI / 2;

  const built = {};
  let current = null,
    model = null;
  function build(name) {
    if (built[name]) return built[name];
    seed = 11 + name.length * 97;
    const group = new THREE.Group(),
      items = {};
    for (const [key, make, [x, z], rot = 0, scale = 1] of recipes[name]()) {
      const o = make();
      o.position.set(x, 0.016, z);
      o.rotation.y = rot;
      if (scale !== 1) o.scale.setScalar(scale);
      o.userData = { key, base: o.position.y };
      group.add(o);
      items[key] = o;
    }
    group.scale.setScalar(0.001);
    spin.add(group);
    return (built[name] = { group, items, name });
  }

  // ---------- view state ----------
  const state = {
    frame: { x: 0, y: 0, size: 300 },
    target: { x: 0, y: 0, size: 300 },
    tilt: 0.62,
    targetTilt: 0.62,
    turn: 0,
    targetTurn: 0,
    pointer: { x: 0, y: 0 },
    highlight: null,
    idle: !options.still,
    width: 1,
    height: 1,
  };
  const clock = new THREE.Timer();
  // Frame governor: when frames stay slow, lower the pixel ratio, then stop the idle spin
  // so the scene only renders when something changes.
  const governor = { samples: 0, total: 0, level: 0 };
  let ratioCap = lite ? 1.3 : 1.8;
  function govern(raw) {
    if (governor.level >= 2 || raw > 0.5) return; // ignore tab switches and long pauses
    governor.samples++;
    governor.total += raw;
    if (governor.samples < 45) return;
    const average = governor.total / governor.samples;
    governor.samples = governor.total = 0;
    if (average < 0.04) return;
    governor.level++;
    if (governor.level === 1) {
      ratioCap = 1;
      resize();
    } else {
      state.idle = false;
      dirty = true;
    }
  }
  let raf = 0,
    running = false,
    dirty = true,
    swap = null;

  function resize() {
    const w = canvas.clientWidth || innerWidth,
      h = canvas.clientHeight || innerHeight;
    state.width = w;
    state.height = h;
    renderer.setPixelRatio(Math.min(devicePixelRatio || 1, ratioCap));
    renderer.setSize(w, h, false);
    dirty = true;
  }
  function placeCamera() {
    const f = state.frame,
      h = state.height,
      w = state.width;
    // Fit a 2.5-unit plate (with rim and garnish) into `size` CSS pixels.
    const worldPerPx = 2.5 / Math.max(f.size, 40);
    const dist = (h * worldPerPx) / 2 / Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
    camera.aspect = w / h;
    camera.position.set(0, Math.sin(state.tilt) * dist, Math.cos(state.tilt) * dist);
    camera.lookAt(0, 0.05, 0);
    camera.setViewOffset(w, h, w / 2 - f.x, h / 2 - f.y, w, h);
    camera.updateProjectionMatrix();
  }
  function tick() {
    raf = requestAnimationFrame(tick);
    clock.update();
    const raw = clock.getDelta();
    const dt = Math.min(raw, 0.05),
      t = clock.getElapsed(),
      k = 1 - Math.pow(0.0015, dt);
    let moving = false;
    for (const p of ["x", "y", "size"]) {
      const d = state.target[p] - state.frame[p];
      if (Math.abs(d) > 0.3) moving = true;
      state.frame[p] += d * k;
    }
    state.tilt += (state.targetTilt - state.tilt) * k;
    state.turn += (state.targetTurn - state.turn) * k;
    if (state.idle) spin.rotation.y += dt * 0.06;
    world.rotation.y = state.turn + state.pointer.x * 0.18;
    world.rotation.x = state.pointer.y * 0.06;
    motes.rotation.y = t * 0.02;
    motes.position.y = Math.sin(t * 0.4) * 0.05;
    if (swap) {
      swap.t = Math.min(1, swap.t + dt * 1.6);
      const e = swap.t < 0.5 ? 1 - swap.t * 2 : 0,
        f = swap.t >= 0.5 ? (swap.t - 0.5) * 2 : 0;
      if (swap.from) swap.from.group.scale.setScalar(Math.max(0.001, easeOut(e)));
      swap.to.group.scale.setScalar(Math.max(0.001, easeOutBack(f)));
      if (swap.from) swap.from.group.visible = swap.t < 0.5;
      swap.to.group.visible = swap.t >= 0.5;
      if (swap.t >= 1) swap = null;
      moving = true;
    }
    if (current) {
      for (const o of Object.values(current.items)) {
        const on = state.highlight === o.userData.key;
        const goal = o.userData.base + (on ? 0.09 : 0);
        o.position.y += (goal - o.position.y) * k;
      }
      const target = state.highlight && current.items[state.highlight];
      halo.material.opacity += ((target ? 0.75 + Math.sin(t * 3) * 0.2 : 0) - halo.material.opacity) * k;
      if (target) {
        if (halo.parent !== current.group) current.group.add(halo);
        halo.position.set(target.position.x, 0.03, target.position.z);
        halo.scale.setScalar(target.userData.key === "rice" ? 1.75 : 1.05);
      }
    }
    if (moving || dirty || state.idle || swap || halo.material.opacity > 0.01) {
      placeCamera();
      renderer.render(scene, camera);
      dirty = false;
      govern(raw);
    }
  }
  const easeOut = (x) => 1 - Math.pow(1 - x, 3);
  const easeOutBack = (x) => 1 + 2.2 * Math.pow(x - 1, 3) + 1.2 * Math.pow(x - 1, 2);

  const api = {
    setArrangement(name) {
      if (model || !recipes[name] || current?.name === name) return;
      const next = build(name);
      swap = { from: current, to: next, t: current ? 0 : 0.5 };
      current = next;
      state.highlight = null;
      dirty = true;
    },
    // Screen-space placement in CSS pixels relative to the canvas.
    setFrame(frame, instant = false) {
      Object.assign(state.target, frame);
      if (instant) Object.assign(state.frame, frame);
      dirty = true;
    },
    setView({ tilt, turn } = {}) {
      if (tilt != null) state.targetTilt = tilt;
      if (turn != null) state.targetTurn = turn;
    },
    setPointer(x, y) {
      state.pointer.x = x;
      state.pointer.y = y;
      dirty = true;
    },
    highlight(key) {
      state.highlight = current?.items[key] ? key : null;
      return !!state.highlight;
    },
    has(key) {
      return !!current?.items[key];
    },
    get hasModel() {
      return !!model;
    },
    setIdle(on) {
      state.idle = on && governor.level < 2;
    },
    async useModel(url) {
      const { GLTFLoader } = await import("/vendor/three.js");
      const gltf = await new GLTFLoader().loadAsync(url);
      const root = gltf.scene;
      const box = new THREE.Box3().setFromObject(root),
        size = box.getSize(new THREE.Vector3()),
        centre = box.getCenter(new THREE.Vector3());
      root.position.sub(centre).add(new THREE.Vector3(0, size.y / 2, 0));
      const holder = shadow(new THREE.Group().add(root));
      holder.scale.setScalar(2.2 / Math.max(size.x, size.z));
      for (const b of Object.values(built)) b.group.visible = false;
      plate.visible = false;
      spin.add(holder);
      model = holder;
      current = null;
      dirty = true;
    },
    start() {
      if (running) return;
      running = true;
      clock.update();
      tick();
    },
    stop() {
      running = false;
      cancelAnimationFrame(raf);
    },
    resize,
    renderOnce() {
      placeCamera();
      renderer.render(scene, camera);
    },
    dispose() {
      api.stop();
      scene.traverse((o) => {
        o.geometry?.dispose();
        for (const m of [].concat(o.material || [])) {
          for (const v of Object.values(m)) if (v?.isTexture) v.dispose();
          m.dispose();
        }
      });
      renderer.dispose();
    },
  };
  resize();
  return api;
}

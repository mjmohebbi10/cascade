import * as T from 'three';
import { RoundedBoxGeometry } from '/examples/jsm/geometries/RoundedBoxGeometry.js';
const renderer = new T.WebGLRenderer({ alpha: true, antialias: true, preserveDrawingBuffer: true });
renderer.setSize(900, 1080);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = T.PCFSoftShadowMap;
const scene = new T.Scene();
const cam = new T.OrthographicCamera(-3.2, 3.2, 3.84, -3.84, 0.1, 120);
const key = new T.DirectionalLight(0xfff5e4, 2.45);
key.position.set(-5, 10, 4);
key.castShadow = true;
Object.assign(key.shadow.camera, { left: -5, right: 5, top: 5, bottom: -5, near: 0.1, far: 25 });
key.shadow.mapSize.set(2048, 2048);
key.shadow.bias = -0.0003;
key.shadow.normalBias = 0.018;
key.shadow.radius = 3;
const rim = new T.DirectionalLight(0xbef5ff, 1.85);
rim.position.set(2, 4, -7);
const fill = new T.DirectionalLight(0xceebff, 0.43);
fill.position.set(8, 1, 2);
scene.add(key, new T.HemisphereLight(0xfffaff, 0x8aaee6, 1.55), rim, fill);
const V = T.Vector3,
  pi = Math.PI;
const white = 0xe7f5fc,
  metal = 0x6287af,
  blue = 0x1975dc,
  glass = 0x175891,
  ink = 0x22395b,
  shadow = 0x142b49,
  cyan = 0x32eddf,
  red = 0xff4134,
  gold = 0xffb634,
  green = 0x70c94b;
let root;
const materials = new Map();
function mat(c) {
  if (c.isMaterial) return c;
  if (!materials.has(c))
    materials.set(c, new T.MeshStandardMaterial({ color: c, roughness: 0.59, metalness: 0.04 }));
  return materials.get(c);
}
function add(geo, c, x, y, z, p = root) {
  const m = new T.Mesh(geo, mat(c));
  m.position.set(x, y, z);
  m.receiveShadow = true;
  m.castShadow = true;
  p.add(m);
  return m;
}
function box(x, y, z, w, h, d, c, r = 0.03, p) {
  return add(r > 0 ? new RoundedBoxGeometry(w, h, d, 2, r) : new T.BoxGeometry(w, h, d), c, x, y, z, p);
}
function cyl(x, y, z, r, h, c, s = r, p, faces = 24) {
  return add(new T.CylinderGeometry(s, r, h, faces), c, x, y, z, p);
}
function ball(x, y, z, w, h, d, c, p) {
  const a = add(new T.SphereGeometry(1, 24, 18), c, x, y, z, p);
  a.scale.set(w, h, d);
  return a;
}
function group(x, y, z, parent = root) {
  let g = new T.Group();
  g.position.set(x, y, z);
  parent.add(g);
  return g;
}
function pole(a, b, r, c, p, r2 = r) {
  const u = new V(...a),
    v = new V(...b),
    d = v.clone().sub(u);
  const m = cyl(...u.addScaledVector(d, 0.5).toArray(), r, d.length(), c, r2, p, 12);
  m.quaternion.setFromUnitVectors(new V(0, 1, 0), d.normalize());
  return m;
}
function path(points, r, c, p) {
  return add(
    new T.TubeGeometry(new T.CatmullRomCurve3(points.map((pt) => new V(...pt))), 24, r, 10),
    c,
    0,
    0,
    0,
    p,
  );
}
function shape(points, depth, c, bevel = 0.02, p) {
  const f = new T.Shape(points.map((v) => new T.Vector2(...v)));
  f.closePath();
  return add(
    new T.ExtrudeGeometry(f, {
      depth,
      bevelEnabled: !!bevel,
      bevelSegments: 3,
      steps: 1,
      bevelSize: bevel,
      bevelThickness: bevel,
    }),
    c,
    0,
    0,
    -depth / 2,
    p,
  );
}
const grad = document.createElement('canvas');
grad.width = grad.height = 128;
const ctx = grad.getContext('2d');
const gr = ctx.createRadialGradient(64, 64, 1, 64, 64, 64);
gr.addColorStop(0, 'rgba(6,32,53,0.6)');
gr.addColorStop(0.6, 'rgba(6,32,53,0.29)');
gr.addColorStop(1, 'rgba(6,32,53,0)');
ctx.fillStyle = gr;
ctx.fillRect(0, 0, 128, 128);
const ao = new T.MeshBasicMaterial({
  map: new T.CanvasTexture(grad),
  transparent: true,
  depthWrite: false,
});
function shade(x, z, w, d, y = 0.012) {
  let s = add(new T.PlaneGeometry(w, d), ao, x, y, z);
  s.rotation.x = -pi / 2;
  s.castShadow = false;
}
function tile(grass = 0x55bb87, band = 0x36ffdc) {
  box(0, -0.41, 0, 3.95, 0.44, 3.95, ink, 0.23);
  box(0, -0.27, 0, 4.04, 0.13, 4.04, new T.MeshBasicMaterial({ color: band }), 0.065);
  box(0, -0.17, 0, 4.09, 0.19, 4.09, metal, 0.09);
  box(0, -0.095, 0, 4.08, 0.21, 4.08, grass, 0.1);
}
function pine(x, z, h = 1) {
  shade(x, z, h, h);
  cyl(x, h * 0.18, z, 0.07 * h, 0.36 * h, 0x885339);
  for (let i = 0; i < 3; i++)
    cyl(
      x,
      h * (0.42 + i * 0.19),
      z,
      h * (0.325 - i * 0.05),
      h * 0.48,
      [0x087757, 0x0ba96c, 0x63ce67][i],
      0.012,
      root,
      9,
    );
}
function tree(x, z, s = 1) {
  shade(x, z, s, s);
  cyl(x, s * 0.3, z, 0.065, s * 0.52, 0x6f483a);
  ball(x, s * 0.68, z, 0.33 * s, 0.415 * s, 0.33 * s, green);
  ball(x - 0.06, s * 0.84, z, 0.25 * s, 0.31 * s, 0.245 * s, 0x93da4c);
}
function bush(x, z, s = 0.3) {
  shade(x, z, s * 3, s * 3);
  ball(x, 0.12, z, s, s * 0.9, s, 0x40ba51);
  ball(x + 0.19, 0.1, z + 0.04, s * 0.69, s * 0.78, s * 0.7, 0x8cd63c);
}
function wind() {
  tile(0x69cc80);
  function turbine(x, z, h, angle, size) {
    shade(x, z, 1.2, 1.2);
    cyl(x, 0.11, z, 0.31, 0.22, metal);
    cyl(x, 0.245, z, 0.24, 0.14, white);
    cyl(x, h / 2 + 0.12, z, 0.134, h, white, 0.076);
    const g = group(x, h, z);
    g.rotation.y = 0.37;
    box(0, 0, -0.02, 0.32, 0.32, 0.61, white, 0.105, g);
    box(0, 0, -0.26, 0.33, 0.23, 0.12, 0x3987e7, 0.05, g);
    for (let i = 0; i < 3; i++) {
      let b = group(0, 0, 0.295, g);
      b.rotation.z = angle + (i * pi * 2) / 3;
      b.scale.setScalar(size);
      shape(
        [
          [-0.05, 0.05],
          [-0.088, 0.42],
          [0.064, 1.24],
          [0.1, 1.33],
          [0.122, 0.44],
          [0.05, 0.09],
        ],
        0.068,
        white,
        0.016,
        b,
      );
      shape(
        [
          [0.048, 1.1],
          [0.112, 1.1],
          [0.1, 1.33],
          [0.064, 1.24],
        ],
        0.083,
        0x177cee,
        0.009,
        b,
      );
    }
    ball(0, 0, 0.34, 0.155, 0.155, 0.17, blue, g);
  }
  box(0.18, 0.018, 0.34, 0.39, 0.036, 3.2, 0xb9d9b7);
  turbine(-0.9, -0.3, 3.03, -0.25, 1.07);
  turbine(0.97, -0.9, 2.15, 0.4, 0.78);
  pine(-1.54, 0.92, 1.18);
  pine(-1.14, 1.39, 0.84);
  tree(1.53, 0.5, 0.88);
  bush(0.83, 1.47);
  box(0.4, 0.26, 0.77, 0.9, 0.54, 0.77, white);
  box(0.4, 0.56, 0.77, 1, 0.13, 0.85, blue);
  box(0.53, 0.24, 1.165, 0.32, 0.42, 0.06, ink);
}
function solar() {
  tile(0x9acd65);
  for (let j = 0; j < 2; j++)
    for (let i = 0; i < 2; i++) {
      const x = -0.95 + i * 1.8,
        z = -1.05 + j * 1.51;
      shade(x, z, 2, 1.75);
      cyl(x, 0.3, z, 0.11, 0.65, metal);
      const g = group(x, 0.69, z);
      g.rotation.x = 0.51;
      box(0, 0, 0, 1.65, 0.11, 1.32, white, 0.045, g);
      for (let a = -1; a < 2; a++)
        for (let b = -1; b < 2; b++)
          box(
            a * 0.53,
            0.065,
            b * 0.412,
            0.497,
            0.034,
            0.38,
            (a + b + j) % 2 ? 0x2253b9 : 0x1576da,
            0.012,
            g,
          );
    }
  pine(-1.6, 1.58, 0.97);
  bush(0.87, 1.64, 0.21);
  box(-0.31, 0.28, 1.57, 1.07, 0.55, 0.52, 0xffaf24);
  box(-0.31, 0.58, 1.57, 1.08, 0.08, 0.54, white);
  for (let i = 0; i < 4; i++) box(-0.65 + i * 0.15, 0.3, 1.835, 0.075, 0.3, 0.02, ink);
}
function bolt(p, c = gold) {
  return shape(
    [
      [0.08, 1],
      [-0.64, -0.13],
      [-0.088, -0.13],
      [-0.32, -1],
      [0.68, 0.24],
      [0.105, 0.24],
      [0.42, 1],
    ],
    0.18,
    c,
    0.04,
    p,
  );
}
function relay() {
  tile(0x809bbb);
  box(0, 0.06, 0, 3.52, 0.12, 3.47, 0xa7bbcf, 0.12);
  let g = group(-0.4, 0.09, -0.51);
  function post(h, s, side) {
    let t = h < 2 ? 0.64 - h * 0.205 : 0.23;
    return [s * t, h, side * t];
  }
  for (let s of [-1, 1])
    for (let d of [-1, 1]) {
      box(s * 0.64, 0.1, d * 0.64, 0.33, 0.22, 0.33, white, 0.03, g);
      pole(post(0, s, d), post(2, s, d), 0.075, 0x96b9df, g);
      pole(post(2, s, d), [0, 3.5, 0], 0.065, 0x96b9df, g);
      for (let h = 0; h < 2; h += 0.5) {
        pole(post(h, s, d), post(h + 0.5, -s, d), 0.04, 0xc9def5, g);
        pole(post(h, s, d), post(h + 0.5, s, -d), 0.042, 0x96b9df, g);
      }
    }
  for (let j = 0; j < 2; j++) {
    let y = 2.05 + j * 0.78;
    box(0, y, 0, 3.2 - j * 0.72, 0.15, 0.18, ink, 0.032, g);
    for (let s of [-1, 1]) {
      let x = s * (1.4 - j * 0.36);
      pole([0, y + 0.49, 0], [x, y, 0], 0.057, 0x96b9df, g);
      for (let n = 0; n < 3; n++) cyl(x, y - 0.14 - 0.1 * n, 0, 0.117, 0.075, 0x28deff, 0.083, g);
      path(
        [
          [x, y - 0.34, 0],
          [x, 0.91, 0.88],
          [x * 0.8, 0.92, 1.55],
        ],
        0.024,
        0x96b9df,
        g,
      );
    }
  }
  for (let i = 0; i < 3; i++) {
    let x = -1.17 + i * 0.86;
    shade(x, 1, 1.64, 1.31, 0.13);
    box(x, 0.51, 1, 0.76, 0.78, 0.91, 0xf79517, 0.08);
    box(x, 0.94, 1, 0.8, 0.13, 0.93, gold);
    for (let j = -1; j <= 1; j++) {
      box(x + j * 0.18, 0.53, 1.46, 0.09, 0.49, 0.04, 0x975127);
      cyl(x + j * 0.23, 1.15, 1, 0.074, 0.26, metal);
    }
  }
  box(1.32, 0.77, 0, 0.93, 1.48, 1.71, 0xfba31a, 0.1);
  box(1.32, 1.55, 0, 1, 0.16, 1.8, white, 0.05);
  box(1.8, 0.8, 0, 0.065, 1.14, 1.25, ink, 0.02);
  const b = group(1.86, 0.8, 0);
  b.rotation.y = pi / 2;
  b.scale.setScalar(0.47);
  bolt(b);
  for (let j = -1; j <= 1; j++) box(1.34, 0.83 + j * 0.21, 0.86, 0.53, 0.09, 0.035, ink);
}
function tower(x, z, w, d, h, c, windowColor = glass) {
  shade(x, z, w * 1.82, d * 1.8);
  box(x, h / 2, z, w, h, d, c, 0.067);
  for (let j = 0.51; j < h - 0.25; j += 0.435) {
    box(x, j, z, w + 0.014, 0.26, d + 0.014, windowColor, 0.043);
    if (c !== white)
      for (let a = -1; a <= 1; a++) {
        box(x + w * 0.27 * a, j, z + d / 2 + 0.007, 0.037, 0.31, 0.02, c, 0.005);
        box(x + w / 2 + 0.009, j, z + d * 0.27 * a, 0.03, 0.31, 0.039, c, 0.005);
      }
  }
  box(x, h + 0.045, z, w + 0.055, 0.11, d + 0.055, c);
  box(x, h + 0.103, z, w * 0.83, 0.04, d * 0.83, metal);
  box(x - w * 0.16, h + 0.192, z, 0.38, 0.19, 0.39, white);
}
function city() {
  tile(0x7693ad);
  tower(-1.03, -0.32, 1.02, 1.45, 2.56, 0x6ed5fa, 0x146ad4);
  tower(0.26, -0.76, 1.17, 1.35, 3.74, 0x298eef, 0x124a9d);
  tower(1.29, 0.31, 0.97, 1.14, 2.17, 0x64ecde, 0x13658b);
  tower(-0.36, 0.93, 1.27, 1, 1.67, white, 0x2665b0);
  cyl(0.52, 4.13, -0.67, 0.041, 0.8, metal);
  ball(0.52, 4.56, -0.67, 0.065, 0.07, 0.065, red);
  pine(-1.54, 1.2, 1.12);
  tree(1.42, 1.43, 1);
  tree(0.77, 1.36, 0.75);
}
function hospital() {
  tile(0x80bd93);
  box(0, 0.03, 0, 2.5, 0.06, 4, 0xc7ded7);
  tower(-0.3, -0.51, 2.1, 1.85, 2.74, white, 0x3599d6);
  tower(1.17, 0.1, 0.96, 1.86, 1.46, white, 0x1483cc);
  box(-0.3, 0.74, 0.73, 2.05, 1.51, 1, white);
  box(-0.29, 0.45, 1.29, 0.95, 0.91, 0.17, glass);
  box(-0.3, 0.47, 1.387, 0.049, 0.9, 0.041, white);
  box(-0.3, 0.99, 1.25, 1.7, 0.17, 0.68, red);
  function cross(x, y, z, r) {
    const g = group(x, y, z);
    g.rotation.y = r;
    box(0, 0, 0, 1.14, 1.14, 0.19, white, 0.15, g);
    box(0, 0, 0.12, 0.88, 0.31, 0.08, red, 0.023, g);
    box(0, 0, 0.12, 0.31, 0.88, 0.09, red, 0.02, g);
  }
  cross(-0.3, 2.4, 0.51, 0);
  cross(0.81, 2.36, -0.39, pi / 2);
  tree(-1.61, 0.12, 1.4);
  pine(-1.43, 1.19, 1.02);
  bush(0.84, 1.53);
  box(0.82, 1.46, 0.3, 0.09, 0.14, 1, red);
}
function house(x, z, h, c, w = 1.35) {
  shade(x, z, 2.36, 2.35);
  const g = group(x, 0, z);
  box(0, h / 2, 0, w, h, 1.36, 0xffedc4, 0.035, g);
  for (let i = 0; i < 3; i++) {
    box(w / 2, h * 0.58, -0.44 + i * 0.42, 0.05, 0.35, 0.26, glass, 0.009, g);
  }
  box(0.24, 0.36, 0.685, 0.32, 0.71, 0.066, 0x1d607a, 0.01, g);
  box(-0.28, 0.53, 0.686, 0.38, 0.36, 0.07, 0x51bfef, 0.01, g);
  box(0, 0.102, 0.8, w * 0.79, 0.15, 0.32, white, 0.02, g);
  let roof = group(0, h, 0, g);
  roof.rotation.y = pi / 2;
  shape(
    [
      [-0.68, 0],
      [0, 0.59],
      [0.68, 0],
    ],
    w,
    0xffedc4,
    0.001,
    roof,
  );
  for (let s of [-1, 1]) {
    let slab = box(s * 0.387, 0.25, 0, 1.131, 0.146, w + 0.21, c, 0.045, roof);
    slab.rotation.z = -s * 0.71;
    for (let j = -2; j <= 2; j++)
      box(s * 0.387, 0.316, (j * w) / 5, 1.122, 0.06, 0.06, c, 0.013, roof).rotation.z = -s * 0.71;
  }
  box(0.31, 0.49, -0.14, 0.24, 0.71, 0.24, white, 0.012, roof);
}
function homes() {
  tile(0x6ac865);
  box(0.12, 0.023, 0, 0.52, 0.052, 3.95, 0xf4d092);
  house(-0.93, -0.55, 1.37, 0xfd5b2d);
  house(0.88, 0.48, 1.11, 0xff8031, 1.25);
  pine(-1.5, 0.85, 1.43);
  tree(-0.7, 1.41, 1.02);
  pine(1.47, -1.11, 1.65);
  pine(0.72, -1.4, 1.1);
  bush(1.44, 1.6, 0.172);
}
function factory() {
  tile(0x97a9be);
  box(0, 0.65, 0.21, 3.12, 1.28, 2.57, 0xdf7333);
  for (let i = -1; i <= 1; i++) {
    const x = i * 0.98;
    cyl(x, 1.64, -0.82, 0.281, 3.11, 0xe45336, 0.216);
    for (let j = 0; j <= 1; j++) cyl(x, 2.49 + 0.44 * j, -0.82, 0.25, 0.24, white, 0.244);
    cyl(x, 3.2, -0.82, 0.25, 0.11, ink);
    cyl(x, 3.256, -0.82, 0.165, 0.03, shadow);
    box(x, 0.76, 1.503, 0.74, 0.62, 0.05, glass);
    box(x, 1.47, 0.62, 0.97, 0.22, 1.95, metal).rotation.z = 0.34;
  }
  box(1.57, 0.62, 0.26, 0.08, 0.86, 1.29, ink);
  for (let j = 0; j < 5; j++) box(1.62, 0.36 + j * 0.12, 0.26, 0.04, 0.057, 1, metal);
  bush(0.56, 1.74, 0.19);
  pine(-1.63, 1.42, 0.82);
}
function hydro() {
  tile(0x249ae4);
  for (let i = -1; i <= 1; i++) {
    box(i * 1.06, 0.89, 0, 1.06, 1.9, 0.85, 0x8ea1bb);
    box(i * 1.06, 0.9, 0.44, 0.75, 1.62, 0.12, ink);
    box(i * 1.06, 0.8, 0.53, 0.65, 1.3, 0.16, 0x22cdf3).rotation.x = -0.16;
    for (let a = -1; a <= 1; a++)
      ball(i * 1.06 + a * 0.21, 0.14, 0.8 + Math.abs(a) * 0.12, 0.27, 0.23, 0.31, 0xe7faff);
  }
  box(0, 1.91, 0, 3.6, 0.22, 0.93, white);
  box(0.73, 2.29, 0, 1.08, 0.6, 0.79, gold);
  box(0.73, 2.61, 0, 1.17, 0.13, 0.82, blue);
  for (let s of [-1, 1]) {
    cyl(1.68 * s, 0.58, -0.46, 0.52, 1.2, 0x65b67a, 0.44, root, 7);
    let g = group(1.68 * s, 1.17, -0.46);
    cyl(0, 0.4, 0, 0.35, 0.97, green, 0, g, 7);
  }
}
function battery() {
  box(0, 0, 0, 2.46, 3.42, 1.65, 0x3762b3, 0.29);
  box(0, 0.03, 0.822, 2.1, 2.9, 0.12, 0x8cc7ff, 0.12);
  box(0, 1.723, 0, 1.17, 0.59, 0.98, 0xccedff, 0.14);
  for (let i = -1; i <= 1; i++) box(0, 0.84 * i, 0.944, 1.74, 0.625, 0.21, 0x1461de, 0.07);
  const g = group(0, 0, 1.25);
  g.scale.setScalar(1.2);
  bolt(g, white);
}
function shield() {
  const pts = [
    [0, -1.94],
    [-1.22, -1],
    [-1.53, -0.17],
    [-1.53, 1.25],
    [0, 1.81],
    [1.53, 1.25],
    [1.53, -0.17],
    [1.22, -1],
  ];
  shape(pts, 0.44, 0x9359fa, 0.115);
  shape(pts, 0.48, 0xad79ff, 0.06).position.z = -0.17;
  const g = group(0, 0, 0.34);
  g.scale.setScalar(0.79);
  shape(pts, 0.42, 0x7437e4, 0.065, g);
  const b = group(0, 0, 0.82);
  b.scale.setScalar(1.04);
  bolt(b, white);
}
function cable() {
  path(
    [
      [-1.54, 0.83, 0],
      [-1.9, 0.29, 0],
      [-1.77, -0.86, 0],
      [-0.58, -1.53, 0],
      [0.58, -1.22, 0],
      [0.64, 0.31, 0],
      [1.3, 0.89, 0],
    ],
    0.26,
    0x1ed5aa,
  );
  for (let i = 0; i < 2; i++) {
    let g = group(i ? 1.2 : -1.52, i ? 0.92 : 0.87, 0);
    g.rotation.z = i ? -1.01 : -0.48;
    box(0, 0.13, 0, 1.12, 1.03, 0.94, 0x39f2c8, 0.19, g);
    box(0, 0.59, 0, 1.32, 0.28, 1.04, 0xb6ffe8, 0.08, g);
    for (let v of [-1, 1]) box(0.29 * v, 0.99, 0, 0.208, 0.74, 0.32, gold, 0.05, g);
  }
}
function cloud() {
  [
    [-1.44, -0.05, 0, 0.84],
    [-0.62, 0.53, 0, 1.16],
    [0.63, 0.49, 0.17, 0.96],
    [1.38, 0.04, 0.04, 0.76],
    [-0.68, -0.24, 0.57, 0.69],
    [0.4, -0.22, 0.44, 0.79],
  ].forEach(([x, y, z, r]) => ball(x, y, z, r, r, r, 0x9aaaff));
  box(-0.02, -0.34, 0.08, 3.1, 1.18, 1.38, 0x9aaaff, 0.51);
  const p = group(0.09, -1.44, 1.07);
  p.rotation.z = -0.1;
  p.scale.setScalar(1.29);
  bolt(p, 0xffcb21);
  for (let i of [-1, 1])
    for (let j = 0; j <= 1; j++)
      pole(
        [i * (1.13 + j * 0.48) - 0.17, -1.16 - j * 0.27, 0.26],
        [i * (1.13 + j * 0.48) - 0.41, -1.72 - j * 0.27, 0.26],
        0.087,
        0x55d8ff,
      );
}
function generator() {
  box(0, 0, 0, 3.68, 2.75, 2.14, ink, 0.28);
  box(0, 0.2, 0, 3.72, 2.17, 2.18, 0xff8a22, 0.22);
  box(0, 0.09, 1.1, 3.11, 1.72, 0.2, shadow, 0.12);
  for (let i = -2; i <= 2; i++) box(-0.79, i * 0.27 + 0.09, 1.25, 1.17, 0.105, 0.21, metal, 0.035);
  const p = group(0.66, 0.05, 1.31);
  p.scale.setScalar(0.73);
  bolt(p, 0xffd042);
  box(0, -1.22, 0, 3.79, 0.33, 2.28, metal, 0.11);
  box(0, 1.57, 0, 1.62, 0.31, 0.42, ink, 0.09);
  for (const sign of [-1, 1]) box(sign * 0.69, 1.35, 0, 0.25, 0.54, 0.39, ink, 0.05);
}
function splitter() {
  path(
    [
      [0, -1.51, 0],
      [0, -0.28, 0],
      [-1.12, 0.27, 0],
      [-1.13, 1, 0],
    ],
    0.211,
    0x28c1ff,
  );
  path(
    [
      [0, -0.48, 0],
      [0, -0.28, 0],
      [1.12, 0.27, 0],
      [1.13, 1, 0],
    ],
    0.211,
    0x28c1ff,
  );
  for (const x of [-1.15, 1.15, 0]) {
    const g = group(x, x ? 1 : -1.34, 0);
    if (!x) g.rotation.z = pi;
    box(0, 0, 0, 1.12, 0.96, 0.89, 0x3275f2, 0.2, g);
    box(0, 0.36, 0, 1.18, 0.24, 0.94, 0x93e9ff, 0.085, g);
    for (const d of [-1, 1]) box(d * 0.28, 0.74, 0, 0.211, 0.6, 0.33, gold, 0.035, g);
  }
}
function rod() {
  cyl(0, -1.54, 0, 1.21, 0.43, ink);
  cyl(0, -1.27, 0, 1.14, 0.22, 0xff834c);
  cyl(0, -0.05, 0, 0.27, 2.69, white, 0.11);
  for (let i = 0; i < 3; i++) cyl(0, -0.95 + i * 0.32, 0, 0.61 - i * 0.08, 0.175, 0xff5339);
  ball(0, 1.02, 0, 0.35, 0.35, 0.35, gold);
  cyl(0, 1.56, 0, 0.15, 1.13, white, 0.015);
  for (const x of [-1, 1]) {
    const g = group(x * 1.12, 0.8, 0);
    g.rotation.z = x * -0.29;
    g.scale.setScalar(0.69);
    bolt(g, 0xffc92f);
  }
}
window.designs = {
  generator,
  splitter,
  rod,
  wind,
  solar,
  relay,
  hospital,
  city,
  homes,
  factory,
  hydro,
  battery,
  shield,
  cable,
  cloud,
};
window.renderArt = (name) => {
  if (root) scene.remove(root);
  root = new T.Group();
  scene.add(root);
  const icon = ['shield', 'cable', 'battery', 'cloud', 'splitter', 'generator', 'rod'].includes(name);
  const target = new V(0, icon ? (name === 'cloud' ? -0.41 : 0) : 1.07, 0);
  fill.intensity = icon ? 1.15 : 0.43;
  cam.zoom = icon ? 1.21 : 1;
  cam.position.copy(target).add(icon ? new V(name === 'cloud' ? 0.8 : 4, 3.25, 12) : new V(7, 7.4, 10.5));
  cam.lookAt(target);
  cam.updateProjectionMatrix();
  window.designs[name]();
  renderer.render(scene, cam);
  const canvas = document.createElement('canvas');
  canvas.width = icon ? 260 : 490;
  canvas.height = canvas.width * 1.2;
  const c = canvas.getContext('2d');
  c.imageSmoothingQuality = 'high';
  c.drawImage(renderer.domElement, 0, 0, canvas.width, canvas.height);
  return canvas.toDataURL('image/webp', 0.95);
};

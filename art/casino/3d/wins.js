// Big-win celebration art: chunky gold titles (BIG WIN, HUGE WIN!, ...), an open treasure
// chest spilling coins and gems, a wide heap of coins for the bottom of the screen, and
// loose gems for the particle bursts.
import { M, RoundedBoxGeometry, THREE, lathe, snapshot, text3d } from './kit.js';

let seed = 5;
const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);

const bronze = () => new THREE.MeshPhysicalMaterial({ color: 0x6a3208, metalness: 1, roughness: 0.32 });
const navy = () => new THREE.MeshPhysicalMaterial({ color: 0x0a1640, metalness: 0.6, roughness: 0.3, clearcoat: 1 });
const brightGold = () => new THREE.MeshPhysicalMaterial({ color: 0xffd860, metalness: 0.9, roughness: 0.22, clearcoat: 1, clearcoatRoughness: 0.06, emissive: 0xa86a10, emissiveIntensity: 0.55 });
const GEMS = { ruby: 0xe0102e, emerald: 0x12b050, sapphire: 0x1a4aff, amethyst: 0x9a2ae0 };

/** One line of title lettering: a gold face on a fat bronze body on a navy outline. */
function titleLine(str, size) {
  const g = new THREE.Group();
  g.add(new THREE.Mesh(text3d(str, { font: 'sans', size, depth: 0.32 * size, bevel: 0.05 * size }), brightGold()));
  const body = new THREE.Mesh(text3d(str, { font: 'sans', size, depth: 0.3 * size, bevel: 0.13 * size }), bronze());
  body.position.z = -0.16 * size;
  g.add(body);
  const outline = new THREE.Mesh(text3d(str, { font: 'sans', size, depth: 0.1 * size, bevel: 0.22 * size }), navy());
  outline.position.z = -0.36 * size;
  g.add(outline);
  return g;
}

/** Two stacked lines, the top word large: HUGE over WIN!. */
export function winTitle(top, bottom) {
  const g = new THREE.Group();
  const a = titleLine(top, 1);
  const b = titleLine(bottom, 0.86);
  a.position.y = 0.62;
  b.position.y = -0.62;
  g.add(a, b);
  return g;
}

/** A coin: gold disc with a raised rim and a stamped centre. */
function coin(gold) {
  const c = new THREE.Group();
  c.add(new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.06, 40), gold));
  const rim = new THREE.Mesh(new THREE.TorusGeometry(0.3, 0.028, 8, 40), gold);
  rim.rotation.x = Math.PI / 2;
  rim.position.y = 0.035;
  const boss = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.16, 0.05, 24), gold);
  boss.position.y = 0.04;
  c.add(rim, boss);
  return c;
}

/** A brilliant-cut gem pointing down. */
export function gem(color, r = 0.2) {
  const g = new THREE.Mesh(lathe([[0, -r * 1.05], [r, -r * 0.05], [r * 0.95, r * 0.12], [r * 0.6, r * 0.42], [0, r * 0.42]], 8), M.gem(color));
  g.geometry.computeVertexNormals();
  return g;
}

/** A mound of coins over an ellipse (rx by rz), highest in the middle, gems pushed in. */
function heap(rx, rz, height, n, gems, k = 1) {
  const grp = new THREE.Group();
  const gold = M.gold();
  for (let i = 0; i < n; i++) {
    const r = Math.sqrt(rnd());
    const a = rnd() * Math.PI * 2;
    const h = height * (1 - r * r);
    const c = coin(gold);
    c.scale.setScalar(k);
    c.position.set(Math.cos(a) * r * rx, h * (0.6 + rnd() * 0.4), Math.sin(a) * r * rz);
    c.rotation.set((rnd() - 0.5) * 1.4, rnd() * 3, (rnd() - 0.5) * 1.4);
    grp.add(c);
  }
  const colors = Object.values(GEMS);
  for (let i = 0; i < gems; i++) {
    const r = Math.sqrt(rnd()) * 0.85;
    const a = rnd() * Math.PI * 2;
    const g = gem(colors[i % colors.length], 0.17 + rnd() * 0.08);
    g.position.set(Math.cos(a) * r * rx, height * (1 - r * r) + 0.1, Math.sin(a) * r * rz + 0.05);
    g.rotation.set(rnd() * 0.8 - 0.4 + Math.PI, rnd() * 3, rnd() * 0.6);
    grp.add(g);
  }
  return grp;
}

/** Lapis-blue chest with gold bands, lid thrown back, heaped with gold. */
export function chest() {
  seed = 9;
  const grp = new THREE.Group();
  const lapis = M.candy(0x173a9a, 0.2);
  const gold = M.gold();
  const W = 2.6;
  const H = 1.25;
  const D = 1.5;
  const body = new THREE.Mesh(new RoundedBoxGeometry(W, H, D, 4, 0.08), lapis);
  body.position.y = H / 2;
  grp.add(body);
  // gold bands: around the top and bottom edges, and two straps over the front
  for (const y of [0.06, H - 0.06]) {
    const band = new THREE.Mesh(new RoundedBoxGeometry(W + 0.08, 0.16, D + 0.08, 3, 0.04), gold);
    band.position.y = y;
    grp.add(band);
  }
  for (const x of [-W / 2 + 0.06, -0.62, 0.62, W / 2 - 0.06]) {
    const strap = new THREE.Mesh(new RoundedBoxGeometry(0.18, H, D + 0.1, 3, 0.04), gold);
    strap.position.set(x, H / 2, 0);
    grp.add(strap);
  }
  // studs along the straps
  for (const x of [-0.62, 0.62]) for (let k = 0; k < 3; k++) {
    const s = new THREE.Mesh(new THREE.SphereGeometry(0.05, 12, 8), gold);
    s.position.set(x, 0.3 + k * 0.33, D / 2 + 0.07);
    grp.add(s);
  }
  // the lock plate: a gold scarab shape with a ruby
  const plate = new THREE.Mesh(new RoundedBoxGeometry(0.5, 0.56, 0.1, 3, 0.05), gold);
  plate.position.set(0, H - 0.26, D / 2 + 0.06);
  grp.add(plate);
  const ruby = gem(GEMS.ruby, 0.12);
  ruby.rotation.x = -Math.PI / 2;
  ruby.position.set(0, H - 0.22, D / 2 + 0.14);
  grp.add(ruby);
  // the lid: a half barrel, thrown back
  const lidGrp = new THREE.Group();
  const lid = new THREE.Mesh(new THREE.CylinderGeometry(D / 2, D / 2, W, 40, 1, false, 0, Math.PI), lapis);
  lid.rotation.z = Math.PI / 2;
  lid.position.z = D / 2;
  const inner = new THREE.Mesh(new THREE.CylinderGeometry(D / 2 - 0.04, D / 2 - 0.04, W - 0.06, 40, 1, false, 0, Math.PI), new THREE.MeshStandardMaterial({ color: 0x5a0a14, roughness: 0.8, side: THREE.BackSide }));
  inner.rotation.z = Math.PI / 2;
  inner.position.z = D / 2;
  lidGrp.add(lid, inner);
  for (const x of [-W / 2 + 0.06, -0.62, 0.62, W / 2 - 0.06]) {
    const hoop = new THREE.Mesh(new THREE.TorusGeometry(D / 2 + 0.02, 0.06, 8, 40, Math.PI), gold);
    hoop.rotation.y = Math.PI / 2;
    hoop.position.set(x, 0, D / 2);
    lidGrp.add(hoop);
  }
  lidGrp.position.set(0, H, -D / 2);
  lidGrp.rotation.x = -1.75;
  grp.add(lidGrp);
  // the treasure, heaped above the rim and spilling over the front
  const pile = heap(W / 2 - 0.1, D / 2 - 0.1, 0.75, 260, 11, 0.55);
  pile.position.y = H - 0.05;
  grp.add(pile);
  const gold2 = M.gold();
  for (let i = 0; i < 9; i++) {
    const c = coin(gold2);
    c.scale.setScalar(0.55);
    c.position.set((rnd() - 0.5) * W * 1.1, 0.03 + rnd() * 0.1, D / 2 + 0.15 + rnd() * 0.4);
    c.rotation.set((rnd() - 0.5) * 0.4, rnd() * 3, (rnd() - 0.5) * 0.4);
    grp.add(c);
  }
  // a string of pearls over the front edge
  const pts = [];
  for (let t = 0; t <= 1; t += 0.04) pts.push(new THREE.Vector3(-0.9 + t * 1.5, H + 0.05 - Math.sin(t * Math.PI) * 0.45, D / 2 + 0.12 + Math.sin(t * Math.PI) * 0.1));
  const pearl = new THREE.MeshPhysicalMaterial({ color: 0xfff6ea, roughness: 0.15, clearcoat: 1, sheen: 1, sheenColor: 0xffd8f0 });
  for (const p of pts) {
    const b = new THREE.Mesh(new THREE.SphereGeometry(0.055, 12, 8), pearl);
    b.position.copy(p);
    grp.add(b);
  }
  return grp;
}

/** A broad low heap for the bottom edge of the screen. */
export function coinHeap() {
  seed = 21;
  return heap(5.4, 1.2, 1.1, 700, 30, 0.75);
}

export function renderWins() {
  const out = {};
  const titles = { big: ['BIG', 'WIN!'], huge: ['HUGE', 'WIN!'], mega: ['MEGA', 'WIN!'], epic: ['EPIC', 'WIN!'] };
  for (const [k, [a, b]] of Object.entries(titles)) out[`win-${k}.png`] = snapshot(winTitle(a, b), { width: 900, height: 620, pad: 0.04, tilt: [0.12, 0], fov: 14, envIntensity: 1.2 });
  out['chest.png'] = snapshot(chest(), { width: 640, height: 560, pad: 0.03, tilt: [0.42, -0.32], fov: 24 });
  out['coin-heap.png'] = snapshot(coinHeap(), { width: 1080, height: 360, pad: 0.02, tilt: [0.5, 0], fov: 18 });
  for (const [k, c] of Object.entries(GEMS)) out[`gem-${k}.png`] = snapshot(gem(c, 0.5), { size: 96, pad: 0.06, tilt: [0.6, 0.3], fov: 22, envIntensity: 1.3 });
  return out;
}

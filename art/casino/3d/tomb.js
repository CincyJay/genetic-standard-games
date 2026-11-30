// Pharaoh's Gold tomb bonus, rendered: three chambers (1080x2340 backdrops) and the
// pieces the player opens: a painted gold sarcophagus, its open case, a mummy and coins.
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { M, THREE, renderer, snapshot } from './kit.js';

let seed = 11;
const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
const glowMat = (c, k = 3) => new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(k), toneMapped: false });
const canvas = (w, h) => {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return [c, c.getContext('2d')];
};
const tex = (c, srgb = true) => {
  const t = new THREE.CanvasTexture(c);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
};

// ------------------------------------------------------------------ hieroglyphs
/** Draws one glyph from a small set (eye, ankh, bird, water, reed, sun, snake, hand) in a cell of size s. */
function glyph(g, k, x, y, s) {
  g.save();
  g.translate(x, y);
  g.scale(s / 100, s / 100);
  g.beginPath();
  switch (k % 8) {
    case 0: // eye
      g.moveTo(10, 50); g.quadraticCurveTo(50, 15, 90, 50); g.quadraticCurveTo(50, 75, 10, 50);
      g.moveTo(62, 50); g.arc(50, 50, 12, 0, Math.PI * 2);
      g.moveTo(40, 65); g.lineTo(32, 92);
      break;
    case 1: // ankh
      g.ellipse(50, 26, 16, 20, 0, 0, Math.PI * 2);
      g.moveTo(18, 52); g.lineTo(82, 52); g.moveTo(50, 46); g.lineTo(50, 96);
      break;
    case 2: // bird
      g.moveTo(20, 40); g.quadraticCurveTo(30, 18, 44, 30); g.lineTo(80, 70); g.lineTo(40, 70); g.closePath();
      g.moveTo(44, 70); g.lineTo(40, 94); g.moveTo(56, 70); g.lineTo(58, 94);
      break;
    case 3: // water
      for (let i = 0; i < 3; i++) {
        g.moveTo(8, 30 + i * 22);
        for (let j = 0; j < 6; j++) g.lineTo(8 + j * 15 + 7, 22 + i * 22 + (j % 2) * 0), g.lineTo(8 + (j + 1) * 15, 30 + i * 22);
      }
      break;
    case 4: // reed
      g.moveTo(50, 96); g.lineTo(50, 30); g.quadraticCurveTo(70, 10, 64, 40); g.moveTo(50, 40); g.quadraticCurveTo(30, 20, 36, 50);
      break;
    case 5: // sun
      g.arc(50, 50, 26, 0, Math.PI * 2); g.moveTo(58, 50); g.arc(50, 50, 8, 0, Math.PI * 2);
      break;
    case 6: // snake
      g.moveTo(10, 80); g.bezierCurveTo(30, 40, 50, 100, 70, 60); g.quadraticCurveTo(80, 30, 92, 40);
      break;
    default: // hand
      g.moveTo(10, 60); g.lineTo(70, 50); g.lineTo(92, 40); g.moveTo(70, 50); g.lineTo(90, 62); g.moveTo(10, 60); g.lineTo(10, 75); g.lineTo(60, 70);
  }
  g.restore();
}

/** A carved wall: stone colour with rows of sunk-relief glyphs, plus a matching bump map. */
export function glyphWall(w, h, { base, paint, cell = 90, cols = null, blocks = true }) {
  const [c, g] = canvas(w, h);
  const [b, gb] = canvas(w, h);
  g.fillStyle = base;
  g.fillRect(0, 0, w, h);
  gb.fillStyle = '#808080';
  gb.fillRect(0, 0, w, h);
  // grain and blocks
  for (let i = 0; i < 9000; i++) {
    const v = rnd();
    g.fillStyle = v < 0.5 ? 'rgba(0,0,0,0.06)' : 'rgba(255,240,210,0.05)';
    g.fillRect(rnd() * w, rnd() * h, 2 + rnd() * 5, 2 + rnd() * 5);
  }
  g.strokeStyle = 'rgba(0,0,0,0.35)';
  gb.strokeStyle = '#303030';
  g.lineWidth = gb.lineWidth = 3;
  const bh = h / 6;
  for (let r = 0; r < (blocks ? 6 : 0); r++) {
    for (const ctx of [g, gb]) {
      ctx.beginPath();
      ctx.moveTo(0, r * bh);
      ctx.lineTo(w, r * bh);
      const off = (r % 2) * 0.5;
      for (let x = off; x < 3; x++) {
        ctx.moveTo((x * w) / 2.5, r * bh);
        ctx.lineTo((x * w) / 2.5, (r + 1) * bh);
      }
      ctx.stroke();
    }
  }
  // glyph columns separated by carved lines
  const n = cols ?? Math.floor(w / (cell * 1.25));
  const cw = w / n;
  for (let col = 0; col < n; col++) {
    const x0 = col * cw;
    for (const ctx of [g, gb]) {
      ctx.strokeStyle = ctx === g ? 'rgba(40,20,5,0.5)' : '#383838';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(x0 + 4, 0);
      ctx.lineTo(x0 + 4, h);
      ctx.stroke();
    }
    for (let y = cell * 0.4; y < h - cell; y += cell * 1.1) {
      const k = Math.floor(rnd() * 8);
      const s = cell * (0.75 + rnd() * 0.2);
      const gx = x0 + (cw - s) / 2;
      // sunk relief: dark cut with a light lower edge
      g.lineWidth = gb.lineWidth = s * 0.07;
      g.lineCap = gb.lineCap = 'round';
      g.lineJoin = gb.lineJoin = 'round';
      g.strokeStyle = 'rgba(255,235,190,0.35)';
      glyph(g, k, gx + 2, y + 3, s);
      g.stroke();
      g.strokeStyle = paint ? paint[k % paint.length] : 'rgba(30,15,5,0.5)';
      glyph(g, k, gx, y, s);
      g.stroke();
      gb.strokeStyle = '#202020';
      glyph(gb, k, gx, y, s);
      gb.stroke();
    }
  }
  return { map: tex(c), bump: tex(b, false) };
}

// ------------------------------------------------------------------ sarcophagus
/** The anthropoid coffin outline, 2 wide and 4 tall, centred. */
function coffinShape(k = 1) {
  const s = new THREE.Shape();
  const p = (x, y) => [x * k, y * k];
  s.moveTo(...p(0, -2));
  s.bezierCurveTo(...p(0.42, -2), ...p(0.55, -1.9), ...p(0.55, -1.6));
  s.bezierCurveTo(...p(0.62, -0.9), ...p(0.8, -0.2), ...p(0.86, 0.45)); // up the legs to the hips and arms
  s.bezierCurveTo(...p(0.92, 0.75), ...p(0.95, 0.95), ...p(0.86, 1.1)); // shoulder, under the headdress lappets
  s.bezierCurveTo(...p(0.8, 1.5), ...p(0.66, 1.95), ...p(0.36, 2.0)); // headdress
  s.quadraticCurveTo(...p(0, 2.06), ...p(-0.36, 2.0));
  s.bezierCurveTo(...p(-0.66, 1.95), ...p(-0.8, 1.5), ...p(-0.86, 1.1));
  s.bezierCurveTo(...p(-0.95, 0.95), ...p(-0.92, 0.75), ...p(-0.86, 0.45));
  s.bezierCurveTo(...p(-0.8, -0.2), ...p(-0.62, -0.9), ...p(-0.55, -1.6));
  s.bezierCurveTo(...p(-0.55, -1.9), ...p(-0.42, -2), ...p(0, -2));
  return s;
}

/** The painted lid: nemes headdress, gold face, broad collar, crossed arms, wings and a glyph column. */
function coffinPaint() {
  const W = 512;
  const H = 1024;
  const [c, g] = canvas(W, H);
  const [b, gb] = canvas(W, H);
  const X = (x) => (x + 1) * 256;
  const Y = (y) => (2 - y) * 256;
  const lapis = '#1b3a9a';
  const turq = '#2fb0a8';
  const red = '#b02a1a';
  const gold = '#e8b84a';
  let grd = g.createLinearGradient(0, 0, W, 0);
  grd.addColorStop(0, '#9a6a1c');
  grd.addColorStop(0.5, '#f4cf6a');
  grd.addColorStop(1, '#9a6a1c');
  g.fillStyle = grd;
  g.fillRect(0, 0, W, H);
  gb.fillStyle = '#909090';
  gb.fillRect(0, 0, W, H);
  // nemes headdress stripes, either side of the face and down the lappets
  for (let y = Y(2.05); y < Y(0.62); y += 22) {
    g.fillStyle = lapis;
    g.fillRect(0, y, W, 11);
    gb.fillStyle = '#606060';
    gb.fillRect(0, y, W, 11);
  }
  // face
  const fx = X(0);
  const fy = Y(1.3);
  g.save();
  g.beginPath();
  g.ellipse(fx, fy, 92, 120, 0, 0, Math.PI * 2);
  grd = g.createRadialGradient(fx - 20, fy - 30, 10, fx, fy, 130);
  grd.addColorStop(0, '#ffe08a');
  grd.addColorStop(1, '#b07818');
  g.fillStyle = grd;
  g.fill();
  g.restore();
  gb.beginPath();
  gb.ellipse(fx, fy, 92, 120, 0, 0, Math.PI * 2);
  gb.fillStyle = '#d0d0d0';
  gb.fill();
  // brow band
  g.fillStyle = gold;
  g.fillRect(fx - 100, fy - 132, 200, 22);
  // eyes lined with kohl, brows, nose and mouth
  for (const s of [-1, 1]) {
    const ex = fx + s * 40;
    const ey = fy - 18;
    g.fillStyle = '#fff6e0';
    g.beginPath();
    g.ellipse(ex, ey, 24, 11, 0, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = '#101018';
    g.beginPath();
    g.arc(ex, ey, 9, 0, Math.PI * 2);
    g.fill();
    g.strokeStyle = '#101018';
    g.lineWidth = 6;
    g.beginPath();
    g.moveTo(ex - s * 26, ey);
    g.quadraticCurveTo(ex, ey - 16, ex + s * 26, ey);
    g.lineTo(ex + s * 46, ey + 6);
    g.stroke();
    g.lineWidth = 7;
    g.beginPath();
    g.moveTo(ex - s * 26, ey - 26);
    g.quadraticCurveTo(ex, ey - 40, ex + s * 34, ey - 24);
    g.stroke();
  }
  g.strokeStyle = 'rgba(90,50,10,0.7)';
  g.lineWidth = 5;
  g.beginPath();
  g.moveTo(fx, fy - 10);
  g.lineTo(fx - 10, fy + 36);
  g.lineTo(fx + 8, fy + 40);
  g.stroke();
  g.strokeStyle = '#7a2a10';
  g.lineWidth = 6;
  g.beginPath();
  g.moveTo(fx - 26, fy + 68);
  g.quadraticCurveTo(fx, fy + 72, fx + 26, fy + 68);
  g.stroke();
  // false beard
  for (let y = fy + 112; y < fy + 200; y += 16) {
    g.fillStyle = (y / 16) % 2 < 1 ? lapis : gold;
    g.fillRect(fx - 22, y, 44, 16);
  }
  // broad collar: rings of beads
  const cy = Y(1.05);
  const rings = [gold, red, lapis, turq, gold, lapis, red, turq, gold];
  rings.forEach((col, i) => {
    g.strokeStyle = col;
    g.lineWidth = 20;
    g.beginPath();
    g.ellipse(fx, cy, 150 + i * 18, 70 + i * 22, 0, 0.12 * Math.PI, 0.88 * Math.PI);
    g.stroke();
    gb.strokeStyle = i % 2 ? '#b0b0b0' : '#707070';
    gb.lineWidth = 20;
    gb.beginPath();
    gb.ellipse(fx, cy, 150 + i * 18, 70 + i * 22, 0, 0.12 * Math.PI, 0.88 * Math.PI);
    gb.stroke();
  });
  // crossed arms holding crook and flail
  const ay = Y(0.2);
  for (const s of [-1, 1]) {
    g.save();
    g.translate(fx, ay);
    g.rotate(s * 0.5);
    for (let i = 0; i < 6; i++) {
      g.fillStyle = i % 2 ? lapis : gold;
      g.fillRect(-150, -18 + i * 6, 300, 6);
    }
    g.restore();
  }
  g.strokeStyle = gold;
  g.lineWidth = 12;
  g.beginPath();
  g.moveTo(fx - 70, ay - 110);
  g.lineTo(fx - 20, ay + 40);
  g.arc(fx - 40, ay - 120, 28, 0, Math.PI, true);
  g.stroke();
  // vulture wings across the legs
  const wy = Y(-0.45);
  for (const s of [-1, 1])
    for (let i = 0; i < 7; i++) {
      g.fillStyle = [lapis, gold, turq, gold, red, gold, lapis][i];
      g.beginPath();
      g.moveTo(fx, wy - 30 + i * 12);
      g.quadraticCurveTo(fx + s * 140, wy - 70 + i * 22, fx + s * 250, wy - 20 + i * 26);
      g.lineTo(fx + s * 250, wy - 4 + i * 26);
      g.quadraticCurveTo(fx + s * 140, wy - 50 + i * 22, fx, wy - 14 + i * 12);
      g.fill();
    }
  // a column of glyphs down the legs
  g.fillStyle = '#f2e2b0';
  g.fillRect(fx - 46, Y(-0.85), 92, Y(-1.95) - Y(-0.85));
  gb.fillStyle = '#b0b0b0';
  gb.fillRect(fx - 46, Y(-0.85), 92, Y(-1.95) - Y(-0.85));
  g.strokeStyle = '#1a1a40';
  gb.strokeStyle = '#303030';
  g.lineWidth = gb.lineWidth = 5;
  for (let i = 0; i < 4; i++) {
    for (const ctx of [g, gb]) {
      glyph(ctx, i * 3 + 1, fx - 32, Y(-0.9) + i * 66, 62);
      ctx.stroke();
    }
  }
  const map = tex(c);
  const bump = tex(b, false);
  for (const t of [map, bump]) {
    t.repeat.set(0.5, 0.25);
    t.offset.set(0.5, 0.5);
  }
  return { map, bump };
}

/** The closed sarcophagus: a gold case with the painted lid on its face. */
export function sarcophagus() {
  const grp = new THREE.Group();
  const caseGeo = new THREE.ExtrudeGeometry(coffinShape(), { depth: 0.5, bevelEnabled: true, bevelThickness: 0.22, bevelSize: 0.08, bevelSegments: 8, curveSegments: 48 });
  grp.add(new THREE.Mesh(caseGeo, M.darkGold()));
  const { map, bump } = coffinPaint();
  const lid = new THREE.Mesh(
    new THREE.ShapeGeometry(coffinShape(0.97), 48),
    new THREE.MeshPhysicalMaterial({ map, bumpMap: bump, bumpScale: 3, metalness: 0.75, roughness: 0.3, clearcoat: 0.8, clearcoatRoughness: 0.12 }),
  );
  lid.position.z = 0.73;
  grp.add(lid);
  // the face is a raised gold mask; its UVs follow the lid's, so the painted features land on it
  const fg = new THREE.SphereGeometry(1, 64, 32, 0, Math.PI * 2, 0, Math.PI / 2);
  fg.rotateX(Math.PI / 2);
  fg.scale(0.355, 0.465, 0.14);
  fg.translate(0, 1.3, 0.73);
  const pos = fg.attributes.position;
  const uv = fg.attributes.uv;
  for (let i = 0; i < pos.count; i++) uv.setXY(i, pos.getX(i), pos.getY(i));
  grp.add(new THREE.Mesh(fg, new THREE.MeshPhysicalMaterial({ map, metalness: 0.85, roughness: 0.22, clearcoat: 1, clearcoatRoughness: 0.08 })));
  // a cobra on the brow
  const cobra = new THREE.Mesh(new THREE.CapsuleGeometry(0.05, 0.16, 6, 12), M.gold());
  cobra.position.set(0, 1.86, 0.8);
  grp.add(cobra);
  return grp;
}

/** The empty case seen from the front: the same outline, hollowed, with a dark inside. */
export function sarcophagusOpen() {
  const grp = new THREE.Group();
  const outer = coffinShape();
  outer.holes.push(coffinShape(0.84));
  const rim = new THREE.Mesh(new THREE.ExtrudeGeometry(outer, { depth: 0.6, bevelEnabled: true, bevelThickness: 0.08, bevelSize: 0.05, bevelSegments: 4, curveSegments: 48 }), M.darkGold());
  grp.add(rim);
  const inside = new THREE.Mesh(new THREE.ShapeGeometry(coffinShape(0.86), 48), new THREE.MeshStandardMaterial({ color: 0x1a0e06, roughness: 0.95 }));
  inside.position.z = 0.05;
  grp.add(inside);
  // linen lining, crumpled
  const linen = new THREE.Mesh(new THREE.ShapeGeometry(coffinShape(0.7), 32), new THREE.MeshStandardMaterial({ color: 0x5a4630, roughness: 1 }));
  linen.position.z = 0.08;
  grp.add(linen);
  return grp;
}

/** Wound linen: diagonal strips with dark gaps and grime, plus its bump map. */
function linen() {
  const [c, g] = canvas(512, 1024);
  const [b, gb] = canvas(512, 1024);
  g.fillStyle = '#4a3e2a';
  g.fillRect(0, 0, 512, 1024);
  gb.fillStyle = '#000000';
  gb.fillRect(0, 0, 512, 1024);
  for (let y = -300; y < 1300; y += 26 + rnd() * 10) {
    const tilt = (rnd() - 0.5) * 90;
    const w = 20 + rnd() * 10;
    const tone = 150 + rnd() * 50;
    g.fillStyle = `rgb(${tone + 30},${tone + 18},${tone - 12})`;
    const bt = 200 + rnd() * 55;
    gb.fillStyle = `rgb(${bt},${bt},${bt})`;
    for (const ctx of [g, gb]) {
      ctx.beginPath();
      // both ends at the same height, so the wrap has no seam
      ctx.moveTo(0, y);
      ctx.quadraticCurveTo(256, y + tilt, 512, y);
      ctx.lineTo(512, y + w);
      ctx.quadraticCurveTo(256, y + tilt + w, 0, y + w);
      ctx.fill();
    }
    // frayed threads along the strip
    g.strokeStyle = 'rgba(80,60,30,0.35)';
    g.lineWidth = 1;
    for (let k = 0; k < 6; k++) {
      const ty = y + rnd() * w;
      g.beginPath();
      g.moveTo(0, ty);
      g.quadraticCurveTo(256, ty + tilt, 512, ty);
      g.stroke();
    }
  }
  for (let i = 0; i < 70; i++) {
    const x = rnd() * 512;
    const y = rnd() * 1024;
    const r = 10 + rnd() * 50;
    const q = g.createRadialGradient(x, y, 0, x, y, r);
    q.addColorStop(0, 'rgba(60,40,15,0.45)');
    q.addColorStop(1, 'rgba(60,40,15,0)');
    g.fillStyle = q;
    g.fillRect(x - r, y - r, 2 * r, 2 * r);
  }
  const map = tex(c);
  const bump = tex(b, false);
  for (const t of [map, bump]) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return { map, bump };
}

/** A mummy reaching out of the dark: a body wound in linen, glowing eyes in dark sockets. */
export function mummy() {
  const grp = new THREE.Group();
  const { map, bump } = linen();
  const wrap = (rx, ry) => {
    const m = map.clone();
    const bm = bump.clone();
    for (const t of [m, bm]) {
      t.repeat.set(rx, ry);
      t.needsUpdate = true;
    }
    return new THREE.MeshStandardMaterial({ map: m, bumpMap: bm, bumpScale: 6, roughness: 0.95 });
  };
  const profile = [[0, -2.2], [0.3, -2.2], [0.34, -1.7], [0.4, -1.0], [0.5, -0.3], [0.56, 0.3], [0.62, 0.75], [0.55, 0.98], [0.26, 1.12], [0.21, 1.25], [0.3, 1.38], [0.37, 1.6], [0.36, 1.82], [0.26, 2.0], [0, 2.07]];
  const body = new THREE.Mesh(new THREE.LatheGeometry(profile.map(([r, h]) => new THREE.Vector2(r, h)), 64), wrap(3, 4));
  body.scale.set(1.3, 1, 0.85);
  body.rotation.y = Math.PI;
  grp.add(body);
  for (const sx of [-1, 1]) {
    const socket = new THREE.Mesh(new THREE.SphereGeometry(0.085, 16, 12), new THREE.MeshBasicMaterial({ color: 0x050302 }));
    socket.scale.set(1.3, 0.7, 0.5);
    socket.position.set(sx * 0.14, 1.66, 0.29);
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.028, 12, 8), glowMat(0x5aff9a, 1.8));
    eye.position.set(sx * 0.14, 1.66, 0.33);
    grp.add(socket, eye);
    // arms reaching toward the player, hands trailing loose ends
    const arm = new THREE.Mesh(new THREE.CapsuleGeometry(0.15, 1.1, 8, 24), wrap(1, 2));
    arm.rotation.x = Math.PI / 2 - 0.25;
    arm.position.set(sx * 0.7, 0.62, 0.62);
    arm.rotation.z = sx * 0.12;
    grp.add(arm);
    const hand = new THREE.Mesh(new THREE.SphereGeometry(0.17, 24, 16), wrap(0.5, 0.5));
    hand.scale.set(1, 0.7, 1.2);
    hand.position.set(sx * 0.76, 0.48, 1.25);
    grp.add(hand);
    const strip = new THREE.Mesh(new THREE.PlaneGeometry(0.1, 0.7), new THREE.MeshStandardMaterial({ map, roughness: 1, side: THREE.DoubleSide }));
    strip.position.set(sx * 0.74, 0.25, 1.15);
    strip.rotation.set(0.3, 0, sx * 0.25);
    grp.add(strip);
  }
  return grp;
}

/** A heap of gold coins with a few gems. */
export function coins() {
  const grp = new THREE.Group();
  const gold = M.gold();
  const face = new THREE.CylinderGeometry(0.32, 0.32, 0.06, 40);
  const rim = new THREE.TorusGeometry(0.3, 0.025, 8, 40);
  for (let i = 0; i < 44; i++) {
    const r = Math.sqrt(rnd()) * 1.3;
    const a = rnd() * Math.PI * 2;
    const h = Math.max(0, 0.9 - r * 0.65);
    const c = new THREE.Group();
    c.add(new THREE.Mesh(face, gold));
    const rr = new THREE.Mesh(rim, gold);
    rr.rotation.x = Math.PI / 2;
    rr.position.y = 0.035;
    c.add(rr);
    c.position.set(Math.cos(a) * r, h * rnd() + (h > 0 ? h * 0.5 : 0), Math.sin(a) * r * 0.6);
    c.rotation.set((rnd() - 0.5) * 1.2, rnd() * 3, (rnd() - 0.5) * 1.2);
    grp.add(c);
  }
  for (const [x, y, z, col] of [[-0.5, 0.7, 0.4, 0xd0102e], [0.55, 0.55, 0.45, 0x1a8a4a], [0.05, 1.05, 0.2, 0x2a5aff]]) {
    const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.2, 0), M.gem(col));
    gem.position.set(x, y, z);
    gem.rotation.set(0.4, 0.6, 0);
    grp.add(gem);
  }
  return grp;
}

// ------------------------------------------------------------------ death mask
/** The face of the Pharaoh's gold death mask: kohl-lined eyes, lapis brows, a calm mouth. */
function facePaint() {
  const S = 512;
  const [c, g] = canvas(S, S);
  const [b, gb] = canvas(S, S);
  let grd = g.createRadialGradient(220, 200, 20, 256, 256, 300);
  grd.addColorStop(0, '#ffe9a0');
  grd.addColorStop(0.6, '#f0c050');
  grd.addColorStop(1, '#a87010');
  g.fillStyle = grd;
  g.fillRect(0, 0, S, S);
  gb.fillStyle = '#808080';
  gb.fillRect(0, 0, S, S);
  // nose ridge and cheeks, in the bump map
  grd = gb.createLinearGradient(226, 0, 286, 0);
  grd.addColorStop(0, '#808080');
  grd.addColorStop(0.5, '#e0e0e0');
  grd.addColorStop(1, '#808080');
  gb.fillStyle = grd;
  gb.beginPath();
  gb.moveTo(246, 200);
  gb.lineTo(266, 200);
  gb.lineTo(290, 330);
  gb.quadraticCurveTo(256, 350, 222, 330);
  gb.closePath();
  gb.fill();
  g.fillStyle = 'rgba(120,70,10,0.35)';
  g.beginPath();
  g.moveTo(240, 220);
  g.quadraticCurveTo(222, 300, 224, 330);
  g.quadraticCurveTo(256, 346, 288, 330);
  g.quadraticCurveTo(268, 334, 256, 332);
  g.fill();
  for (const s of [-1, 1]) {
    const ex = 256 + s * 100;
    const ey = 205;
    // eye white with a dark iris, kohl rim and the long cosmetic line
    g.fillStyle = '#fbf3de';
    g.beginPath();
    g.moveTo(ex - 52, ey);
    g.quadraticCurveTo(ex, ey - 30, ex + 52, ey);
    g.quadraticCurveTo(ex, ey + 22, ex - 52, ey);
    g.fill();
    g.fillStyle = '#121220';
    g.beginPath();
    g.arc(ex - s * 4, ey - 3, 15, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = 'rgba(255,255,255,0.8)';
    g.beginPath();
    g.arc(ex - s * 4 - 5, ey - 8, 4, 0, Math.PI * 2);
    g.fill();
    g.strokeStyle = '#1a2a7a';
    g.lineWidth = 9;
    g.lineCap = 'round';
    g.beginPath();
    g.moveTo(ex - s * 54, ey + 2);
    g.quadraticCurveTo(ex, ey - 34, ex + s * 54, ey);
    g.lineTo(ex + s * 100, ey + 6);
    g.moveTo(ex - s * 50, ey + 2);
    g.quadraticCurveTo(ex, ey + 24, ex + s * 54, ey);
    g.stroke();
    // lapis brow
    g.lineWidth = 15;
    g.beginPath();
    g.moveTo(ex - s * 50, ey - 44);
    g.quadraticCurveTo(ex, ey - 76, ex + s * 92, ey - 40);
    g.stroke();
    gb.strokeStyle = '#404040';
    gb.lineWidth = 8;
    gb.beginPath();
    gb.moveTo(ex - 52, ey);
    gb.quadraticCurveTo(ex, ey - 30, ex + 52, ey);
    gb.quadraticCurveTo(ex, ey + 22, ex - 52, ey);
    gb.stroke();
  }
  // lips
  g.fillStyle = '#c8822a';
  g.beginPath();
  g.moveTo(206, 392);
  g.quadraticCurveTo(256, 372, 306, 392);
  g.quadraticCurveTo(256, 420, 206, 392);
  g.fill();
  g.strokeStyle = '#6a3a0a';
  g.lineWidth = 4;
  g.beginPath();
  g.moveTo(208, 392);
  g.quadraticCurveTo(256, 398, 304, 392);
  g.stroke();
  return { map: tex(c), bump: tex(b, false) };
}

/** Lapis and gold stripes for the nemes headdress, mapped over x and y in [-1.25, 1.25]. */
function nemesPaint() {
  const S = 1024;
  const [c, g] = canvas(S, S);
  const [b, gb] = canvas(S, S);
  g.fillStyle = '#f2c450';
  g.fillRect(0, 0, S, S);
  gb.fillStyle = '#a0a0a0';
  gb.fillRect(0, 0, S, S);
  const X = (x) => ((x + 1.25) / 2.5) * S;
  const Y = (y) => ((1.25 - y) / 2.5) * S;
  // stripes run across the head, arching a little over the crown
  for (let y = Y(1.4); y < Y(-1.3); y += 40) {
    const arch = Math.max(0, Y(0.2) - y) * 0.18;
    for (const [ctx, col] of [[g, '#1c3a9e'], [gb, '#505050']]) {
      ctx.strokeStyle = col;
      ctx.lineWidth = 20;
      ctx.beginPath();
      ctx.moveTo(0, y + arch);
      ctx.quadraticCurveTo(X(0), y - arch, S, y + arch);
      ctx.stroke();
    }
  }
  // a shine across the top
  const sh = g.createLinearGradient(0, 0, 0, S);
  sh.addColorStop(0, 'rgba(255,255,230,0.25)');
  sh.addColorStop(0.5, 'rgba(255,255,230,0)');
  sh.addColorStop(1, 'rgba(0,0,0,0.25)');
  g.fillStyle = sh;
  g.fillRect(0, 0, S, S);
  const map = tex(c);
  const bump = tex(b, false);
  for (const t of [map, bump]) {
    t.repeat.set(0.4, 0.4);
    t.offset.set(0.5, 0.5);
  }
  return { map, bump };
}

/** The broad collar: rings of gold, carnelian, lapis and turquoise beads (planar, radius 1.1). */
function collarPaint() {
  const S = 1024;
  const [c, g] = canvas(S, S);
  const R = S / 2;
  const cols = ['#f2c450', '#1c3a9e', '#c0341e', '#f2c450', '#2fb0a8', '#1c3a9e', '#f2c450', '#c0341e', '#2fb0a8', '#f2c450'];
  const r0 = (0.36 / 1.1) * R;
  const step = (R - r0) / cols.length;
  cols.forEach((col, i) => {
    g.strokeStyle = col;
    g.lineWidth = step - 3;
    g.beginPath();
    g.arc(R, R, r0 + step * (i + 0.5), 0, Math.PI * 2);
    g.stroke();
    // bead divisions
    g.strokeStyle = 'rgba(40,20,0,0.45)';
    g.lineWidth = 2;
    const rr = r0 + step * (i + 0.5);
    const n = Math.round((rr * Math.PI * 2) / 14);
    for (let k = 0; k < n; k++) {
      const a = (k / n) * Math.PI * 2;
      g.beginPath();
      g.moveTo(R + Math.cos(a) * (rr - step / 2), R + Math.sin(a) * (rr - step / 2));
      g.lineTo(R + Math.cos(a) * (rr + step / 2), R + Math.sin(a) * (rr + step / 2));
      g.stroke();
    }
  });
  return tex(c);
}

/** The Pharaoh's gold death mask: nemes headdress, gold face, false beard, broad collar, cobra and vulture. */
export function deathMask() {
  const grp = new THREE.Group();
  // headdress
  const s = new THREE.Shape();
  s.moveTo(0, 1.32);
  s.bezierCurveTo(0.55, 1.32, 0.82, 1.12, 0.92, 0.75);
  s.bezierCurveTo(1.02, 0.4, 1.12, 0.1, 1.16, -0.18);
  s.quadraticCurveTo(1.0, -0.28, 0.86, -0.3);
  s.lineTo(0.84, -1.12);
  s.quadraticCurveTo(0.66, -1.18, 0.5, -1.12);
  s.lineTo(0.48, -0.12);
  s.lineTo(-0.48, -0.12);
  s.lineTo(-0.5, -1.12);
  s.quadraticCurveTo(-0.66, -1.18, -0.84, -1.12);
  s.lineTo(-0.86, -0.3);
  s.quadraticCurveTo(-1.0, -0.28, -1.16, -0.18);
  s.bezierCurveTo(-1.12, 0.1, -1.02, 0.4, -0.92, 0.75);
  s.bezierCurveTo(-0.82, 1.12, -0.55, 1.32, 0, 1.32);
  const nemes = nemesPaint();
  const hdMat = new THREE.MeshPhysicalMaterial({ map: nemes.map, bumpMap: nemes.bump, bumpScale: 2, metalness: 0.7, roughness: 0.28, clearcoat: 1, clearcoatRoughness: 0.08 });
  const head = new THREE.Mesh(new THREE.ExtrudeGeometry(s, { depth: 0.3, bevelEnabled: true, bevelThickness: 0.12, bevelSize: 0.06, bevelSegments: 8, curveSegments: 48 }), [hdMat, M.darkGold()]);
  grp.add(head);
  const FZ = 0.42; // front of the headdress
  // neck between the lappets, and the collar over the chest
  const neck = new THREE.Mesh(new THREE.PlaneGeometry(0.96, 0.9), M.darkGold());
  neck.position.set(0, -0.5, 0.15);
  grp.add(neck);
  const collar = new THREE.Mesh(
    new THREE.RingGeometry(0.36, 1.1, 96, 1, Math.PI + 0.12, Math.PI - 0.24),
    new THREE.MeshPhysicalMaterial({ map: collarPaint(), metalness: 0.5, roughness: 0.3, clearcoat: 1, clearcoatRoughness: 0.06 }),
  );
  collar.position.set(0, -0.32, 0.3);
  grp.add(collar);
  // face: a raised gold dome with painted features
  const RX = 0.5;
  const RY = 0.56;
  const fg = new THREE.SphereGeometry(1, 96, 48, 0, Math.PI * 2, 0, Math.PI / 2);
  fg.rotateX(Math.PI / 2);
  fg.scale(RX, RY, 0.34);
  fg.translate(0, 0.42, FZ - 0.04);
  const pos = fg.attributes.position;
  const uv = fg.attributes.uv;
  for (let i = 0; i < pos.count; i++) uv.setXY(i, (pos.getX(i) / RX + 1) / 2, ((pos.getY(i) - 0.42) / RY + 1) / 2);
  const face = facePaint();
  grp.add(new THREE.Mesh(fg, new THREE.MeshPhysicalMaterial({ map: face.map, bumpMap: face.bump, bumpScale: 1.2, metalness: 0.55, roughness: 0.3, clearcoat: 1, clearcoatRoughness: 0.05, emissive: 0x6a4008, emissiveIntensity: 0.35 })));
  // a gold rim where the face meets the headdress
  const rim = new THREE.Mesh(new THREE.TorusGeometry(1, 0.045, 12, 96), M.gold());
  rim.scale.set(RX + 0.02, RY + 0.02, 1);
  rim.position.set(0, 0.42, FZ - 0.02);
  grp.add(rim);
  // ears
  for (const sx of [-1, 1]) {
    const ear = new THREE.Mesh(new THREE.SphereGeometry(0.11, 24, 16), M.gold());
    ear.scale.set(0.6, 1.2, 0.5);
    ear.position.set(sx * (RX + 0.07), 0.4, FZ);
    grp.add(ear);
  }
  // false beard, striped lapis and gold
  const [bc, bg] = canvas(64, 256);
  for (let y = 0; y < 256; y += 32) {
    bg.fillStyle = '#1c3a9e';
    bg.fillRect(0, y, 64, 18);
    bg.fillStyle = '#f2c450';
    bg.fillRect(0, y + 18, 64, 14);
  }
  const beard = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.11, 0.55, 32), new THREE.MeshPhysicalMaterial({ map: tex(bc), metalness: 0.6, roughness: 0.25, clearcoat: 1 }));
  beard.position.set(0, -0.42, FZ + 0.12);
  beard.rotation.x = -0.25;
  grp.add(beard);
  // cobra and vulture on the brow
  const cobra = new THREE.Mesh(new THREE.CapsuleGeometry(0.055, 0.2, 8, 16), M.gold());
  cobra.position.set(0.09, 1.08, FZ + 0.08);
  const hood = new THREE.Mesh(new THREE.SphereGeometry(0.1, 24, 16), M.candy(0x1c3a9e, 0.15));
  hood.scale.set(1, 1.3, 0.4);
  hood.position.set(0.09, 1.2, FZ + 0.1);
  const vulture = new THREE.Mesh(new THREE.SphereGeometry(0.075, 24, 16), M.gold());
  vulture.scale.set(0.8, 1, 1.1);
  vulture.position.set(-0.09, 1.12, FZ + 0.1);
  const beak = new THREE.Mesh(new THREE.ConeGeometry(0.03, 0.09, 12), M.darkGold());
  beak.rotation.x = Math.PI / 2 + 0.6;
  beak.position.set(-0.09, 1.1, FZ + 0.2);
  grp.add(cobra, hood, vulture, beak);
  return grp;
}

// ------------------------------------------------------------------ chambers
function sconce(x, y, z, color = 0xff9a40) {
  const g = new THREE.Group();
  const bowl = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.14, 0.3, 24), M.darkGold());
  const arm = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.1, 0.5), M.darkGold());
  arm.position.set(0, -0.1, -0.25);
  const flame = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.8, 16), glowMat(color, 3));
  flame.position.y = 0.5;
  const core = new THREE.Mesh(new THREE.SphereGeometry(0.15, 12, 8), glowMat(0xfff0a0, 5));
  core.position.y = 0.25;
  const l = new THREE.PointLight(color, 30, 14, 1.6);
  l.position.set(0, 0.7, 0.4);
  g.add(bowl, arm, flame, core, l);
  g.position.set(x, y, z);
  return g;
}

const CHAMBERS = {
  hall: { base: '#a8885a', paint: null, light: 0xffb070, fog: 0x0a0503, amb: 0x3a2a1a, extra: 'columns' },
  treasury: { base: '#a8885a', paint: ['rgba(27,58,154,0.75)', 'rgba(160,42,26,0.7)', 'rgba(26,106,90,0.7)'], light: 0xffc070, fog: 0x0c0603, amb: 0x4a3a1a, extra: 'gold' },
  burial: { base: '#6a6660', paint: ['rgba(200,160,70,0.6)'], light: 0xffa860, fog: 0x020304, amb: 0x141c22, extra: 'tomb' },
};

export function renderChamber(id, W = 1080, H = 2340) {
  seed = 17;
  const t = CHAMBERS[id];
  renderer.setSize(W, H);
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(t.fog);
  scene.fog = new THREE.Fog(t.fog, 9, 26);
  scene.add(new THREE.HemisphereLight(t.amb, 0x080402, 1.1));
  const cam = new THREE.PerspectiveCamera(72, W / H, 0.1, 100);
  cam.position.set(0, 3.4, 10);
  cam.lookAt(0, 2.4, 0);

  const wall = glyphWall(2048, 1280, { base: t.base, paint: t.paint, cell: 72 });
  const side = glyphWall(2048, 1280, { base: t.base, paint: t.paint, cell: 72 });
  const wallMat = (w) => new THREE.MeshStandardMaterial({ map: w.map, bumpMap: w.bump, bumpScale: 4, roughness: 0.9 });
  const back = new THREE.Mesh(new THREE.PlaneGeometry(16, 10), wallMat(wall));
  back.position.set(0, 5, -8);
  scene.add(back);
  for (const s of [-1, 1]) {
    const sw = new THREE.Mesh(new THREE.PlaneGeometry(26, 10), wallMat(side));
    sw.position.set(s * 4.2, 5, 3);
    sw.rotation.y = -s * Math.PI / 2;
    scene.add(sw);
  }
  // floor of worn stone slabs
  const [fc, fg] = canvas(1024, 1024);
  fg.fillStyle = id === 'burial' ? '#2a2a30' : '#5a4228';
  fg.fillRect(0, 0, 1024, 1024);
  for (let i = 0; i < 6000; i++) {
    fg.fillStyle = rnd() < 0.5 ? 'rgba(0,0,0,0.08)' : 'rgba(255,230,190,0.05)';
    fg.fillRect(rnd() * 1024, rnd() * 1024, 3 + rnd() * 8, 3 + rnd() * 8);
  }
  fg.strokeStyle = 'rgba(0,0,0,0.5)';
  fg.lineWidth = 5;
  for (let i = 0; i <= 4; i++) {
    fg.beginPath();
    fg.moveTo(0, i * 256);
    fg.lineTo(1024, i * 256);
    fg.moveTo(i * 256 + (i % 2) * 60, 0);
    fg.lineTo(i * 256 + (i % 2) * 60, 1024);
    fg.stroke();
  }
  const ft = tex(fc);
  ft.wrapS = ft.wrapT = THREE.RepeatWrapping;
  ft.repeat.set(3, 6);
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(13, 30), new THREE.MeshStandardMaterial({ map: ft, roughness: 0.75, metalness: 0.05 }));
  floor.rotation.x = -Math.PI / 2;
  floor.position.z = 3;
  scene.add(floor);
  const ceil = new THREE.Mesh(new THREE.PlaneGeometry(13, 30), new THREE.MeshStandardMaterial({ color: 0x120a04, roughness: 1 }));
  ceil.rotation.x = Math.PI / 2;
  ceil.position.set(0, 10, 3);
  scene.add(ceil);

  // a doorway in the back wall with a winged-sun lintel
  const door = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 5.4), new THREE.MeshBasicMaterial({ color: 0x000000 }));
  door.position.set(0, 2.7, -7.98);
  scene.add(door);
  const jambMat = new THREE.MeshStandardMaterial({ color: new THREE.Color(t.base).multiplyScalar(0.9), roughness: 0.8 });
  for (const s of [-1, 1]) {
    const jamb = new THREE.Mesh(new THREE.BoxGeometry(0.6, 5.8, 0.6), jambMat);
    jamb.position.set(s * 1.9, 2.9, -7.7);
    scene.add(jamb);
  }
  const lintel = new THREE.Mesh(new THREE.BoxGeometry(5, 0.9, 0.7), jambMat);
  lintel.position.set(0, 6.2, -7.65);
  scene.add(lintel);
  const sun = new THREE.Mesh(new THREE.SphereGeometry(0.32, 32, 16), M.candy(0xc8200a, 0.15));
  sun.position.set(0, 6.2, -7.2);
  scene.add(sun);
  for (const s of [-1, 1]) {
    const wing = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.16, 0.08), M.gold());
    wing.position.set(s * 1.25, 6.25, -7.25);
    wing.rotation.z = s * 0.08;
    scene.add(wing);
    const wing2 = wing.clone();
    wing2.material = M.candy(0x1b3a9a, 0.2);
    wing2.scale.x = 0.8;
    wing2.position.y = 6.05;
    wing2.position.x = s * 1.1;
    scene.add(wing2);
  }

  // torches down both walls
  for (const s of [-1, 1]) for (const z of [-6, -1.5, 3]) {
    const sc = sconce(s * 3.85, 4, z, t.light);
    sc.rotation.y = s * Math.PI / 2;
    scene.add(sc);
  }

  if (t.extra === 'columns') {
    const stone = new THREE.MeshStandardMaterial({ color: 0xc8a068, roughness: 0.8 });
    for (const s of [-1, 1])
      for (const z of [-4.5, 0.5]) {
        const col = new THREE.Mesh(new THREE.CylinderGeometry(0.6, 0.7, 10, 32), stone);
        col.position.set(s * 3.2, 5, z);
        const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 0.65, 0.7, 32), M.darkGold());
        cap.position.set(s * 3.2, 9.4, z);
        for (let k = 0; k < 4; k++) {
          const band = new THREE.Mesh(new THREE.CylinderGeometry(0.66, 0.66, 0.12, 32), M.candy(0x1b3a9a, 0.3));
          band.position.set(s * 3.2, 1.5 + k * 2.2, z);
          scene.add(band);
        }
        scene.add(col, cap);
      }
  }
  if (t.extra === 'gold') {
    // heaps of treasure against the walls, a chest and tall jars
    for (const [x, z, k] of [[-3, -5, 1.8], [2.9, -4.5, 2], [-3.2, 1.5, 1.3], [3.2, 2, 1.4], [0, -6.8, 1.4]]) {
      const heap = coins();
      heap.scale.setScalar(k);
      heap.position.set(x, 0, z);
      scene.add(heap);
    }
    const chest = new THREE.Group();
    const box = new THREE.Mesh(new THREE.BoxGeometry(2, 1.1, 1.2), new THREE.MeshStandardMaterial({ color: 0x4a2a10, roughness: 0.7 }));
    box.position.y = 0.55;
    const lidM = new THREE.Mesh(new THREE.CylinderGeometry(0.6, 0.6, 2, 24, 1, false, 0, Math.PI), new THREE.MeshStandardMaterial({ color: 0x4a2a10, roughness: 0.7 }));
    lidM.rotation.z = Math.PI / 2;
    lidM.position.y = 1.1;
    for (const bx of [-0.8, 0, 0.8]) {
      const strap = new THREE.Mesh(new THREE.BoxGeometry(0.12, 1.14, 1.24), M.gold());
      strap.position.set(bx, 0.55, 0);
      chest.add(strap);
    }
    chest.add(box, lidM);
    chest.position.set(-2.2, 0, -2.5);
    chest.rotation.y = 0.4;
    scene.add(chest);
    for (const [x, z] of [[2.6, -1.8], [3.2, -0.9], [-3.2, 3.5]]) {
      const jar = new THREE.Mesh(
        new THREE.LatheGeometry([[0, 0], [0.4, 0.05], [0.6, 0.6], [0.5, 1.4], [0.25, 1.7], [0.3, 1.9], [0, 1.9]].map(([r, h]) => new THREE.Vector2(r, h)), 32),
        M.metal(0xb07a2a, 0.35),
      );
      jar.position.set(x, 0, z);
      scene.add(jar);
    }
  }
  if (t.extra === 'tomb') {
    // the Pharaoh's great stone sarcophagus at the back, lit from above in green
    const tomb = new THREE.Mesh(new THREE.BoxGeometry(4.6, 1.8, 2.2), new THREE.MeshStandardMaterial({ color: 0x3a3a42, roughness: 0.6 }));
    tomb.position.set(0, 0.9, -5.6);
    scene.add(tomb);
    const lidS = sarcophagus();
    lidS.rotation.x = -Math.PI / 2;
    lidS.rotation.z = Math.PI / 2;
    lidS.scale.setScalar(1.05);
    lidS.position.set(0, 1.85, -5.6);
    scene.add(lidS);
    const beam = new THREE.SpotLight(0xa8ffe0, 40, 20, 0.35, 0.8);
    beam.position.set(0, 9.5, -5);
    beam.target = tomb;
    scene.add(beam);
    // drifting dust lit by the beam
    for (let i = 0; i < 60; i++) {
      const d = new THREE.Mesh(new THREE.SphereGeometry(0.01 + rnd() * 0.012, 6, 4), glowMat(0xbfffe0, 0.8 + rnd()));
      d.position.set((rnd() - 0.5) * 3, 1 + rnd() * 8, -5 + (rnd() - 0.5) * 2);
      scene.add(d);
    }
  }
  // dust motes in the torchlight
  for (let i = 0; i < 70; i++) {
    const d = new THREE.Mesh(new THREE.SphereGeometry(0.008 + rnd() * 0.012, 6, 4), glowMat(0xffe0b0, 0.6 + rnd()));
    d.position.set((rnd() - 0.5) * 11, rnd() * 9, -7 + rnd() * 14);
    scene.add(d);
  }

  const composer = new EffectComposer(renderer);
  composer.setSize(W, H);
  composer.addPass(new RenderPass(scene, cam));
  composer.addPass(new UnrealBloomPass(new THREE.Vector2(W, H), 0.4, 0.45, 0.9));
  composer.addPass(new OutputPass());
  composer.render();
  return renderer.domElement.toDataURL('image/jpeg', 0.86);
}

/** Every tomb file, keyed by its name under public/art/pharaoh. */
export function renderTomb(ankh) {
  const out = {};
  for (const id of Object.keys(CHAMBERS)) out[`tomb-${id}.jpg`] = renderChamber(id);
  out['sarcophagus.png'] = snapshot(sarcophagus(), { width: 480, height: 800, pad: 0.03, tilt: [0, 0], fov: 18 });
  out['sarcophagus-open.png'] = snapshot(sarcophagusOpen(), { width: 480, height: 800, pad: 0.03, tilt: [0, 0], fov: 18 });
  out['mummy.png'] = snapshot(mummy(), { width: 400, height: 560, pad: 0.04, tilt: [0.15, 0.25], fov: 24 });
  out['coins.png'] = snapshot(coins(), { width: 400, height: 340, pad: 0.04, tilt: [0.45, 0], fov: 22 });
  if (ankh) out['key.png'] = snapshot(ankh(), { width: 320, height: 480, pad: 0.04, tilt: [0.1, -0.35], fov: 22 });
  return out;
}

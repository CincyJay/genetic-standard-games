import Phaser from 'phaser';
import { DISPLAY_FONT, audio, haptics } from '../services.ts';
import { VH, VW, screenDim, text } from './common.ts';

/** Win tiers by multiple of the bet; `art` is the rendered gold title (art/casino/3d/wins.js). */
export const WIN_TIERS = [
  { at: 10, name: 'BIG WIN', art: 'bw-win-big' },
  { at: 25, name: 'HUGE WIN', art: 'bw-win-huge' },
  { at: 50, name: 'MEGA WIN', art: 'bw-win-mega' },
  { at: 100, name: 'EPIC WIN', art: 'bw-win-epic' },
];

const GEMS = ['bw-gem-ruby', 'bw-gem-emerald', 'bw-gem-sapphire', 'bw-gem-amethyst'];

export function tierFor(win: number, bet: number): number {
  let t = -1;
  WIN_TIERS.forEach((x, i) => {
    if (win >= x.at * bet) t = i;
  });
  return t;
}

/**
 * Light rays painted once into a texture: warm gold, or (for the higher tiers) a
 * prism of colours like light through cut glass.
 */
function raysTexture(scene: Phaser.Scene, prism: boolean): string {
  const key = prism ? 'tex-rays-prism' : 'tex-rays';
  if (scene.textures.exists(key)) return key;
  const size = 1800;
  const tex = scene.textures.createCanvas(key, size, size)!;
  const ctx = tex.getContext();
  const c = size / 2;
  const n = 24;
  for (let i = 0; i < n; i++) {
    const a0 = (i / n) * Math.PI * 2;
    const a1 = a0 + (Math.PI / n) * (i % 2 ? 0.55 : 0.95);
    const hue = prism ? (i * 47) % 360 : 42;
    const grad = ctx.createRadialGradient(c, c, 60, c, c, c);
    grad.addColorStop(0, `hsla(${hue},100%,${prism ? 72 : 70}%,0.75)`);
    grad.addColorStop(0.45, `hsla(${hue},100%,62%,0.25)`);
    grad.addColorStop(1, `hsla(${hue},100%,60%,0)`);
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(c, c);
    ctx.arc(c, c, c, a0, a1);
    ctx.closePath();
    ctx.fill();
  }
  const glow = ctx.createRadialGradient(c, c, 0, c, c, 520);
  glow.addColorStop(0, 'rgba(255,250,220,0.95)');
  glow.addColorStop(0.35, 'rgba(255,220,130,0.45)');
  glow.addColorStop(1, 'rgba(255,200,90,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, size, size);
  tex.refresh();
  return key;
}

/** The plaque the amount rolls up on: navy glass in a gold frame. */
function plaque(scene: Phaser.Scene, x: number, y: number, w: number, h: number): Phaser.GameObjects.Graphics {
  const g = scene.add.graphics({ x, y });
  g.fillStyle(0x000000, 0.5).fillRoundedRect(-w / 2 - 6, -h / 2 + 10, w + 12, h + 4, 26);
  g.fillStyle(0x6a3a08, 1).fillRoundedRect(-w / 2 - 10, -h / 2 - 10, w + 20, h + 20, 30);
  g.fillStyle(0xf2c75a, 1).fillRoundedRect(-w / 2 - 6, -h / 2 - 6, w + 12, h + 12, 28);
  g.fillStyle(0xfff0b8, 1).fillRoundedRect(-w / 2 - 6, -h / 2 - 6, w + 12, 8, { tl: 28, tr: 28, bl: 0, br: 0 });
  g.fillStyle(0x08102e, 1).fillRoundedRect(-w / 2, -h / 2, w, h, 22);
  g.fillStyle(0x1a2a6a, 0.6).fillRoundedRect(-w / 2 + 6, -h / 2 + 6, w - 12, h / 2 - 6, { tl: 18, tr: 18, bl: 0, br: 0 });
  return g;
}

/**
 * Full-screen big-win celebration: prism rays behind a gold title (BIG, HUGE, MEGA,
 * EPIC) that climbs as the counter rolls, an open treasure chest spraying coins and
 * gems, and a heap of gold along the bottom. Tap to skip to the total, tap again to
 * close. The coins were already paid; this only shows them.
 */
export function showBigWin(scene: Phaser.Scene, win: number, bet: number, done?: () => void): void {
  const top = tierFor(win, bet);
  if (top < 0) {
    done?.();
    return;
  }
  const cx = VW / 2;
  const view = scene.cameras.main.worldView;
  const bottom = Math.max(VH, view.bottom || VH);
  const D = 400;
  const parts: Phaser.GameObjects.GameObject[] = [];
  const keep = <T extends Phaser.GameObjects.GameObject>(o: T): T => (parts.push(o), o);
  const dim = screenDim(scene, 0.8, D);

  // rays: warm gold, turning to a prism once the win climbs past BIG
  const rays = keep(scene.add.image(cx, 600, raysTexture(scene, false)).setDepth(D + 1).setScale(0.2).setAlpha(0).setBlendMode(Phaser.BlendModes.ADD));
  const prism = keep(scene.add.image(cx, 600, raysTexture(scene, true)).setDepth(D + 1).setScale(1.15).setAlpha(0).setBlendMode(Phaser.BlendModes.ADD));
  scene.tweens.add({ targets: rays, scale: 1.15, alpha: 0.9, duration: 550, ease: 'Back.easeOut' });
  scene.tweens.add({ targets: rays, angle: 360, duration: 20000, repeat: -1 });
  scene.tweens.add({ targets: prism, angle: -360, duration: 26000, repeat: -1 });

  // the heap of gold rises along the bottom edge
  const heap = keep(scene.add.image(cx, bottom + 200, 'bw-coin-heap').setDepth(D + 2).setOrigin(0.5, 1).setDisplaySize(1180, 394));
  scene.tweens.add({ targets: heap, y: bottom + 40, duration: 700, delay: 150, ease: 'Cubic.easeOut' });

  // the chest bounces up out of the heap
  const chestY = Math.min(1330, bottom - 430);
  const chestGlow = keep(scene.add.image(cx, chestY - 60, 'fx-glow').setDepth(D + 2).setDisplaySize(900, 700).setTint(0xffd070).setBlendMode(Phaser.BlendModes.ADD).setAlpha(0));
  const chest = keep(scene.add.image(cx, chestY + 500, 'bw-chest').setDepth(D + 3).setDisplaySize(700, 612));
  scene.tweens.add({ targets: chest, y: chestY, duration: 650, delay: 250, ease: 'Back.easeOut' });
  scene.tweens.add({ targets: chestGlow, alpha: 0.85, duration: 500, delay: 700 });
  scene.tweens.add({ targets: chestGlow, scale: { from: chestGlow.scale, to: chestGlow.scale * 1.12 }, duration: 700, yoyo: true, repeat: -1, delay: 1200, ease: 'Sine.easeInOut' });

  // coins and gems spray out of the chest and rain back down
  const spout = chestY - 150;
  const fountains: Phaser.GameObjects.Particles.ParticleEmitter[] = [];
  const coins = keep(scene.add.particles(cx, spout, 'coin', {
    speedY: { min: -1900, max: -1100 }, speedX: { min: -520, max: 520 }, gravityY: 2400, lifespan: 2200,
    scale: { min: 0.3, max: 0.55 }, rotate: { min: 0, max: 360 }, frequency: 30, quantity: 2, emitting: false,
  }).setDepth(D + 4));
  fountains.push(coins);
  for (const g of GEMS) {
    const e = keep(scene.add.particles(cx, spout, g, {
      speedY: { min: -1800, max: -1000 }, speedX: { min: -460, max: 460 }, gravityY: 2400, lifespan: 2200,
      scale: { min: 0.45, max: 0.75 }, rotate: { min: -40, max: 40 }, frequency: 260, quantity: 1, emitting: false,
    }).setDepth(D + 4));
    fountains.push(e);
  }
  scene.time.delayedCall(800, () => fountains.forEach((f) => f.start()));
  // the bigger tiers also get coins falling from the top
  const rain = keep(scene.add.particles(0, Math.min(0, view.top || 0) - 60, 'coin', {
    x: { min: 0, max: VW }, speedY: { min: 300, max: 700 }, speedX: { min: -60, max: 60 }, gravityY: 900, lifespan: 2600,
    scale: { min: 0.25, max: 0.45 }, rotate: { min: 0, max: 360 }, frequency: 45, quantity: 1, emitting: false,
  }).setDepth(D + 2));

  // twinkles across the title
  const twinkle = keep(scene.add.particles(cx, 560, 'fx-spark', {
    x: { min: -400, max: 400 }, y: { min: -200, max: 200 }, scale: { start: 0.9, end: 0 }, lifespan: 600,
    frequency: 90, quantity: 1, blendMode: 'ADD', tint: 0xfff3c0,
  }).setDepth(D + 6));

  const title = keep(scene.add.image(cx, 560, WIN_TIERS[0]!.art).setDepth(D + 5).setScale(0));
  const titleScale = Math.min(1, 940 / 900);
  scene.tweens.add({ targets: title, scale: titleScale, duration: 480, ease: 'Back.easeOut' });
  const breathe = scene.tweens.add({ targets: title, scale: titleScale * 1.04, duration: 520, yoyo: true, repeat: -1, delay: 600, ease: 'Sine.easeInOut' });

  const plq = keep(plaque(scene, cx, 950, 760, 150).setDepth(D + 5).setAlpha(0));
  const amount = keep(text(scene, cx, 950, '0', 104, '900', '#ffe9a0', DISPLAY_FONT).setStroke('#2a1200', 12).setDepth(D + 6).setAlpha(0));
  amount.setShadow(0, 6, '#000000', 10, true, true);
  scene.tweens.add({ targets: [plq, amount], alpha: 1, duration: 300, delay: 300 });
  const hint = keep(text(scene, cx, bottom - 90, 'Tap to continue', 40, '800', '#ffffff').setStroke('#000000', 8).setDepth(D + 7).setAlpha(0));

  // count-up: each tier gets its own stretch of time, so the climb feels like a build
  const duration = 1800 + top * 1500;
  let tier = 0;
  let finished = false;
  let coinTick = 0;
  const setTier = (i: number) => {
    if (i === tier) return;
    tier = i;
    breathe.pause();
    title.setTexture(WIN_TIERS[i]!.art).setScale(titleScale * 1.7);
    scene.tweens.add({ targets: title, scale: titleScale, duration: 380, ease: 'Back.easeOut', onComplete: () => breathe.resume() });
    if (i >= 1) scene.tweens.add({ targets: prism, alpha: 0.75, duration: 400 });
    if (i >= 2) rain.start();
    scene.cameras.main.shake(300, 0.008);
    scene.cameras.main.flash(220, 255, 236, 170);
    const burst = scene.add.particles(cx, 560, 'fx-spark', { speed: { min: 300, max: 900 }, scale: { start: 1, end: 0 }, lifespan: 700, quantity: 40, blendMode: 'ADD', tint: 0xffe08a, emitting: false }).setDepth(D + 6);
    burst.explode(40);
    scene.time.delayedCall(900, () => burst.destroy());
    audio.win();
    haptics.fire('success');
  };
  const counter = scene.tweens.addCounter({
    from: 0,
    to: win,
    duration,
    delay: 300,
    ease: 'Sine.easeOut',
    onUpdate: (tw) => {
      const v = Math.round(tw.getValue() ?? 0);
      amount.setText(v.toLocaleString('en-US'));
      amount.setScale(Math.min(1, 700 / amount.width));
      for (let i = WIN_TIERS.length - 1; i >= 0; i--) {
        if (i <= top && v >= WIN_TIERS[i]!.at * bet) {
          setTier(i);
          break;
        }
      }
      if (++coinTick % 6 === 0) audio.coins(2);
    },
    onComplete: () => finish(),
  });
  audio.win();
  haptics.fire('success');

  const finish = () => {
    if (finished) return;
    finished = true;
    counter.stop();
    setTier(top);
    amount.setText(win.toLocaleString('en-US'));
    amount.setScale(Math.min(1, 700 / amount.width));
    const s = amount.scale;
    scene.tweens.add({ targets: amount, scale: { from: s * 1.3, to: s }, duration: 320, ease: 'Back.easeOut' });
    scene.time.delayedCall(900, () => fountains.forEach((f) => f.stop()));
    hint.setAlpha(1);
    scene.tweens.add({ targets: hint, alpha: 0.4, duration: 600, yoyo: true, repeat: -1 });
    // closes by itself after a moment so autoplay keeps going
    scene.time.delayedCall(2800, close);
  };
  let closed = false;
  const close = () => {
    if (closed) return;
    closed = true;
    zone.destroy();
    fountains.forEach((f) => f.stop());
    rain.stop();
    twinkle.stop();
    scene.tweens.add({
      targets: parts.filter((p) => !(p instanceof Phaser.GameObjects.Particles.ParticleEmitter)),
      alpha: 0,
      duration: 300,
      onComplete: () => {
        dim.destroy();
        parts.forEach((o) => !(o instanceof Phaser.GameObjects.Particles.ParticleEmitter) && o.destroy());
        // let the last coins fall away
        scene.time.delayedCall(1500, () => parts.forEach((o) => o.active && o.destroy()));
        done?.();
      },
    });
  };
  const zone = scene.add.zone(cx, VH / 2, VW * 3, VH * 3).setDepth(D + 8).setScrollFactor(0).setInteractive();
  zone.on('pointerup', () => (finished ? close() : finish()));
  (globalThis as Record<string, unknown>).__bigWin = { skip: () => (finished ? close() : finish()) };
}

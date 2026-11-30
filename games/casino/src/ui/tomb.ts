import Phaser from 'phaser';
import { popIn } from '@tgs/kit';
import { tombBoard, type Machine, type TombTile } from '../logic/slots.ts';
import { DISPLAY_FONT, GOLD, THEME, audio, fmt, haptics } from '../services.ts';
import { VH, VW, makeButton, text } from './common.ts';

/**
 * Pharaoh's Gold tomb bonus, played on the machine itself: the reel window becomes a
 * view into the tomb, three chambers deep, with six sarcophagi in each. Each holds
 * coins, the ankh key down to the next chamber, or a mummy that ends the bonus. What
 * each one holds is dealt before the player taps (logic/slots.ts tombBoard), so where
 * they tap never changes the odds.
 */

/** Where the bonus sits on the cabinet: the reel window, the panel above it, and the strip below. */
export interface TombFrame {
  win: [number, number, number, number];
  head: [number, number, number, number];
  total: [number, number];
}

const DEPTH = 300;
const CHAMBER_ART = ['ph-window-hall', 'ph-window-treasury', 'ph-window-burial'];
const SARC_W = 165;
const SARC_H = 275;

/** A navy glass plaque in a gold frame. */
function plate(scene: Phaser.Scene, x: number, y: number, w: number, h: number): Phaser.GameObjects.Graphics {
  const g = scene.add.graphics({ x, y });
  g.fillStyle(0x5a3006, 1).fillRoundedRect(-w / 2 - 6, -h / 2 - 6, w + 12, h + 12, 16);
  g.fillStyle(0xe8b84a, 1).fillRoundedRect(-w / 2 - 3, -h / 2 - 3, w + 6, h + 6, 14);
  g.fillStyle(0x08102e, 1).fillRoundedRect(-w / 2, -h / 2, w, h, 12);
  g.fillStyle(0x1a2a6a, 0.5).fillRoundedRect(-w / 2 + 4, -h / 2 + 4, w - 8, h / 2 - 4, { tl: 10, tr: 10, bl: 0, br: 0 });
  return g;
}

export function tombBonus(scene: Phaser.Scene, m: Machine, bet: number, frame: TombFrame, done: (won: number) => void): void {
  const board = tombBoard(m);
  const top = Math.max(...m.tomb![m.tomb!.length - 1]!.prizes);
  const [wx0, wy0, wx1, wy1] = frame.win;
  const ww = wx1 - wx0;
  const wh = wy1 - wy0;
  const wcx = (wx0 + wx1) / 2;
  const [hx0, hy0, hx1, hy1] = frame.head;
  const hcx = (hx0 + hx1) / 2;
  const hcy = (hy0 + hy1) / 2;
  // two rows of three, under the line of instructions at the top of the window
  const spots: [number, number][] = [];
  for (const row of [0, 1]) for (const col of [-1, 0, 1]) spots.push([wcx + col * (ww / 3.05), wy0 + 66 + SARC_H / 2 + row * (SARC_H + 30)]);

  const all: Phaser.GameObjects.GameObject[] = [];
  const keep = <T extends Phaser.GameObjects.GameObject>(o: T): T => (all.push(o), o);
  // the rest of the machine stays in view but can't be pressed
  keep(scene.add.zone(VW / 2, VH / 2, VW * 3, VH * 3).setDepth(DEPTH).setInteractive());
  // the window: a view into the chamber, with the sarcophagi in it
  const view = keep(scene.add.image(wcx, (wy0 + wy1) / 2, CHAMBER_ART[0]!).setDisplaySize(ww, wh).setDepth(DEPTH + 1));
  const shade = keep(scene.add.graphics().setDepth(DEPTH + 1));
  shade.fillGradientStyle(0x000000, 0x000000, 0x000000, 0x000000, 0.75, 0.75, 0, 0).fillRect(wx0, wy0, ww, 90);
  const layer = keep(scene.add.container(0, 0).setDepth(DEPTH + 2));
  const windowMask = scene.make.graphics({}, false).fillRect(wx0, wy0, ww, wh).createGeometryMask();
  layer.setMask(windowMask);
  const fx = keep(scene.add.container(0, 0).setDepth(DEPTH + 5));
  let total = 0;
  let busy = false;
  /** Endless glows in the current chamber, stopped before it is cleared. */
  let loops: Phaser.Tweens.Tween[] = [];

  // the panel above the window: the game's name and which chamber this is
  keep(plate(scene, hcx, hcy, hx1 - hx0 - 24, hy1 - hy0 - 16).setDepth(DEPTH + 3));
  const header = keep(text(scene, hcx, hcy - 17, 'PICK A SACRED TOMB!', 46, '900', GOLD, DISPLAY_FONT).setStroke('#1a0c02', 8).setDepth(DEPTH + 4));
  const sub = keep(text(scene, hcx, hcy + 28, '', 24, '800', '#bfd4ff').setStroke('#000000', 5).setDepth(DEPTH + 4));
  const say = keep(text(scene, wcx, wy0 + 32, '', 26, '800', '#fff1cf').setStroke('#000000', 6).setDepth(DEPTH + 4));
  say.setWordWrapWidth(ww - 30).setAlign('center');
  // the strip under the window: what's been found so far
  keep(plate(scene, frame.total[0], frame.total[1], 460, 56).setDepth(DEPTH + 3));
  const totalText = keep(text(scene, frame.total[0], frame.total[1], 'BONUS WIN: 0', 32, '900', '#ffe9a0', DISPLAY_FONT).setStroke('#1a0c02', 6).setDepth(DEPTH + 4));
  const addToTotal = (n: number) => {
    const from = total;
    total += n;
    const shown = { v: from };
    scene.tweens.add({ targets: shown, v: total, duration: 600, ease: 'Cubic.easeOut', onUpdate: () => totalText.setText(`BONUS WIN: ${fmt(Math.round(shown.v))}`) });
    scene.tweens.add({ targets: totalText, scale: { from: 1.25, to: 1 }, duration: 320, ease: 'Back.easeOut' });
  };

  /** The label still showing from the last pick; a new one replaces it. */
  let shown: Phaser.GameObjects.Container | null = null;
  /** A label that rises over a sarcophagus, kept inside the window. */
  const callout = (x: number, y: number, big: string, small: string, color: string) => {
    const old = shown;
    if (old?.active) {
      scene.tweens.killTweensOf(old);
      scene.tweens.add({ targets: old, alpha: 0, scale: 0.7, duration: 160, onComplete: () => old.destroy() });
    }
    const c = scene.add.container(Phaser.Math.Clamp(x, wx0 + 140, wx1 - 140), Math.max(y, wy0 + 120));
    const title = text(scene, 0, 0, big, 54, '900', color, DISPLAY_FONT).setStroke('#1a0c02', 10);
    title.setScale(Math.min(1, 260 / title.width));
    c.add(title);
    if (small) c.add(text(scene, 0, 46, small, 30, '900', '#ffffff').setStroke('#1a0c02', 7));
    fx.add(c);
    popIn(scene, c);
    scene.tweens.add({ targets: c, y: c.y - 16, duration: 1400, ease: 'Sine.easeOut' });
    shown = c;
    return c;
  };

  const sparkle = (x: number, y: number, n: number, tint = 0xffe08a) => {
    const e = scene.add.particles(x, y, 'fx-spark', {
      speed: { min: 120, max: 420 }, scale: { start: 0.5, end: 0 }, lifespan: 700, quantity: n, tint, blendMode: 'ADD', emitting: false,
    });
    fx.add(e);
    e.explode(n);
    scene.time.delayedCall(900, () => e.destroy());
  };

  /** Coins and a gem leap out of an opened sarcophagus. */
  const spill = (x: number, y: number, n: number) => {
    const e = scene.add.particles(x, y, 'coin', {
      speedY: { min: -900, max: -500 }, speedX: { min: -260, max: 260 }, gravityY: 1800, lifespan: 900,
      scale: { min: 0.2, max: 0.34 }, rotate: { min: 0, max: 360 }, quantity: n, emitting: false,
    });
    fx.add(e);
    e.explode(n);
    scene.time.delayedCall(1100, () => e.destroy());
  };

  const enter = (c: number) => {
    loops.forEach((t) => t.remove());
    loops = [];
    layer.removeAll(true);
    fx.removeAll(true);
    view.setTexture(CHAMBER_ART[c]!).setDisplaySize(ww, wh);
    const chamber = m.tomb![c]!;
    sub.setText(`CHAMBER ${c + 1} OF ${m.tomb!.length} · ${chamber.name.toUpperCase()}`);
    say.setText(c === 0 ? 'Find the ankh key to go deeper' : chamber.key ? 'A mummy sleeps here. Find the key first' : 'The Pharaoh rests here, with a mummy');
    popIn(scene, sub);
    const tiles = board[c]!;
    const opened = tiles.map(() => false);
    const lids: Phaser.GameObjects.Container[] = [];

    const open = (i: number, reveal: boolean) => {
      opened[i] = true;
      const [x, y] = spots[i]!;
      const t = tiles[i]!;
      const lid = lids[i]!;
      scene.tweens.killTweensOf(lid);
      scene.tweens.killTweensOf(lid.list);
      const content = scene.add.container(x, y);
      layer.addAt(content, layer.getIndex(lid));
      if (reveal) {
        // the ones left unopened: shown quietly, smaller and dimmed
        lid.destroy();
        content.setAlpha(0.55).setScale(0.8);
        if (t.kind === 'coins') content.add(scene.add.image(0, 40, t.mult === top ? 'ph-mask' : 'ph-coins').setDisplaySize(t.mult === top ? 150 : 170, t.mult === top ? 177 : 144));
        if (t.kind === 'key') content.add(scene.add.image(0, 20, 'ph-key').setDisplaySize(90, 135));
        if (t.kind === 'mummy') content.add(scene.add.image(0, 20, 'ph-mummy').setDisplaySize(130, 182));
        content.add(text(scene, 0, -90, t.kind === 'coins' ? `×${t.mult}` : t.kind === 'key' ? 'KEY' : 'MUMMY', 36, '900', '#d9c8a0').setStroke('#1a0c02', 7));
        return;
      }
      return content;
    };

    const finish = (why: 'mummy' | 'empty') => {
      tiles.forEach((_, j) => !opened[j] && open(j, true));
      say.setText(why === 'mummy' ? 'The mummy chases you out with your treasure!' : 'You have emptied the tomb!');
      const dark = keep(scene.add.rectangle(wcx, (wy0 + wy1) / 2, ww, wh, 0x000000, 0).setDepth(DEPTH + 6));
      scene.tweens.add({ targets: dark, fillAlpha: 0.55, duration: 400 });
      const btn = keep(
        makeButton(scene, wcx, (wy0 + wy1) / 2 + 40, `Collect ${fmt(total)}`, () => {
          if (!btn.input?.enabled) return;
          btn.disableInteractive();
          loops.forEach((t) => t.remove());
          all.forEach((o) => o.destroy());
          windowMask.destroy();
          done(total);
        }, { width: 520, height: 130, fontSize: 48, theme: THEME }).setDepth(DEPTH + 7),
      );
      popIn(scene, btn);
    };

    const tap = (i: number) => {
      if (busy || opened[i]) return;
      busy = true;
      audio.unlock();
      haptics.fire('light');
      const [x, y] = spots[i]!;
      const lid = lids[i]!;
      const t: TombTile = tiles[i]!;
      const content = open(i, false)!;
      // the lid rattles, then lifts away
      scene.tweens.add({
        targets: lid, angle: { from: -3, to: 3 }, duration: 60, yoyo: true, repeat: 3,
        onComplete: () => {
          audio.reelStop();
          scene.tweens.add({ targets: lid, y: y - 110, alpha: 0, scaleX: lid.scaleX * 1.08, duration: 380, ease: 'Cubic.easeIn', onComplete: () => lid.destroy() });
          scene.time.delayedCall(220, () => reveal(t, x, y, content));
        },
      });
    };

    const reveal = (t: TombTile, x: number, y: number, content: Phaser.GameObjects.Container) => {
      if (t.kind === 'coins') {
        const mask = t.mult === top;
        const glow = scene.add.image(0, 40, 'fx-glow').setDisplaySize(260, 260).setTint(0xffc860).setBlendMode(Phaser.BlendModes.ADD).setAlpha(0.8);
        const img = scene.add.image(0, mask ? 20 : 50, mask ? 'ph-mask' : 'ph-coins').setDisplaySize(mask ? 200 : 210, mask ? 236 : 178);
        content.add([glow, img]);
        // grow to its set size (popIn would grow it to the texture's own size)
        const sx = img.scaleX;
        const sy = img.scaleY;
        img.setScale(0);
        scene.tweens.add({ targets: img, scaleX: sx, scaleY: sy, duration: 380, ease: 'Back.easeOut' });
        const win = t.mult * bet;
        if (mask) {
          // the top prize takes the middle of the window, then sinks back into its tomb
          const wcy = (wy0 + wy1) / 2;
          const stage = scene.add.container(wcx, wcy - 50);
          const halo = scene.add.image(0, 0, 'fx-glow').setDisplaySize(560, 560).setTint(0xffd060).setBlendMode(Phaser.BlendModes.ADD).setAlpha(0.9);
          const big = scene.add.image(0, 0, 'ph-mask').setDisplaySize(300, 354);
          stage.add([halo, big]);
          fx.add(stage);
          stage.setScale(0);
          scene.tweens.add({ targets: stage, scale: 1, duration: 520, ease: 'Back.easeOut' });
          scene.tweens.add({ targets: halo, angle: 360, duration: 6000, repeat: -1 });
          const label = callout(wcx, wcy + 190, "PHARAOH'S MASK", `+${fmt(win)}`, '#ffe14a');
          scene.time.delayedCall(1700, () => {
            if (!stage.active) return;
            scene.tweens.add({ targets: stage, x, y: y + 20, scale: 0.55, alpha: 0, duration: 450, ease: 'Cubic.easeIn', onComplete: () => stage.destroy() });
            if (label.active) scene.tweens.add({ targets: label, alpha: 0, duration: 300, onComplete: () => label.destroy() });
          });
        } else callout(x, y - 40, `×${t.mult}`, `+${fmt(win)}`, GOLD);
        sparkle(x, y + 30, mask ? 40 : 18);
        spill(x, y + 20, mask ? 24 : 6 + Math.min(14, t.mult));
        audio.chips(4);
        if (mask) {
          audio.win();
          scene.cameras.main.flash(300, 255, 220, 120);
        }
        haptics.fire('medium');
        addToTotal(win);
        scene.time.delayedCall(mask ? 2200 : 650, () => {
          busy = false;
          // only the key and mummies left in the last chamber: it's empty of treasure
          if (!m.tomb![c]!.key && tiles.every((tt, j) => opened[j] || tt.kind !== 'coins')) finish('empty');
        });
      } else if (t.kind === 'key') {
        const glow = scene.add.image(0, 0, 'fx-glow').setDisplaySize(260, 320).setTint(0x9ad8ff).setBlendMode(Phaser.BlendModes.ADD).setAlpha(0.8);
        const img = scene.add.image(0, 70, 'ph-key').setDisplaySize(110, 165);
        content.add([glow, img]);
        scene.tweens.add({ targets: img, y: -10, duration: 600, ease: 'Back.easeOut' });
        scene.tweens.add({ targets: img, angle: { from: -6, to: 6 }, duration: 500, yoyo: true, repeat: 2 });
        callout(x, y - 60, 'ANKH KEY', 'The way down opens', '#bfe8ff');
        sparkle(x, y, 30, 0xbfe8ff);
        audio.complete();
        haptics.fire('success');
        say.setText('Down to the next chamber…');
        scene.time.delayedCall(1300, () => {
          tiles.forEach((_, j) => !opened[j] && open(j, true));
          scene.time.delayedCall(1300, () => {
            const black = keep(scene.add.rectangle(wcx, (wy0 + wy1) / 2, ww, wh, 0x000000, 0).setDepth(DEPTH + 6));
            scene.tweens.add({
              targets: black, fillAlpha: 1, duration: 350,
              onComplete: () => {
                enter(c + 1);
                busy = false;
                scene.tweens.add({ targets: black, fillAlpha: 0, duration: 450, onComplete: () => black.destroy() });
              },
            });
          });
        });
      } else {
        const img = scene.add.image(0, 50, 'ph-mummy').setDisplaySize(130, 182).setAlpha(0);
        content.add(img);
        scene.tweens.add({ targets: img, y: -10, alpha: 1, displayWidth: 180, displayHeight: 252, duration: 700, ease: 'Back.easeOut' });
        scene.cameras.main.shake(450, 0.012);
        scene.cameras.main.flash(250, 80, 255, 150);
        callout(x, y - 90, 'THE MUMMY WAKES!', '', '#8affb8');
        audio.invalid();
        haptics.fire('error');
        scene.time.delayedCall(1200, () => finish('mummy'));
      }
    };

    // test hook: open sarcophagus i in this chamber
    (globalThis as Record<string, unknown>).__tomb = { chamber: c, tap, busy: () => busy, tiles: () => tiles.map((t) => t.kind) };
    tiles.forEach((_, i) => {
      const [x, y] = spots[i]!;
      // a pool of shadow under each one, the open case behind, the lid on top
      const pool = scene.add.image(x, y + SARC_H / 2 - 6, 'fx-glow').setDisplaySize(SARC_W * 1.5, 50).setTint(0x000000).setAlpha(0.8);
      layer.add(pool);
      layer.add(scene.add.image(x, y, 'ph-sarcophagus-open').setDisplaySize(SARC_W, SARC_H));
      const lid = scene.add.container(x, y);
      const glow = scene.add.image(0, 0, 'fx-glow').setDisplaySize(SARC_W * 1.8, SARC_H * 1.3).setBlendMode(Phaser.BlendModes.ADD).setAlpha(0.3).setTint(0xffc860);
      lid.add([glow, scene.add.image(0, 0, 'ph-sarcophagus').setDisplaySize(SARC_W, SARC_H)]);
      lid.setSize(SARC_W, SARC_H).setInteractive({ useHandCursor: true });
      lid.on('pointerup', () => tap(i));
      layer.add(lid);
      lids.push(lid);
      loops.push(scene.tweens.add({ targets: glow, alpha: 0.6, duration: 900 + i * 90, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' }));
      lid.setScale(0);
      scene.tweens.add({ targets: lid, scale: 1, duration: 420, delay: 150 + i * 70, ease: 'Back.easeOut' });
    });
  };

  audio.win();
  popIn(scene, header);
  enter(0);
}

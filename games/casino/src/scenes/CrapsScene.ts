import Phaser from 'phaser';
import { PAYS_TEXT, POINTS, canBet, resolveRoll, type CrapsBet } from '../logic/craps.ts';
import { secureRandom } from '../logic/cards.ts';
import { DISPLAY_FONT, GOLD, THEME, audio, fmt, haptics, player, wallet } from '../services.ts';
import { VW, backdrop, banner, chipPicker, coinBar, coinShower, frame, makeButton, outOfCoins, text } from '../ui/common.ts';
import { Dealer } from '../ui/dealer.ts';
import { PURPLE_BUTTON, extraHeight, heroDealer } from '../ui/lounge.ts';
import { SPOT_MAX, TABLE_CHIPS, stackChips } from '../ui/tablekit.ts';

interface Area {
  id: CrapsBet;
  x: number;
  y: number;
  w: number;
  h: number;
  /** Where its chips stack, from the area's top-left. */
  chip: [number, number];
}

const L = 40; // the layout's left edge
const R = 1040; // and right
const POINT_LABEL: Record<number, string> = { 4: '4', 5: '5', 6: 'SIX', 8: '8', 9: 'NINE', 10: '10' };
const PLACE_W = (R - L) / 6;
/** The row where the dice come to rest against the back wall, beside the dealer. */
const DICE_Y = 452;
const FIELD_NUMBERS = [2, 3, 4, 9, 10, 11, 12];
const HARD: [CrapsBet, number, number, number][] = [
  ['hard6', 3, L, 670],
  ['hard8', 4, L + 250, 670],
  ['hard4', 2, L, 795],
  ['hard10', 5, L + 250, 795],
];
const PROPS: [CrapsBet, string, number, number[]][] = [
  ['any7', 'ANY SEVEN', 670, []],
  ['anyCraps', 'ANY CRAPS', 750, [1, 1]],
  ['yo', 'YO \u00b7 ELEVEN', 830, [5, 6]],
];
const PROP_X = L + 510;
const PROP_W = R - PROP_X;
const AREAS: Area[] = [
  ...POINTS.map((n, i): Area => ({ id: `place${n}` as CrapsBet, x: L + i * PLACE_W, y: 500, w: PLACE_W, h: 150, chip: [PLACE_W / 2, 116] })),
  ...HARD.map(([id, , x, y]): Area => ({ id, x, y, w: 240, h: 115, chip: [66, 52] })),
  ...PROPS.map(([id, , y]): Area => ({ id, x: PROP_X, y, w: PROP_W, h: 80, chip: [PROP_W - 56, 34] })),
  { id: 'field', x: L, y: 930, w: R - L, h: 140, chip: [R - L - 90, 70] },
  { id: 'dontPass', x: L, y: 1090, w: R - L, h: 82, chip: [R - L - 90, 38] },
  { id: 'pass', x: L, y: 1192, w: R - L, h: 150, chip: [R - L - 90, 72] },
  { id: 'passOdds', x: 290, y: 1362, w: 500, h: 100, chip: [500 - 70, 46] },
];
const GOLD_LINE = 0xe9c86a;
const CREAM = '#fdf3dc';
const PAYS = 'rgba(253,243,220,0.72)';

/** Craps: pass line and odds, don't pass, field, place bets, hardways and props. */
export class CrapsScene extends Phaser.Scene {
  private bets: Partial<Record<CrapsBet, number>> = {};
  private point: number | null = null;
  private chip = 100;
  private refresh!: () => void;
  private layer!: Phaser.GameObjects.Container;
  private puck!: Phaser.GameObjects.Container;
  private callText!: Phaser.GameObjects.Text;
  private dice: Phaser.GameObjects.Image[] = [];
  private rolling = false;
  private dealer!: Dealer;
  private controls: Phaser.GameObjects.GameObject[] = [];

  constructor() {
    super('craps');
  }

  private rollLabel!: Phaser.GameObjects.Text;

  create(): void {
    frame(this);
    backdrop(this, 'table-craps');
    this.refresh = coinBar(this, 'Craps', () => {
      if (!this.rolling) this.scene.start('room', { room: 'tables' });
    }, 'craps');
    this.dealer = heroDealer(this, 'craps', DICE_Y - 40, 372, 290);
    this.rolling = false;
    this.dice = [];
    this.drawLayout();
    this.layer = this.add.container(0, 0).setDepth(5);
    this.puck = this.add.container(0, 0).setDepth(6);
    this.callText = text(this, VW / 2, 1508, 'Come-out roll \u00b7 bet the Pass Line', 34, '900', '#ffffff').setDepth(8).setStroke('#06240f', 7);
    this.controls = [];
    this.drawControls();
    this.drawBets();
    this.drawPuck();
    (globalThis as Record<string, unknown>).__craps = {
      rolling: () => this.rolling,
      point: () => this.point,
      bet: (id: CrapsBet, amount: number) => this.place(id, amount),
      roll: (d1?: number, d2?: number) => this.roll(d1, d2),
    };
  }

  /** The printed felt: gold-lined places, the one-roll bets in a red box, dice where a bet needs them. */
  private drawLayout(): void {
    const g = this.add.graphics().setDepth(1);
    const box = (x: number, y: number, w: number, h: number, alpha = 0.14): void => {
      g.fillStyle(0x000000, alpha).fillRoundedRect(x + 4, y + 4, w - 8, h - 8, 10);
      g.lineStyle(3, GOLD_LINE, 0.8).strokeRoundedRect(x + 4, y + 4, w - 8, h - 8, 10);
    };
    const label = (x: number, y: number, s: string, size: number, color = CREAM): Phaser.GameObjects.Text =>
      text(this, x, y, s, size, '900', color, DISPLAY_FONT).setDepth(2);
    const pays = (x: number, y: number, id: CrapsBet): Phaser.GameObjects.Text => text(this, x, y, PAYS_TEXT[id], 20, '700', PAYS).setDepth(2);
    // flat white dice, printed on the felt
    const PIPS: Record<number, [number, number][]> = {
      1: [[0, 0]], 2: [[-1, -1], [1, 1]], 3: [[-1, -1], [0, 0], [1, 1]], 4: [[-1, -1], [1, -1], [-1, 1], [1, 1]],
      5: [[-1, -1], [1, -1], [0, 0], [-1, 1], [1, 1]], 6: [[-1, -1], [1, -1], [-1, 0], [1, 0], [-1, 1], [1, 1]],
    };
    const dice = (x: number, y: number, faces: number[], size: number): void =>
      faces.forEach((f, i) => {
        const cx = x + (i - (faces.length - 1) / 2) * (size + 6);
        g.fillStyle(0x000000, 0.3).fillRoundedRect(cx - size / 2 + 2, y - size / 2 + 3, size, size, size * 0.2);
        g.fillStyle(0xfbf7ee, 1).fillRoundedRect(cx - size / 2, y - size / 2, size, size, size * 0.2);
        g.fillStyle(0x1d1d22, 1);
        for (const [px, py] of PIPS[f]!) g.fillCircle(cx + px * size * 0.27, y + py * size * 0.27, size * 0.09);
      });

    // place numbers
    POINTS.forEach((n, i) => {
      const x = L + i * PLACE_W;
      box(x, 500, PLACE_W, 150);
      label(x + PLACE_W / 2, 552, POINT_LABEL[n]!, n === 6 || n === 9 ? 44 : 58);
      pays(x + PLACE_W / 2, 596, `place${n}` as CrapsBet);
    });
    // hardways: the pair that makes each one
    for (const [id, half, x, y] of HARD) {
      box(x, y, 240, 115);
      dice(x + 64, y + 57, [half, half], 42);
      label(x + 170, y + 44, `HARD ${half * 2}`, 26);
      pays(x + 170, y + 78, id);
    }
    // one-roll bets in the red-lined box, as at the centre of a real table
    g.fillStyle(0x7a0a1c, 0.35).fillRoundedRect(PROP_X, 670, PROP_W, 240, 14);
    g.lineStyle(5, 0xd4364e, 0.95).strokeRoundedRect(PROP_X, 670, PROP_W, 240, 14);
    for (const [id, name, y, faces] of PROPS) {
      if (y > 670) g.lineStyle(2, 0xf4b0bc, 0.55).lineBetween(PROP_X + 16, y, PROP_X + PROP_W - 16, y);
      label(PROP_X + 30, y + 30, name, 28, id === 'any7' ? '#ffd2da' : CREAM).setOrigin(0, 0.5);
      text(this, PROP_X + 30, y + 60, PAYS_TEXT[id], 20, '700', PAYS).setOrigin(0, 0.5).setDepth(2);
      if (faces.length) dice(PROP_X + 300, y + 40, faces, 34);
    }
    // the field, with the 2 and 12 circled because they pay more
    box(L, 930, R - L, 140);
    label(L + 40, 966, 'FIELD', 34, '#ffe9a8').setOrigin(0, 0.5);
    text(this, L + 160, 966, PAYS_TEXT.field, 22, '700', PAYS).setOrigin(0, 0.5).setDepth(2);
    const step = (R - L - 240) / (FIELD_NUMBERS.length - 1);
    FIELD_NUMBERS.forEach((n, i) => {
      const x = L + 70 + i * step;
      if (n === 2 || n === 12) g.lineStyle(3, GOLD_LINE, 0.9).strokeCircle(x, 1028, 30);
      label(x, 1028, String(n), 40);
    });
    // the line bets along the rail
    box(L, 1090, R - L, 82);
    label(VW / 2 - 60, 1131, "DON'T PASS BAR", 36);
    dice(VW / 2 + 190, 1131, [6, 6], 36);
    box(L, 1192, R - L, 150, 0.2);
    label(VW / 2, 1252, 'PASS LINE', 72, '#fff6e0');
    pays(VW / 2, 1310, 'pass');
    box(290, 1362, 500, 100, 0.18);
    label(500, 1400, 'PASS ODDS', 34);
    pays(500, 1436, 'passOdds');

    for (const a of AREAS) {
      const z = this.add.zone(a.x + a.w / 2, a.y + a.h / 2, a.w, a.h).setInteractive({ useHandCursor: true }).setDepth(3);
      z.on('pointerup', () => this.place(a.id));
    }
  }

  private drawControls(): void {
    this.controls.forEach((c) => c.destroy());
    const extra = extraHeight(this);
    const y = 1850 + extra * 0.97;
    const roll = makeButton(this, 690, y, 'Roll', () => this.roll(), { width: 660, height: 130, fontSize: 52, theme: THEME });
    this.rollLabel = roll.list[1] as Phaser.GameObjects.Text;
    this.controls = [
      ...chipPicker(this, 1690 + extra * 0.8, TABLE_CHIPS, this.chip, (v) => (this.chip = v)),
      makeButton(this, 180, y, 'Clear', () => this.clear(), { width: 280, height: 130, fontSize: 42, color: PURPLE_BUTTON, textColor: '#ffffff', theme: THEME }),
      roll,
    ];
  }

  private place(id: CrapsBet, amount = this.chip): void {
    if (this.rolling) return;
    audio.unlock();
    if (!canBet(id, this.point, this.bets)) {
      audio.invalid();
      this.callText.setText(id === 'passOdds' ? 'Odds go behind a Pass Line bet once a point is set' : 'Line bets go down on the come-out roll');
      return;
    }
    // odds are capped at 3x the line bet
    if (id === 'passOdds' && (this.bets.passOdds ?? 0) + amount > (this.bets.pass ?? 0) * 3) {
      audio.invalid();
      this.callText.setText('Odds are limited to 3x your Pass Line bet');
      return;
    }
    if ((this.bets[id] ?? 0) + amount > SPOT_MAX) return audio.invalid();
    if (!wallet.spend(amount)) return outOfCoins(this, this.refresh);
    player.wager(amount);
    this.bets[id] = (this.bets[id] ?? 0) + amount;
    audio.chip();
    this.refresh();
    this.drawBets();
  }

  /** Takes back the bets that may come down (not a Pass Line bet once the point is on). */
  private clear(): void {
    if (this.rolling) return;
    let back = 0;
    for (const [k, v] of Object.entries(this.bets) as [CrapsBet, number][]) {
      if ((k === 'pass' || k === 'dontPass') && this.point !== null) continue;
      back += v;
      delete this.bets[k];
    }
    if (back) {
      wallet.add(back);
      audio.chips(3);
      this.refresh();
    }
    this.drawBets();
  }

  private drawBets(): void {
    this.layer.removeAll(true);
    let total = 0;
    for (const a of AREAS) {
      const amt = this.bets[a.id] ?? 0;
      if (!amt) continue;
      total += amt;
      const off = this.point === null && (a.id.startsWith('place') || a.id.startsWith('hard'));
      const cx = a.x + a.chip[0];
      const cy = a.y + a.chip[1];
      stackChips(this, this.layer, cx, cy, amt, 64);
      const t = text(this, cx, cy + 36, fmt(amt) + (off ? ' \u00b7 OFF' : ''), 22, '900', off ? '#ffb0b0' : '#ffffff');
      const bg = this.add.graphics();
      bg.fillStyle(0x000000, 0.7);
      bg.fillRoundedRect(cx - t.width / 2 - 10, cy + 20, t.width + 20, 32, 16);
      this.layer.add([bg, t]);
    }
    // the stake on the table shows on the Roll button
    this.rollLabel.setText(total ? `Roll \u00b7 ${fmt(total)}` : 'Roll');
    this.rollLabel.setScale(Math.min(1, 600 / this.rollLabel.width));
  }

  /** The ON/OFF puck: on the point number when a point is set, OFF in the corner otherwise. */
  private drawPuck(): void {
    this.puck.removeAll(true);
    const on = this.point !== null;
    const a = on ? AREAS.find((x) => x.id === `place${this.point}`)! : null;
    // OFF, it waits at the back wall across from the dice
    const x = a ? a.x + a.w / 2 : 960;
    const y = a ? a.y - 6 : DICE_Y;
    const g = this.add.graphics();
    g.fillStyle(0x000000, 0.5);
    g.fillCircle(x + 3, y + 5, 34);
    g.fillStyle(on ? 0xffffff : 0x1a1a1a, 1);
    g.fillCircle(x, y, 34);
    g.lineStyle(4, on ? 0x1a1a1a : 0xffffff, 1);
    g.strokeCircle(x, y, 26);
    this.puck.add([g, text(this, x, y, on ? 'ON' : 'OFF', 22, '900', on ? '#1a1a1a' : '#ffffff')]);
    this.puck.setScale(1);
    this.tweens.add({ targets: this.puck, scale: { from: 1.15, to: 1 }, duration: 250 });
  }

  private roll(f1?: number, f2?: number): void {
    if (this.rolling) return;
    if (!Object.keys(this.bets).length) {
      audio.invalid();
      this.callText.setText('Place a bet, then roll');
      return;
    }
    audio.unlock();
    this.rolling = true;
    const d1 = f1 ?? 1 + Math.floor(secureRandom() * 6);
    const d2 = f2 ?? 1 + Math.floor(secureRandom() * 6);
    this.dice.forEach((d) => d.destroy());
    // the dice fly from the shooter's corner, tumble and bounce off the back wall
    const land = [
      { x: 110 + Phaser.Math.Between(-12, 12), y: DICE_Y + Phaser.Math.Between(-10, 10) },
      { x: 220 + Phaser.Math.Between(-12, 12), y: DICE_Y + 8 + Phaser.Math.Between(-10, 10) },
    ];
    this.dice = [d1, d2].map((v, k) => {
      const img = this.add.image(860 + k * 70, 1560, `die-${1 + Math.floor(Math.random() * 6)}`).setDisplaySize(96, 96).setDepth(30);
      let spin = 0;
      const t = this.time.addEvent({ delay: 70, loop: true, callback: () => img.setTexture(`die-${1 + ((++spin + k) % 6)}`) });
      this.tweens.add({
        targets: img,
        x: land[k]!.x,
        y: land[k]!.y,
        angle: Phaser.Math.Between(540, 900) * (k ? -1 : 1),
        duration: 900,
        ease: 'Cubic.easeOut',
        onComplete: () => {
          t.remove();
          img.setTexture(`die-${v}`).setAngle(Phaser.Math.Between(-20, 20));
          this.tweens.add({ targets: img, scale: { from: img.scale * 1.15, to: img.scale }, duration: 160 });
          audio.knock();
        },
      });
      return img;
    });
    audio.chips(2);
    haptics.fire('light');
    this.time.delayedCall(1100, () => this.settle(d1, d2));
  }

  private settle(d1: number, d2: number): void {
    const r = resolveRoll(this.point, this.bets, d1, d2);
    let back = 0;
    let profit = 0;
    let staked = 0;
    for (const [k, v] of Object.entries(r.paid) as [CrapsBet, number][]) {
      const stays = !r.resolved.includes(k);
      // bets that stay up (place, hardways) only pay their winnings
      back += stays ? v - this.bets[k]! : v;
      profit += v - this.bets[k]!;
    }
    for (const k of r.lost) staked += this.bets[k] ?? 0;
    for (const k of r.resolved) delete this.bets[k];
    this.point = r.point;
    const sum = d1 + d2;
    this.callText.setText(`${sum}  ·  ${r.call}`);
    if (back > 0) {
      wallet.add(back);
      this.refresh();
    }
    const net = profit - staked;
    if (profit > 0) {
      wallet.recordWin(profit);
      player.event('coins_won', profit);
      coinShower(this, VW / 2, 1100, profit);
      audio.complete();
    } else if (staked > 0) audio.invalid();
    if (r.call.startsWith('Winner')) {
      banner(this, r.call.toUpperCase(), profit > 0 ? `+${fmt(profit)}` : '', '#7dffb0');
      this.dealer.say('special', 'Winner, winner!');
    } else if (r.call === 'Seven out') {
      banner(this, 'SEVEN OUT', 'New shooter', '#ff8a9a');
      this.dealer.say('special', 'Seven out. Line away.');
    } else if (r.call.startsWith('Point')) {
      banner(this, `POINT IS ${sum}`, 'Roll it again before a 7', GOLD);
      this.dealer.say('bets', 'Point is on. Odds behind the line?');
    } else this.dealer.react(net, staked || 1);
    this.drawPuck();
    this.drawBets();
    this.time.delayedCall(700, () => {
      this.rolling = false;
      this.dice.forEach((d) => this.tweens.add({ targets: d, alpha: 0.6, duration: 600 }));
    });
  }
}

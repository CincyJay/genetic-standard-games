import Phaser from 'phaser';
import { CALLED_BETS, WHEEL_ORDER, colorOf, coveredBy, insideBets, neighbors, settle, spin, spotKey, wins, type Bet, type BetSpot } from '../logic/roulette.ts';
import { DISPLAY_FONT, SECONDARY, THEME, audio, fmt, haptics, player, wallet } from '../services.ts';
import { banner, chipPicker, coinBar, coinShower, makeButton, outOfCoins, text } from '../ui/common.ts';
import { VH, VW, backdrop, frame, screenDim } from '../ui/common.ts';
import { PURPLE_BUTTON, extraHeight, heroDealer } from '../ui/lounge.ts';
import { paintRouletteWheel } from '../ui/wheel.ts';
import { Dealer } from '../ui/dealer.ts';

const CHIPS = [10, 50, 100, 500, 1000, 5000];
// Table layout (portrait): 0 on top, 12 rows of 3 numbers, outside bets on the right.
const GX = 125; // grid left
const GY = 570; // grid top (first number row)
const CW = 190; // cell width
const CH = 74; // cell height
const SIDE_X = GX + CW * 3; // dozens column x
const SIDE_W = 120;
const OUT_X = SIDE_X + SIDE_W; // even-money column x
const OUT_W = 140;
/** The row of recent numbers, between the dealer and the layout. */
const RECENT_Y = 450;
const GOLD_LINE = 0xe9c86a;
const RED_HEX = 0xc8102e;
const BLACK_HEX = 0x1d1d22;

interface Spot {
  spot: BetSpot;
  x: number;
  y: number;
  w: number;
  h: number;
}

export class RouletteScene extends Phaser.Scene {
  private dealer!: Dealer;
  private chip = 100;
  private bets = new Map<string, Bet>();
  private history: string[] = [];
  private spots: Spot[] = [];
  private chipSprites = new Map<string, Phaser.GameObjects.Container>();
  private refresh!: () => void;
  private totalText!: Phaser.GameObjects.Text;
  private spinLabel!: Phaser.GameObjects.Text;
  private recent: number[] = [];
  private recentRow!: Phaser.GameObjects.Container;
  private marker: Phaser.GameObjects.Graphics | null = null;
  private spinning = false;
  private lastBets: Bet[] = [];

  constructor() {
    super('roulette');
  }

  create(): void {
    const w = VW;
    const h = VH;
    frame(this);
    backdrop(this, 'table-roulette');
    this.dealer = heroDealer(this, 'roulette', RECENT_Y - 40, 372, 290);
    this.bets = new Map();
    this.history = [];
    this.spots = [];
    this.chipSprites = new Map();
    this.spinning = false;
    this.marker = null;
    this.refresh = coinBar(this, 'Roulette', () => {
      if (!this.spinning) this.scene.start('room', { room: 'tables' });
    }, 'roulette');
    this.recentRow = this.add.container(0, RECENT_Y);
    this.drawRecent();
    this.drawTable();
    this.totalText = text(this, w / 2, 1590, '', 30, '800', '#e9e2c8').setStroke('#04281f', 6);
    const extra = extraHeight(this);
    chipPicker(this, 1690 + extra * 0.8, CHIPS, this.chip, (v) => (this.chip = v));
    const y = 1850 + extra * 0.97;
    const side = { width: 220, height: 130, fontSize: 40, color: PURPLE_BUTTON, textColor: '#ffffff', theme: THEME };
    makeButton(this, 140, y, 'Clear', () => this.clear(), side);
    makeButton(this, 375, y, 'Undo', () => this.undo(), side);
    makeButton(this, 610, y, 'Track', () => this.toggleRacetrack(), { ...side, color: 0x0f8a7a });
    const spinButton = makeButton(this, 895, y, 'Spin', () => this.spinWheel(), { width: 320, height: 130, fontSize: 52, theme: THEME });
    this.spinLabel = spinButton.list[1] as Phaser.GameObjects.Text;
    this.updateTotal();
  }

  // ---------------------------------------------------------------- table
  /**
   * One bet on the felt: a gold-lined place, with the red and black ones marked
   * by a coloured oval (numbers) or diamond (Red / Black) as on a real layout.
   */
  private addSpot(spot: BetSpot, x: number, y: number, w: number, h: number, mark: number | null, label: string, size = 34, rotate = false): void {
    const g = this.add.graphics();
    g.fillStyle(0x000000, 0.14).fillRect(x, y, w, h);
    g.lineStyle(3, GOLD_LINE, 0.75).strokeRect(x, y, w, h);
    const cx = x + w / 2;
    const cy = y + h / 2;
    if (mark !== null) {
      if (spot.type === 'straight') {
        g.fillStyle(mark, 1).fillEllipse(cx, cy, Math.min(120, w - 36), h - 16);
        g.lineStyle(2, GOLD_LINE, 0.6).strokeEllipse(cx, cy, Math.min(120, w - 36), h - 16);
      } else {
        const diamond = [new Phaser.Math.Vector2(cx, y + 14), new Phaser.Math.Vector2(x + w - 24, cy), new Phaser.Math.Vector2(cx, y + h - 14), new Phaser.Math.Vector2(x + 24, cy)];
        g.fillStyle(mark, 1).fillPoints(diamond, true);
        g.lineStyle(3, GOLD_LINE, 0.8).strokePoints(diamond, true);
      }
    }
    const t = text(this, cx, cy, label, size, '900', '#fff4dc', DISPLAY_FONT);
    if (rotate) t.setAngle(90);
    // the diamonds say which colour they are
    if (mark !== null && spot.type !== 'straight') t.setVisible(false);
    const zone = this.add.zone(cx, cy, w, h).setInteractive({ useHandCursor: true });
    zone.on('pointerup', () => this.place(spot));
    this.spots.push({ spot, x, y, w, h });
  }

  private drawTable(): void {
    // a rounded gold frame around the numbers
    this.add.graphics().lineStyle(6, GOLD_LINE, 0.9).strokeRoundedRect(GX - 8, GY - CH - 8, CW * 3 + 16, CH * 14 + 16, 22);
    this.addSpot({ type: 'straight', n: 0 }, GX, GY - CH, CW * 3, CH, 0x0f9a55, '0', 40);
    for (let n = 1; n <= 36; n++) {
      const row = Math.ceil(n / 3) - 1;
      const col = (n - 1) % 3;
      this.addSpot({ type: 'straight', n }, GX + col * CW, GY + row * CH, CW, CH, colorOf(n) === 'red' ? RED_HEX : BLACK_HEX, String(n), 36);
    }
    // column bets ("2 to 1") under the grid
    ([1, 2, 3] as const).forEach((c) => this.addSpot({ type: 'column', n: c }, GX + (c - 1) * CW, GY + 12 * CH, CW, CH, null, '2 to 1', 28));
    // dozens beside the grid
    (['1st 12', '2nd 12', '3rd 12'] as const).forEach((label, i) =>
      this.addSpot({ type: 'dozen', n: (i + 1) as 1 | 2 | 3 }, SIDE_X, GY + i * 4 * CH, SIDE_W, CH * 4, null, label, 32, true),
    );
    // even-money bets
    const outside: [BetSpot, string, number | null][] = [
      [{ type: 'low' }, '1–18', null],
      [{ type: 'even' }, 'EVEN', null],
      [{ type: 'red' }, 'RED', RED_HEX],
      [{ type: 'black' }, 'BLACK', BLACK_HEX],
      [{ type: 'odd' }, 'ODD', null],
      [{ type: 'high' }, '19–36', null],
    ];
    outside.forEach(([spot, label, mark], i) => this.addSpot(spot, OUT_X, GY + i * 2 * CH, OUT_W, CH * 2, mark, label, 30, true));
    this.addInsideZones();
  }

  /** Grid position (top-left) of a number cell. */
  private cell(n: number): { x: number; y: number } {
    const row = Math.ceil(n / 3) - 1;
    const col = (n - 1) % 3;
    return { x: GX + col * CW, y: GY + row * CH };
  }

  /**
   * Invisible tap targets on the lines between numbers: tap a line for a split,
   * a crossing for a corner, the left edge of a row for a street, and the left
   * edge between rows for a six line. Added last so they sit above the cells.
   */
  private addInsideZones(): void {
    const LW = 44; // thickness of a line target
    for (const bet of insideBets()) {
      if (bet.type !== 'inside') continue;
      const nz = bet.numbers.filter((n) => n > 0);
      const cells = nz.map((n) => this.cell(n));
      const minX = Math.min(...cells.map((c) => c.x));
      const minY = Math.min(...cells.map((c) => c.y));
      const maxY = Math.max(...cells.map((c) => c.y)) + CH;
      let cx: number;
      let cy: number;
      let w = LW;
      let h = LW;
      const hasZero = bet.numbers.includes(0);
      if (hasZero) {
        cy = GY;
        if (bet.numbers.length === 2) [cx, w] = [minX + CW / 2, CW - LW];
        else if (bet.numbers.length === 3) cx = bet.numbers.includes(1) ? GX + CW : GX + 2 * CW;
        else cx = GX;
      } else if (bet.name === 'Street') [cx, cy, h] = [GX, minY + CH / 2, CH - LW];
      else if (bet.name === 'Six line') [cx, cy] = [GX, minY + CH];
      else if (bet.name === 'Corner') [cx, cy] = [minX + CW, minY + CH];
      else if (maxY - minY === CH) [cx, cy, h] = [minX + CW, minY + CH / 2, CH - LW]; // side-by-side split
      else [cx, cy, w] = [minX + CW / 2, minY + CH, CW - LW]; // stacked split
      const zone = this.add.zone(cx, cy, w, h).setInteractive({ useHandCursor: true });
      zone.on('pointerup', () => this.place(bet));
      this.spots.push({ spot: bet, x: cx - w / 2, y: cy - h / 2, w, h });
    }
  }

  private spotOf(s: BetSpot): Spot {
    return this.spots.find((p) => spotKey(p.spot) === spotKey(s))!;
  }

  // ---------------------------------------------------------------- racetrack
  private track: Phaser.GameObjects.Container | null = null;

  /** Place `chips` chips of the current size on a spot (used by racetrack bets). */
  private placeMany(spot: BetSpot, chips: number): boolean {
    audio.chips(2, 0.7);
    for (let i = 0; i < chips; i++) {
      if (!wallet.canAfford(this.totalBet() + this.chip)) {
        outOfCoins(this, this.refresh);
        return false;
      }
      this.place(spot, true);
    }
    return true;
  }

  private toggleRacetrack(): void {
    audio.tap();
    if (this.track) {
      this.track.destroy();
      this.track = null;
      return;
    }
    if (this.spinning) return;
    const c = this.add.container(0, 0).setDepth(70);
    this.track = c;
    const bg = this.add.graphics();
    bg.fillStyle(0x06301e, 0.97);
    bg.fillRoundedRect(40, 280, VW - 80, 1210, 40);
    bg.lineStyle(3, 0xe9c86a, 0.7);
    bg.strokeRoundedRect(40, 280, VW - 80, 1210, 40);
    c.add(bg);
    c.add(text(this, VW / 2, 336, 'RACETRACK', 40, '900', '#e9c86a').setLetterSpacing(8));
    c.add(text(this, VW / 2, 386, `Tap a number to bet it and 2 neighbors each side (5 × ${fmt(this.chip)})`, 26, '600', 'rgba(255,244,220,0.7)'));
    // stadium-shaped track: numbers in wheel order
    const cx = VW / 2;
    // the track fits between the heading and the hint
    const cy = 925;
    const halfStraight = 135;
    const R = 330;
    const perim = 4 * halfStraight + 2 * Math.PI * R;
    const pointAt = (d: number): { x: number; y: number } => {
      // start at the bottom of the right straight, go up, over the top, down the left, round the bottom
      const s1 = 2 * halfStraight;
      const arc = Math.PI * R;
      if (d < s1) return { x: cx + R, y: cy + halfStraight - d };
      d -= s1;
      if (d < arc) {
        const a = d / R;
        return { x: cx + R * Math.cos(a), y: cy - halfStraight - R * Math.sin(a) };
      }
      d -= arc;
      if (d < s1) return { x: cx - R, y: cy - halfStraight + d };
      d -= s1;
      const a = Math.PI + d / R;
      return { x: cx + R * Math.cos(a), y: cy + halfStraight - R * Math.sin(a) };
    };
    const cells = new Map<number, Phaser.GameObjects.Arc>();
    WHEEL_ORDER.forEach((n, i) => {
      const p = pointAt(((i + 0.5) / WHEEL_ORDER.length) * perim);
      const col = colorOf(n);
      const circle = this.add.circle(p.x, p.y, 33, col === 'red' ? 0xc8102e : col === 'black' ? 0x1d1d22 : 0x0f8a4a).setStrokeStyle(3, 0xe9c86a);
      circle.setInteractive({ useHandCursor: true });
      circle.on('pointerup', () => {
        const ns = neighbors(n);
        for (const m of ns) if (!this.placeMany({ type: 'straight', n: m }, 1)) break;
        this.flash(cells, ns);
      });
      cells.set(n, circle);
      c.add([circle, text(this, p.x, p.y, String(n), 30, '900', '#ffffff')]);
    });
    // called bets inside the track
    CALLED_BETS.forEach((b, i) => {
      const chips = b.parts.reduce((sum, p) => sum + p.chips, 0);
      const y = 670 + i * 160;
      const btn = makeButton(this, cx, y, `${b.name}  ·  ${chips} chips`, () => {
        for (const part of b.parts) if (!this.placeMany(part.spot, part.chips)) break;
        this.flash(cells, coveredBy(b));
      }, { width: 460, height: 120, fontSize: 30, color: 0x0f6a42, shadow: 0x06301e, textColor: '#ffffff', theme: THEME });
      c.add(btn);
    });
    c.add(text(this, VW / 2, 1440, 'Chips land on the table. Tap Track again to see them.', 26, '600', 'rgba(255,244,220,0.7)'));
  }

  private flash(cells: Map<number, Phaser.GameObjects.Arc>, numbers: number[]): void {
    for (const n of numbers) {
      const c = cells.get(n);
      if (!c) continue;
      this.tweens.add({ targets: c, scale: 1.25, duration: 140, yoyo: true });
    }
    this.updateTotal();
  }

  private place(spot: BetSpot, quiet = false): void {
    if (this.spinning) return;
    if (!wallet.canAfford(this.totalBet() + this.chip)) return outOfCoins(this, this.refresh);
    audio.unlock();
    if (!quiet) {
      audio.chip();
      haptics.fire('light');
    }
    const key = spotKey(spot);
    const bet = this.bets.get(key) ?? { spot, amount: 0 };
    bet.amount += this.chip;
    this.bets.set(key, bet);
    this.history.push(key);
    this.drawChip(key);
    this.updateTotal();
  }

  private drawChip(key: string): void {
    this.chipSprites.get(key)?.destroy();
    this.chipSprites.delete(key);
    const bet = this.bets.get(key);
    if (!bet) return;
    const p = this.spotOf(bet.spot);
    const value = [...CHIPS].reverse().find((v) => v <= bet.amount) ?? 10;
    const inside = bet.spot.type === 'inside';
    const img = this.add.image(0, 0, `chip-${value}`).setDisplaySize(inside ? 62 : 76, inside ? 62 : 76);
    const label = text(this, 0, 0, fmt(bet.amount), 22, '900', '#ffffff').setStroke('#000000', 5);
    const c = this.add.container(p.x + p.w / 2, p.y + p.h / 2, [img, label]).setDepth(15);
    c.setScale(0.6);
    this.tweens.add({ targets: c, scale: 1, duration: 160, ease: 'Back.easeOut' });
    this.chipSprites.set(key, c);
  }

  private totalBet(): number {
    let t = 0;
    for (const b of this.bets.values()) t += b.amount;
    return t;
  }

  private updateTotal(): void {
    const t = this.totalBet();
    this.totalText.setText(t > 0 ? '' : 'Tap a number, or a line between numbers to split');
    this.spinLabel.setText(t > 0 ? `Spin · ${fmt(t)}` : 'Spin');
    // a long stake still fits inside the button
    this.spinLabel.setScale(Math.min(1, 270 / this.spinLabel.width));
  }

  private clear(): void {
    if (this.spinning) return;
    audio.tap();
    this.bets.clear();
    this.history = [];
    for (const c of this.chipSprites.values()) c.destroy();
    this.chipSprites.clear();
    this.updateTotal();
  }

  private undo(): void {
    if (this.spinning) return;
    const key = this.history.pop();
    if (!key) {
      // nothing placed yet: repeat the last round's bets
      if (this.lastBets.length && wallet.canAfford(this.lastBets.reduce((s, b) => s + b.amount, 0))) {
        for (const b of this.lastBets) {
          this.bets.set(spotKey(b.spot), { ...b });
          this.history.push(spotKey(b.spot));
          this.drawChip(spotKey(b.spot));
        }
        this.updateTotal();
      }
      return;
    }
    audio.tap();
    const bet = this.bets.get(key)!;
    bet.amount -= this.chip;
    if (bet.amount <= 0) this.bets.delete(key);
    this.drawChip(key);
    this.updateTotal();
  }

  // ----------------------------------------------------------------- spin
  private spinWheel(): void {
    if (this.spinning) return;
    const total = this.totalBet();
    if (total === 0) {
      this.undo(); // rebet if available
      return;
    }
    if (!wallet.spend(total)) return outOfCoins(this, this.refresh);
    this.track?.destroy();
    this.track = null;
    player.wager(total);
    player.event('roulette_spin');
    this.refresh();
    audio.unlock();
    this.spinning = true;
    this.marker?.destroy();
    this.marker = null;
    const result = spin();
    const w = VW;
    const h = VH;

    // wheel overlay
    const dim = screenDim(this, 0, 60);
    this.tweens.add({ targets: dim, fillAlpha: 0.6, duration: 250 });
    const R = 400;
    // 3D-rendered wheel: a fixed wooden bowl and a spinning rotor (same proportions as the painted one)
    const bowl = this.add.image(0, 0, 'roulette-bowl').setDisplaySize(R * 2.7, R * 2.7);
    const wheel = this.add.container(0, 0, [this.add.image(0, 0, 'roulette-rotor').setDisplaySize(R * 2.3, R * 2.3)]);
    const ball = this.add.image(0, -R * 1.04, 'ball').setDisplaySize(40, 40);
    const ballHolder = this.add.container(0, 0, [ball]);
    const holder = this.add.container(w / 2, 900, [bowl, wheel, ballHolder]).setDepth(61).setScale(0.2).setAlpha(0);
    void paintRouletteWheel;
    this.tweens.add({ targets: holder, scale: 1, alpha: 1, duration: 350, ease: 'Back.easeOut' });

    // land the ball on the winning pocket: wheel spins clockwise, ball counter-clockwise
    const idx = WHEEL_ORDER.indexOf(result);
    const step = 360 / WHEEL_ORDER.length;
    const wheelEnd = 360 * 3 + Phaser.Math.Between(0, 359);
    const pocketAngle = wheelEnd + idx * step; // where that pocket ends up (deg, 0 = top)
    const ballEnd = -360 * 5 + (pocketAngle % 360) - 360;
    const dur = 4200;
    this.tweens.add({ targets: wheel, angle: wheelEnd, duration: dur, ease: 'Cubic.easeOut' });
    this.tweens.add({ targets: ballHolder, angle: ballEnd, duration: dur, ease: 'Cubic.easeOut' });
    // ball drops from the rim into the pockets
    this.tweens.add({ targets: ball, y: -R * 0.68, duration: 800, delay: dur - 1300, ease: 'Bounce.easeOut' });
    audio.ballRoll(dur / 1000);

    this.time.delayedCall(dur + 200, () => {
      const col = colorOf(result);
      const t = text(this, w / 2, 1420, `${result} ${col.toUpperCase()}`, 80, '900', col === 'red' ? '#ff5d6e' : col === 'green' ? '#5dff9a' : '#ffffff', DISPLAY_FONT)
        .setStroke('#000000', 12)
        .setDepth(62);
      this.time.delayedCall(1300, () => {
        this.tweens.add({ targets: [holder, t], alpha: 0, scale: 0.4, duration: 300, onComplete: () => (holder.destroy(), t.destroy()) });
        this.tweens.add({ targets: dim, fillAlpha: 0, duration: 300, onComplete: () => dim.destroy() });
        this.resolve(result);
      });
    });
  }

  private resolve(n: number): void {
    const bets = [...this.bets.values()];
    const returned = settle(bets, n);
    const staked = this.totalBet();
    if (bets.some((b) => (b.spot.type === 'inside' || b.spot.type === 'straight') && wins(b.spot, n))) player.event('roulette_inside_win');
    if (returned > staked) player.event('coins_won', returned - staked);
    if (bets.some((b) => b.spot.type === 'straight' && wins(b.spot, n))) this.dealer.say('special');
    else this.dealer.react(returned - staked, staked);
    this.recent.unshift(n);
    this.recent = this.recent.slice(0, 10);
    this.drawRecent();
    // mark the winning number on the table
    const p = this.spotOf({ type: 'straight', n });
    this.marker = this.add.graphics().setDepth(16);
    this.marker.lineStyle(8, 0xffffff, 1);
    this.marker.strokeRect(p.x + 3, p.y + 3, p.w - 6, p.h - 6);
    this.tweens.add({ targets: this.marker, alpha: 0.3, duration: 400, yoyo: true, repeat: 3 });
    // losing chips slide off, winners stay
    for (const [key, b] of this.bets) {
      const c = this.chipSprites.get(key)!;
      if (!wins(b.spot, n)) this.tweens.add({ targets: c, x: 540, y: 120, alpha: 0, duration: 400, delay: 200, onComplete: () => c.destroy() });
    }
    if (returned > 0) {
      wallet.add(returned);
      this.refresh();
      const net = returned - staked;
      if (net > 0) {
        wallet.recordWin(net);
        banner(this, 'You win', `+${fmt(net)}`);
        audio.win();
        coinShower(this, p.x + p.w / 2, p.y, net);
        haptics.fire('success');
      } else {
        audio.complete();
      }
    } else audio.invalid();
    this.lastBets = bets.map((b) => ({ ...b }));
    this.time.delayedCall(1600, () => {
      this.bets.clear();
      this.history = [];
      for (const c of this.chipSprites.values()) c.destroy();
      this.chipSprites.clear();
      this.updateTotal();
      this.totalText.setText('Place your bets  ·  Undo repeats last bet');
      this.spinning = false;
    });
  }

  private drawRecent(): void {
    this.recentRow.removeAll(true);
    const w = VW;
    if (this.recent.length === 0) {
      this.recentRow.add(text(this, w / 2, 0, 'European wheel  ·  single zero', 30, '600', 'rgba(255,244,220,0.6)'));
      return;
    }
    this.recent.forEach((n, i) => {
      const x = 90 + i * 98;
      const g = this.add.graphics();
      const col = colorOf(n);
      g.fillStyle(col === 'red' ? RED_HEX : col === 'black' ? BLACK_HEX : 0x0f8a4a, 1);
      g.fillCircle(x, 0, i === 0 ? 40 : 34);
      g.lineStyle(3, 0xe9c86a, i === 0 ? 1 : 0.5);
      g.strokeCircle(x, 0, i === 0 ? 40 : 34);
      this.recentRow.add([g, text(this, x, 0, String(n), i === 0 ? 34 : 28, '900', '#ffffff')]);
    });
  }
}


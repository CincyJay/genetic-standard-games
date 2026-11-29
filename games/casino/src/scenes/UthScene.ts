import Phaser from 'phaser';
import { newDeck, shuffle, type Card } from '../logic/cards.ts';
import { bestHand } from '../logic/poker.ts';
import { settleUth } from '../logic/uth.ts';
import { DISPLAY_FONT, GOLD, THEME, audio, fmt, wallet } from '../services.ts';
import { VW, backdrop, coinBar, dashedRect, dealCard, flipCard, frame, makeButton, outOfCoins, padHit, text } from '../ui/common.ts';
import { Dealer } from '../ui/dealer.ts';
import { BetBoard, payout, type Spot } from '../ui/tablekit.ts';

const DEALER_Y = 620;
const BOARD_Y = 920;
const PLAYER_Y = 1355;
/** The bet circles: large while betting, smaller and lower once your cards are down. */
const BET = { y: 1375, r: [92, 108, 108, 92] };
const PLAYING = { y: 1555, r: [62, 68, 68, 62] };
/** A long reply goes between the community cards and your hand. */
const REPLY_TOP = 1070;
const FROM = { x: 800, y: 430 };

const SPOTS: Spot[] = [
  { id: 'trips', x: 150, y: BET.y, r: BET.r[0]!, label: 'TRIPS', pays: 'up to 50 to 1' },
  { id: 'ante', x: 400, y: BET.y, r: BET.r[1]!, label: 'ANTE', pays: '1 to 1' },
  { id: 'blind', x: 680, y: BET.y, r: BET.r[2]!, label: 'BLIND', pays: 'straight+ pays' },
  { id: 'play', x: 930, y: BET.y, r: BET.r[3]!, label: 'PLAY', pays: '1 to 1' },
];

type Street = 'pre' | 'flop' | 'river';
type Control = Phaser.GameObjects.GameObject;

/** Ultimate Texas Hold'em: Ante + Blind (+ Trips), then one Play bet: 4x/3x preflop, 2x on the flop, 1x at the river. */
export class UthScene extends Phaser.Scene {
  private board!: BetBoard;
  private refresh!: () => void;
  private sprites: { dealer: Phaser.GameObjects.Image[]; board: Phaser.GameObjects.Image[]; mine: Phaser.GameObjects.Image[] } = { dealer: [], board: [], mine: [] };
  private controls: Control[] = [];
  private outlines!: Phaser.GameObjects.Graphics;
  private equals!: Phaser.GameObjects.Text;
  private info!: Phaser.GameObjects.Text;
  private badge!: Phaser.GameObjects.Container;
  private dealerText!: Phaser.GameObjects.Text;
  private dealLabel: Phaser.GameObjects.Text | null = null;
  private hand: { hole: Card[]; dealer: Card[]; board: Card[] } | null = null;
  private shown = 0;
  private busy = false;

  constructor() {
    super('uth');
  }

  create(): void {
    const view = frame(this);
    // the table: lounge, curved felt with the printed rules, and a padded rail
    backdrop(this, 'table-uth');
    this.refresh = coinBar(this, "Ultimate Hold'em", () => {
      if (!this.busy && !this.hand) this.scene.start('room', { room: 'tables' });
    }, 'uth');
    // the dealer sits large behind the table; short screens get a smaller portrait under the top bar
    const size = Phaser.Math.Clamp(396 - (view.top + 200), 196, 360);
    const dealer = new Dealer(this, 'uth', VW / 2, 404 - size / 2, false, false, size);
    dealer.underTop = REPLY_TOP;
    this.time.delayedCall(600, () => dealer.greet());
    this.sprites = { dealer: [], board: [], mine: [] };
    this.controls = [];
    this.dealLabel = null;
    this.hand = null;
    this.busy = false;
    this.outlines = this.add.graphics().setDepth(2);
    this.equals = text(this, VW / 2, BET.y, '=', 48, '900', '#d9bd72').setDepth(4);
    this.dealerText = text(this, VW / 2, DEALER_Y + 142, '', 32, '800', '#ffffff').setDepth(8).setStroke('#061236', 6);
    this.badge = this.add.container(915, PLAYER_Y).setDepth(15);
    this.info = text(this, VW / 2, 1545, '', 28, '800', '#dfe6ff').setDepth(8).setStroke('#061236', 6);
    this.board = new BetBoard(this, SPOTS, () => this.betsChanged(), true);
    // Ante and Blind always match; Play only takes chips when you bet
    const orig = this.board.add.bind(this.board);
    this.board.add = (id: string, amount?: number) => {
      if (id === 'play') return audio.invalid();
      if (id === 'ante' || id === 'blind') {
        const a = amount ?? this.board.chip;
        if ((this.board.bets.ante ?? 0) + a > 10_000 || this.board.total + a * 2 > wallet.coins) return audio.invalid();
        orig('ante', a);
        orig('blind', a);
        return;
      }
      orig(id, amount);
    };
    this.betting();
    (globalThis as Record<string, unknown>).__uth = {
      busy: () => this.busy,
      street: () => this.street(),
      bet: (id: string, amount: number) => this.board.add(id, amount),
      deal: () => this.deal(),
      act: (mult: number) => (mult ? this.play(mult) : this.check()),
      stack: (hole: Card[], dealer: Card[], board: Card[]) => (this.stacked = { hole, dealer, board }),
    };
  }

  /** Cards to deal next instead of a shuffled deck (set by the test hook). */
  private stacked: { hole: Card[]; dealer: Card[]; board: Card[] } | null = null;

  private street(): Street | null {
    if (!this.hand) return null;
    return this.shown === 0 ? 'pre' : this.shown === 3 ? 'flop' : 'river';
  }

  // ------------------------------------------------------------- the table
  /** Takes the last hand's cards off the felt and brings the bet circles back up. */
  private clearTable(): void {
    [...this.sprites.dealer, ...this.sprites.board, ...this.sprites.mine].forEach((s) => s.destroy());
    this.sprites = { dealer: [], board: [], mine: [] };
    this.badge.removeAll(true);
    this.dealerText.setText('');
    // dashed places show where the cards will land
    this.outlines.clear().lineStyle(3, 0xe9c86a, 0.35);
    for (const dir of [-1, 1]) dashedRect(this.outlines, VW / 2 + dir * 85, DEALER_Y, 150, 210, 16);
    for (let k = 0; k < 5; k++) dashedRect(this.outlines, VW / 2 + (k - 2) * 200, BOARD_Y, 180, 252, 16);
    this.moveSpots(BET);
    this.updateInfo();
  }

  private moveSpots(to: { y: number; r: number[] }): void {
    this.board.place(to.y, to.r);
    this.equals.setY(to.y);
  }

  private betsChanged(): void {
    // the first chip of a new round clears away the last one
    if (!this.hand && this.sprites.mine.length) this.clearTable();
    this.updateInfo();
  }

  private updateInfo(): void {
    const total = this.board.total;
    this.dealLabel?.setText(total ? `Deal · ${fmt(total)}` : 'Deal');
    // while the last hand is still on the felt the circles sit where this line goes
    const reviewing = this.sprites.mine.length > 0;
    this.info.setText(this.hand || reviewing ? '' : this.board.bets.ante ? 'The Blind matches your Ante · Trips is optional' : 'Bet the Ante (the Blind matches it), Trips optional');
  }

  /** Your best hand so far, in a badge beside your cards. */
  private setBadge(name: string): void {
    this.badge.removeAll(true);
    if (!name) return;
    const t = text(this, 0, 0, name, 32, '900', '#ffe14a').setWordWrapWidth(230);
    const h = Math.max(64, t.height + 28);
    const g = this.add.graphics();
    g.fillStyle(0x000000, 0.7).fillRoundedRect(-136, -h / 2, 272, h, 28);
    g.lineStyle(3, 0xe9c86a, 1).strokeRoundedRect(-136, -h / 2, 272, h, 28);
    this.badge.add([g, t]);
  }

  // -------------------------------------------------------------- controls
  private clearControls(): void {
    this.controls.forEach((c) => c.destroy());
    this.controls = [];
    this.dealLabel = null;
  }

  /** How much of a tall phone's extra height there is to spread the controls into. */
  private extra(): number {
    return Math.max(0, Math.min(180, frame(this).bottom - 1920));
  }

  private button(x: number, y: number, w: number, h: number, size: number, label: string, fn: () => void, color?: number): Phaser.GameObjects.Container {
    const c = makeButton(this, x, y, label, fn, { width: w, height: h, fontSize: size, color, textColor: color === undefined ? undefined : '#ffffff', theme: THEME });
    this.controls.push(c);
    return c;
  }

  private betting(): void {
    this.busy = false;
    this.hand = null;
    this.shown = 0;
    this.board.locked = false;
    this.clearControls();
    const extra = this.extra();
    // the first visit starts on a clean felt; later rounds keep the last hand up until a chip goes down
    if (!this.sprites.mine.length) this.clearTable();
    this.board.showPicker(1690 + extra * 0.8);
    const y = 1850 + extra * 0.97;
    const rowH = 130;
    const hasLast = Object.keys(this.board.last).length > 0;
    padHit(this.button(160, y, 240, rowH, 40, 'Clear', () => this.board.clear(), 0x6b2fb3), 250, rowH);
    if (hasLast) padHit(this.button(425, y, 240, rowH, 40, 'Rebet', () => this.rebet(), 0x6b2fb3), 250, rowH);
    // without a last bet to repeat, Deal takes Rebet's room
    const deal = this.button(hasLast ? 815 : 680, y, hasLast ? 480 : 750, rowH, 52, 'Deal', () => this.deal());
    this.dealLabel = deal.list[1] as Phaser.GameObjects.Text;
    this.updateInfo();
  }

  private rebet(): void {
    const last = { ...this.board.last };
    delete last.play;
    this.board.last = last;
    this.board.rebet();
  }

  private deal(): void {
    if (this.busy) return;
    const ante = this.board.bets.ante ?? 0;
    if (!ante) {
      audio.invalid();
      if (this.sprites.mine.length) this.clearTable();
      this.info.setText('Place an Ante bet first');
      return;
    }
    if (wallet.coins < this.board.total + ante) {
      this.info.setText(`Keep at least ${fmt(ante)} back for your Play bet`);
      return outOfCoins(this, this.refresh);
    }
    if (!this.board.pay(this.refresh)) return;
    this.busy = true;
    audio.unlock();
    this.clearControls();
    this.board.hidePicker();
    if (this.sprites.mine.length) this.clearTable();
    this.outlines.clear();
    this.info.setText('');
    this.moveSpots(PLAYING);
    const deck = shuffle(newDeck(1));
    const take = () => deck.pop()!;
    const { hole, dealer, board } = this.stacked ?? { hole: [take(), take()], dealer: [take(), take()], board: [take(), take(), take(), take(), take()] };
    this.stacked = null;
    this.hand = { hole, dealer, board };
    this.shown = 0;
    hole.forEach((c, k) => this.sprites.mine.push(dealCard(this, FROM, VW / 2 + (k - 0.5) * 180, PLAYER_Y, c, k * 300, 1)));
    for (let k = 0; k < 2; k++) this.sprites.dealer.push(dealCard(this, FROM, VW / 2 + (k - 0.5) * 170, DEALER_Y, null, 150 + k * 300, 150 / 170));
    for (let k = 0; k < 5; k++) this.sprites.board.push(dealCard(this, FROM, VW / 2 + (k - 2) * 200, BOARD_Y, null, 700 + k * 90, 180 / 170));
    this.time.delayedCall(1400, () => this.decision());
  }

  /** Buttons for the current street. */
  private decision(): void {
    this.busy = false;
    this.clearControls();
    const st = this.street();
    const ante = this.board.bets.ante!;
    const h = this.hand!;
    const cards = [...h.hole, ...h.board.slice(0, this.shown)];
    this.setBadge(cards.length >= 5 ? bestHand(cards).name : h.hole[0]!.rank === h.hole[1]!.rank ? 'Pocket pair' : '');
    const extra = this.extra();
    const y = st === 'pre' ? 1720 + extra * 0.9 : 1765 + extra * 0.95;
    const prompt = st === 'pre' ? 'Raise now, or check and see the flop' : st === 'flop' ? 'Bet 2x now, or check to the river' : 'Last chance: bet 1x or fold';
    // short screens have no room between the bet circles and the buttons for the prompt
    if (extra >= 100) this.controls.push(text(this, VW / 2, y - 105, prompt, 32, '800', '#e4dcf0').setDepth(8));
    const bet = (mult: number) => `Bet ${mult}x · ${fmt(ante * mult)}`;
    if (st === 'pre') {
      const y2 = 1855 + extra * 1.05;
      this.button(VW / 2, y, 960, 130, 56, bet(4), () => this.play(4));
      this.button(290, y2, 460, 118, 48, 'Check', () => this.check(), 0xd4364e);
      this.button(790, y2, 460, 118, 44, bet(3), () => this.play(3), 0x2fc27a);
    } else {
      const [label, fn] = st === 'flop' ? ['Check', () => this.check()] : ['Fold', () => this.finish(0)];
      this.button(290, y, 460, 160, 56, label as string, fn as () => void, 0xd4364e);
      const mult = st === 'flop' ? 2 : 1;
      this.button(790, y, 460, 160, 48, bet(mult), () => this.play(mult), 0x2fc27a);
    }
  }

  private reveal(upTo: number, delay = 0): number {
    const h = this.hand!;
    let d = delay;
    for (let k = this.shown; k < upTo; k++) {
      flipCard(this, this.sprites.board[k]!, h.board[k]!, d);
      d += 180;
    }
    this.shown = upTo;
    return d;
  }

  private check(): void {
    if (this.busy || !this.hand) return;
    this.busy = true;
    this.clearControls();
    audio.knock();
    const d = this.reveal(this.shown === 0 ? 3 : 5);
    this.time.delayedCall(d + 500, () => this.decision());
  }

  private play(mult: number): void {
    if (this.busy || !this.hand) return;
    const amount = this.board.bets.ante! * mult;
    if (!wallet.spend(amount)) return outOfCoins(this, this.refresh);
    this.refresh();
    this.board.bets.play = amount;
    this.board.draw();
    audio.chips(5);
    this.finish(amount);
  }

  private finish(play: number): void {
    if (!this.hand) return;
    this.busy = true;
    this.clearControls();
    if (!play) audio.fold();
    const h = this.hand;
    let d = this.reveal(5);
    this.sprites.dealer.forEach((s, k) => flipCard(this, s, h.dealer[k]!, d + k * 200));
    d += 700;
    this.time.delayedCall(d, () => {
      const b = this.board.bets;
      const res = settleUth(h.hole, h.dealer, h.board, b.ante!, b.trips ?? 0, play);
      this.setBadge(res.player.name);
      this.dealerText.setText(`Dealer: ${res.dealer.name}${res.dealerOpens ? '' : ' · does not open'}`);
      const staked = b.ante! * 2 + (b.trips ?? 0) + play;
      this.showResult(res.outcome, res.back - staked, res.player.name, res.dealer.name);
      const won: string[] = [];
      if (res.outcome === 'win') won.push('ante', 'play', 'blind');
      if (res.tripsPaid) won.push('trips');
      this.board.flash(won);
      payout(this, res.back, staked, this.refresh, { x: VW / 2, y: BOARD_Y + 300 });
      this.time.delayedCall(2800, () => {
        this.board.bets = {};
        this.board.draw();
        this.betting();
      });
    });
  }

  /** The outcome takes the buttons' place, so it covers no cards. */
  private showResult(outcome: 'fold' | 'win' | 'lose' | 'push', net: number, mine: string, theirs: string): void {
    const y = 1710 + this.extra() * 0.9;
    const titles = { fold: 'FOLDED', win: 'YOU WIN', lose: 'DEALER WINS', push: 'PUSH' } as const;
    const color = outcome === 'win' ? '#7dffb0' : GOLD;
    const amount = net > 0 ? `+${fmt(net)}` : net < 0 ? `-${fmt(-net)}` : 'Stake returned';
    const why = outcome === 'win' ? (mine === theirs ? `Your ${mine} is higher` : `${mine} beats ${theirs}`) : outcome === 'lose' ? (mine === theirs ? `Dealer's ${theirs} is higher` : `${theirs} beats ${mine}`) : '';
    this.controls.push(
      text(this, VW / 2, y, titles[outcome], 92, '900', color, DISPLAY_FONT).setDepth(30),
      text(this, VW / 2, y + 100, amount, 60, '900', net > 0 ? GOLD : '#ffffff').setDepth(30),
      text(this, VW / 2, y + 175, why, 32, '800', '#cfc2dc').setDepth(30),
    );
  }
}

import Phaser from 'phaser';
import { newDeck, shuffle, type Card } from '../logic/cards.ts';
import { bestHand } from '../logic/poker.ts';
import { settleUth } from '../logic/uth.ts';
import { GOLD, audio, fmt, wallet } from '../services.ts';
import { VW, backdrop, coinBar, dealCard, flipCard, frame, outOfCoins, text } from '../ui/common.ts';
import { GREEN_BUTTON, LoungeControls, RED_BUTTON, cardPlaces, extraHeight, heroDealer } from '../ui/lounge.ts';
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

/** Ultimate Texas Hold'em: Ante + Blind (+ Trips), then one Play bet: 4x/3x preflop, 2x on the flop, 1x at the river. */
export class UthScene extends Phaser.Scene {
  private board!: BetBoard;
  private refresh!: () => void;
  private sprites: { dealer: Phaser.GameObjects.Image[]; board: Phaser.GameObjects.Image[]; mine: Phaser.GameObjects.Image[] } = { dealer: [], board: [], mine: [] };
  private controls!: LoungeControls;
  private outlines!: Phaser.GameObjects.Graphics;
  private equals!: Phaser.GameObjects.Text;
  private info!: Phaser.GameObjects.Text;
  private badge!: Phaser.GameObjects.Container;
  private dealerText!: Phaser.GameObjects.Text;
  private hand: { hole: Card[]; dealer: Card[]; board: Card[] } | null = null;
  private shown = 0;
  private busy = false;

  constructor() {
    super('uth');
  }

  create(): void {
    frame(this);
    // the table: lounge, curved felt with the printed rules, and a padded rail
    backdrop(this, 'table-uth');
    this.refresh = coinBar(this, "Ultimate Hold'em", () => {
      if (!this.busy && !this.hand) this.scene.start('room', { room: 'tables' });
    }, 'uth');
    this.controls = new LoungeControls(this);
    heroDealer(this, 'uth', REPLY_TOP);
    this.sprites = { dealer: [], board: [], mine: [] };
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
    cardPlaces(this.outlines, [
      ...[-1, 1].map((dir): [number, number, number, number] => [VW / 2 + dir * 85, DEALER_Y, 150, 210]),
      ...[0, 1, 2, 3, 4].map((k): [number, number, number, number] => [VW / 2 + (k - 2) * 200, BOARD_Y, 180, 252]),
    ]);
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
    this.controls.total(this.board.total);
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

  private betting(): void {
    this.busy = false;
    this.hand = null;
    this.shown = 0;
    this.board.locked = false;
    // the first visit starts on a clean felt; later rounds keep the last hand up until a chip goes down
    if (!this.sprites.mine.length) this.clearTable();
    this.controls.betting(
      this.board,
      () => this.deal(),
      () => this.rebet(),
    );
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
    this.controls.clear();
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
    this.controls.clear();
    const st = this.street();
    const ante = this.board.bets.ante!;
    const h = this.hand!;
    const cards = [...h.hole, ...h.board.slice(0, this.shown)];
    this.setBadge(cards.length >= 5 ? bestHand(cards).name : h.hole[0]!.rank === h.hole[1]!.rank ? 'Pocket pair' : '');
    const bet = (mult: number) => `Bet ${mult}x · ${fmt(ante * mult)}`;
    if (st === 'pre') {
      // three choices: the big raise on top, check and the smaller raise below
      const extra = extraHeight(this);
      const y = 1720 + extra * 0.9;
      const y2 = 1855 + extra * 1.05;
      this.controls.prompt(y - 105, 'Raise now, or check and see the flop');
      this.controls.button(VW / 2, y, 960, 130, 56, bet(4), () => this.play(4));
      this.controls.button(290, y2, 460, 118, 48, 'Check', () => this.check(), RED_BUTTON);
      this.controls.button(790, y2, 460, 118, 44, bet(3), () => this.play(3), GREEN_BUTTON);
    } else if (st === 'flop') this.controls.pair({ label: 'Check', fn: () => this.check() }, { label: bet(2), fn: () => this.play(2) }, 'Bet 2x now, or check to the river');
    else this.controls.pair({ label: 'Fold', fn: () => this.finish(0) }, { label: bet(1), fn: () => this.play(1) }, 'Last chance: bet 1x or fold');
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
    this.controls.clear();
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
    this.controls.clear();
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

  private showResult(outcome: 'fold' | 'win' | 'lose' | 'push', net: number, mine: string, theirs: string): void {
    const titles = { fold: 'FOLDED', win: 'YOU WIN', lose: 'DEALER WINS', push: 'PUSH' } as const;
    const why = outcome === 'win' ? (mine === theirs ? `Your ${mine} is higher` : `${mine} beats ${theirs}`) : outcome === 'lose' ? (mine === theirs ? `Dealer's ${theirs} is higher` : `${theirs} beats ${mine}`) : '';
    this.controls.result(titles[outcome], outcome === 'win' ? '#7dffb0' : GOLD, net, why);
  }
}

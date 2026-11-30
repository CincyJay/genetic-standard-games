import Phaser from 'phaser';
import { newDeck, shuffle, type Card } from '../logic/cards.ts';
import { settleFirst, settleWar, surrender } from '../logic/war.ts';
import { GOLD, audio, fmt, wallet } from '../services.ts';
import { VW, backdrop, banner, coinBar, dealCard, frame, outOfCoins, text } from '../ui/common.ts';
import { LoungeControls, cardPlaces, heroDealer } from '../ui/lounge.ts';
import { BetBoard, payout, type Spot } from '../ui/tablekit.ts';

const SHOE = { x: 800, y: 430 };
const DEALER_Y = 650;
const PLAYER_Y = 1135;
const CARD_SCALE = 1.18;
/** The bet circles: large while betting, smaller and lower once the cards are down. */
const BET = { y: 1420, r: [95, 115] };
const PLAYING = { y: 1465, r: [80, 98] };

const SPOTS: Spot[] = [
  { id: 'tie', x: 310, y: BET.y, r: BET.r[0]!, label: 'TIE', pays: '10 to 1', color: 0x18a050 },
  { id: 'bet', x: 720, y: BET.y, r: BET.r[1]!, label: 'BET', pays: '1 to 1' },
];

/** Casino War: high card wins; on a tie, go to war or surrender. */
export class WarScene extends Phaser.Scene {
  private board!: BetBoard;
  private refresh!: () => void;
  private deck: Card[] = [];
  private sprites: Phaser.GameObjects.Image[] = [];
  private controls!: LoungeControls;
  private outlines!: Phaser.GameObjects.Graphics;
  private info!: Phaser.GameObjects.Text;
  private busy = false;
  private atWar = false;

  constructor() {
    super('war');
  }

  create(): void {
    frame(this);
    backdrop(this, 'table-war');
    this.refresh = coinBar(this, 'Casino War', () => {
      if (!this.busy && !this.atWar) this.scene.start('room', { room: 'tables' });
    }, 'war');
    this.sprites = [];
    this.busy = false;
    this.atWar = false;
    this.deck = shuffle(newDeck(6));
    this.info = text(this, VW / 2, 1585, '', 30, '800', '#f4e4ff').setDepth(8).setStroke('#20062c', 6);
    this.outlines = this.add.graphics().setDepth(2);
    this.controls = new LoungeControls(this);
    heroDealer(this, 'war', 800);
    this.board = new BetBoard(this, SPOTS, () => this.betsChanged(), true);
    this.betting();
    (globalThis as Record<string, unknown>).__war = {
      busy: () => this.busy,
      atWar: () => this.atWar,
      bet: (id: string, amount: number) => this.board.add(id, amount),
      deal: () => this.deal(),
      war: () => this.goToWar(),
    };
  }

  /** Takes the last round's cards off the felt and brings the bet circles back up. */
  private clearTable(): void {
    this.sprites.forEach((s) => s.destroy());
    this.sprites = [];
    cardPlaces(this.outlines, [
      [VW / 2, DEALER_Y, 200, 281],
      [VW / 2, PLAYER_Y, 200, 281],
    ]);
    this.board.place(BET.y, BET.r);
    this.updateInfo();
  }

  private betsChanged(): void {
    // the first chip of a new round clears away the last one
    if (!this.busy && !this.atWar && this.sprites.length) this.clearTable();
    this.updateInfo();
  }

  private updateInfo(): void {
    this.controls.total(this.board.total);
    // while the last cards are still on the felt the circles sit where this line goes
    this.info.setText(this.sprites.length ? '' : this.board.bets.bet ? 'The Tie bet is optional' : 'Tap chips, then tap BET');
  }

  private draw(): Card {
    if (this.deck.length < 20) this.deck = shuffle(newDeck(6));
    return this.deck.pop()!;
  }

  private betting(): void {
    this.busy = false;
    this.atWar = false;
    this.board.locked = false;
    if (!this.sprites.length) this.clearTable();
    this.controls.betting(this.board, () => this.deal());
    this.updateInfo();
  }

  private deal(): void {
    if (this.busy) return;
    if (!this.board.bets.bet) {
      audio.invalid();
      if (this.sprites.length) this.clearTable();
      this.info.setText('Place a bet on BET first');
      return;
    }
    if (!this.board.pay(this.refresh)) return;
    this.busy = true;
    audio.unlock();
    this.controls.clear();
    this.board.hidePicker();
    if (this.sprites.length) this.clearTable();
    this.outlines.clear();
    this.info.setText('');
    this.board.place(PLAYING.y, PLAYING.r);
    const p = this.draw();
    const d = this.draw();
    this.sprites.push(dealCard(this, SHOE, VW / 2, PLAYER_Y, p, 0, CARD_SCALE), dealCard(this, SHOE, VW / 2, DEALER_Y, d, 300, CARD_SCALE));
    this.time.delayedCall(1100, () => {
      const bet = this.board.bets.bet!;
      const tieBet = this.board.bets.tie ?? 0;
      const r = settleFirst(p, d, bet, tieBet);
      if (!r.tie) {
        const win = r.back > 0;
        this.controls.result(win ? 'YOU WIN' : 'DEALER WINS', win ? '#7dffb0' : GOLD, r.back - bet - tieBet);
        if (win) this.board.flash(['bet']);
        payout(this, r.back, bet + tieBet, this.refresh, { x: VW / 2, y: 1300 });
        return this.next();
      }
      // tie: the tie bet pays now; then war or surrender
      if (r.back > 0) {
        payout(this, r.back, 0, this.refresh, { x: SPOTS[0]!.x, y: PLAYING.y });
        this.board.flash(['tie']);
      }
      banner(this, "IT'S A TIE!", 'Go to war, or surrender half', '#ffd75e', PLAYER_Y - 240);
      this.atWar = true;
      this.busy = false;
      this.controls.pair(
        { label: 'Surrender', fn: () => this.surrender() },
        { label: `Go to war · ${fmt(bet)}`, fn: () => this.goToWar() },
        `War costs another bet · surrender returns ${fmt(surrender(bet))}`,
      );
    });
  }

  private surrender(): void {
    if (!this.atWar || this.busy) return;
    const bet = this.board.bets.bet!;
    this.busy = true;
    this.controls.result('SURRENDERED', GOLD, surrender(bet) - bet, `${fmt(surrender(bet))} back`);
    payout(this, surrender(bet), bet, this.refresh, { x: VW / 2, y: 1300 });
    audio.fold();
    this.next();
  }

  private goToWar(): void {
    if (!this.atWar || this.busy) return;
    const bet = this.board.bets.bet!;
    if (!wallet.spend(bet)) return outOfCoins(this, this.refresh);
    this.refresh();
    this.busy = true;
    this.controls.clear();
    audio.chips(5);
    this.board.bets.bet = bet * 2;
    this.board.draw();
    // burn three, then one card each beside the first ones
    for (let k = 0; k < 3; k++) {
      const burn = dealCard(this, SHOE, 90 + k * 26, 770, null, k * 160, 0.6);
      this.sprites.push(burn);
    }
    const p = this.draw();
    const d = this.draw();
    this.sprites.forEach((s, i) => i < 2 && this.tweens.add({ targets: s, x: s.x - 150, duration: 300 }));
    this.sprites.push(dealCard(this, SHOE, VW / 2 + 150, PLAYER_Y, p, 700, CARD_SCALE), dealCard(this, SHOE, VW / 2 + 150, DEALER_Y, d, 1000, CARD_SCALE));
    this.time.delayedCall(1900, () => {
      const back = settleWar(p, d, bet);
      const win = back > 0;
      this.controls.result(win ? 'YOU WIN THE WAR' : 'DEALER WINS THE WAR', win ? '#7dffb0' : GOLD, back - bet * 2, win ? 'Your original bet pushes' : '');
      if (win) this.board.flash(['bet']);
      payout(this, back, bet * 2, this.refresh, { x: VW / 2, y: 1300 });
      this.atWar = false;
      this.next();
    });
  }

  private next(): void {
    this.time.delayedCall(2800, () => {
      this.board.bets = {};
      this.board.draw();
      this.betting();
    });
  }
}

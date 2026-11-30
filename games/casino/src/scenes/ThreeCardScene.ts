import Phaser from 'phaser';
import { newDeck, shuffle, type Card } from '../logic/cards.ts';
import { ANTE_BONUS, PAIR_PLUS, rank3, settleThreeCard } from '../logic/threecard.ts';
import { GOLD, audio, fmt, wallet } from '../services.ts';
import { VW, backdrop, coinBar, dealCard, flipCard, frame, outOfCoins, text } from '../ui/common.ts';
import { LoungeControls, cardPlaces, heroDealer } from '../ui/lounge.ts';
import { BetBoard, payout, type Spot } from '../ui/tablekit.ts';

const DEALER_Y = 640;
const PLAYER_Y = 1150;
/** The bet circles: large while betting, smaller and lower once your cards are down. */
const BET = { y: 1420, r: [95, 108, 95] };
const PLAYING = { y: 1475, r: [72, 82, 72] };
const FROM = { x: 800, y: 430 };

const SPOTS: Spot[] = [
  { id: 'pairPlus', x: 235, y: BET.y, r: BET.r[0]!, label: 'PAIR PLUS', pays: 'up to 40 to 1' },
  { id: 'ante', x: 540, y: BET.y, r: BET.r[1]!, label: 'ANTE', pays: '1 to 1 + bonus' },
  { id: 'play', x: 845, y: BET.y, r: BET.r[2]!, label: 'PLAY', pays: '1 to 1' },
];

/** Three Card Poker: ante (then play or fold) and the Pair Plus side bet. */
export class ThreeCardScene extends Phaser.Scene {
  private board!: BetBoard;
  private refresh!: () => void;
  private sprites: Phaser.GameObjects.Image[] = [];
  private controls!: LoungeControls;
  private outlines!: Phaser.GameObjects.Graphics;
  private info!: Phaser.GameObjects.Text;
  private handText!: Phaser.GameObjects.Text;
  private dealerText!: Phaser.GameObjects.Text;
  private hand: { player: Card[]; dealer: Card[] } | null = null;
  private busy = false;

  constructor() {
    super('threecard');
  }

  create(): void {
    frame(this);
    backdrop(this, 'table-threecard');
    this.refresh = coinBar(this, 'Three Card Poker', () => {
      if (!this.busy && !this.hand) this.scene.start('room', { room: 'tables' });
    }, 'threecard');
    this.sprites = [];
    this.hand = null;
    this.busy = false;
    this.dealerText = text(this, VW / 2, DEALER_Y + 160, '', 32, '800', '#ffffff').setDepth(8).setStroke('#032a32', 6);
    this.handText = text(this, VW / 2, PLAYER_Y + 170, '', 40, '900', '#ffe14a').setDepth(8).setStroke('#000000', 6);
    this.info = text(this, VW / 2, 1585, '', 28, '800', '#dff8ff').setDepth(8).setStroke('#032a32', 6);
    this.outlines = this.add.graphics().setDepth(2);
    this.controls = new LoungeControls(this);
    heroDealer(this, 'threecard', 770);
    this.board = new BetBoard(this, SPOTS, () => this.betsChanged(), true);
    // the Play spot only takes chips when you decide to play
    this.board.add = ((orig) => (id: string, amount?: number) => (id === 'play' ? audio.invalid() : orig(id, amount)))(this.board.add.bind(this.board));
    this.betting();
    (globalThis as Record<string, unknown>).__threecard = {
      busy: () => this.busy,
      bet: (id: string, amount: number) => this.board.add(id, amount),
      deal: () => this.deal(),
      play: () => this.decide(true),
    };
  }

  /** Takes the last hand's cards off the felt and brings the bet circles back up. */
  private clearTable(): void {
    this.sprites.forEach((s) => s.destroy());
    this.sprites = [];
    this.handText.setText('');
    this.dealerText.setText('');
    cardPlaces(
      this.outlines,
      [-1, 0, 1].flatMap((k): [number, number, number, number][] => [
        [VW / 2 + k * 200, DEALER_Y, 180, 252],
        [VW / 2 + k * 205, PLAYER_Y, 187, 262],
      ]),
    );
    this.board.place(BET.y, BET.r);
    this.updateInfo();
  }

  private betsChanged(): void {
    // the first chip of a new round clears away the last one
    if (!this.hand && this.sprites.length) this.clearTable();
    this.updateInfo();
  }

  private updateInfo(): void {
    this.controls.total(this.board.total);
    // while the last hand is still on the felt the circles sit where this line goes
    const hidden = this.hand || this.sprites.length > 0;
    this.info.setText(hidden ? '' : this.board.bets.ante ? 'Pair Plus is optional' : 'Bet the Ante (and Pair Plus if you like), then Deal');
  }

  private betting(): void {
    this.busy = false;
    this.hand = null;
    this.board.locked = false;
    if (!this.sprites.length) this.clearTable();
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
    if (!this.board.bets.ante) {
      audio.invalid();
      if (this.sprites.length) this.clearTable();
      this.info.setText('Place an Ante bet first');
      return;
    }
    // keep enough back to be able to play the hand
    if (wallet.coins < this.board.total + this.board.bets.ante) {
      this.info.setText(`Keep ${fmt(this.board.bets.ante)} back to play the hand`);
      return outOfCoins(this, this.refresh);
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
    const deck = shuffle(newDeck(1));
    const player = [deck.pop()!, deck.pop()!, deck.pop()!];
    const dealer = [deck.pop()!, deck.pop()!, deck.pop()!];
    this.hand = { player, dealer };
    for (let k = 0; k < 3; k++) {
      this.sprites.push(dealCard(this, FROM, VW / 2 + (k - 1) * 205, PLAYER_Y, player[k]!, k * 320, 1.1));
      this.sprites.push(dealCard(this, FROM, VW / 2 + (k - 1) * 200, DEALER_Y, null, k * 320 + 160, 180 / 170));
    }
    this.time.delayedCall(1300, () => {
      const r = rank3(player);
      this.handText.setText(r.name);
      if (PAIR_PLUS[r.category]) this.board.flash(['pairPlus']);
      this.busy = false;
      const ante = this.board.bets.ante!;
      this.controls.pair(
        { label: 'Fold', fn: () => this.decide(false) },
        { label: `Play · ${fmt(ante)}`, fn: () => this.decide(true) },
        ANTE_BONUS[r.category] ? `Ante bonus ${ANTE_BONUS[r.category]} to 1 is yours either way` : 'Play (match your Ante) or fold',
      );
    });
  }

  private decide(play: boolean): void {
    if (!this.hand || this.busy) return;
    const ante = this.board.bets.ante!;
    if (play) {
      if (!wallet.spend(ante)) return outOfCoins(this, this.refresh);
      this.board.bets.play = ante;
      this.board.draw();
      audio.chips(4);
      this.refresh();
    } else audio.fold();
    this.busy = true;
    this.controls.clear();
    const { player, dealer } = this.hand;
    // reveal the dealer
    const dealerSprites = this.sprites.filter((_, i) => i % 2 === 1);
    dealerSprites.forEach((s, k) => flipCard(this, s, dealer[k]!, 200 + k * 220));
    this.time.delayedCall(1100, () => {
      const res = settleThreeCard(player, dealer, ante, this.board.bets.pairPlus ?? 0, play);
      const dq = res.dealer.category > 0 || res.dealer.kickers[0]! >= 12;
      this.dealerText.setText(`${res.dealer.name}${dq ? '' : ' · does not qualify'}`);
      const staked = ante + (this.board.bets.pairPlus ?? 0) + (play ? ante : 0);
      const titles = { fold: 'FOLDED', 'no-qualify': 'DEALER DOESN\'T QUALIFY', win: 'YOU WIN', lose: 'DEALER WINS', push: 'PUSH' } as const;
      const good = res.outcome === 'win' || res.outcome === 'no-qualify';
      this.controls.result(titles[res.outcome], good ? '#7dffb0' : GOLD, res.back - staked, res.outcome === 'fold' ? '' : `${res.player.name} vs ${res.dealer.name}`);
      const won: string[] = [];
      if (res.outcome === 'win') won.push('ante', 'play');
      if (res.outcome === 'no-qualify') won.push('ante');
      this.board.flash(won);
      payout(this, res.back, staked, this.refresh, { x: VW / 2, y: 1300 });
      this.time.delayedCall(2800, () => {
        this.board.bets = {};
        this.board.draw();
        this.betting();
      });
    });
  }
}

import Phaser from 'phaser';

import { Dealer } from '../ui/dealer.ts';
import { BlackjackRound, Shoe, handTotal, type PlayerHand } from '../logic/blackjack.ts';
import { PAIR_PAYS, SIDE_NAMES, THREE_PAYS, perfectPairs, twentyOnePlusThree } from '../logic/sidebets.ts';
import { DISPLAY_FONT, GOLD, THEME, analytics, audio, fmt, haptics, player, wallet } from '../services.ts';
import { CARD_H, CARD_W, VW, backdrop, banner, chipPicker, coinBar, coinShower, dealCard, flipCard, frame, makeButton, minTap, outOfCoins, padHit, text } from '../ui/common.ts';

/** Where cards are dealt from: the dealer's right hand. */
const SHOE = { x: 800, y: 460 };
const DEALER_Y = 695;
const DEALER_SCALE = 1.06;
const PLAYER_Y = 1300;
/** The betting spots while betting, and under the cards while a hand is played. */
const BET_Y = 1380;
const PLAY_BET_Y = 1545;
const HANDS_Y = 1170;
/** Result banners sit between the dealer's cards and the player's. */
const BANNER_Y = 950;
const CHIPS = [10, 50, 100, 500, 1000, 5000];
/** Column centers for 1, 2 or 3 betting spots. */
const COLUMNS: Record<number, number[]> = { 1: [540], 2: [300, 780], 3: [190, 540, 890] };
const SCALE: Record<number, number> = { 1: 1.15, 2: 0.95, 3: 0.74 };
/** Radius of the main betting circle and of the side-bet circles, by number of spots. */
const SPOT_R: Record<number, number> = { 1: 120, 2: 100, 3: 82 };
const SIDE_R: Record<number, number> = { 1: 62, 2: 54, 3: 40 };

/** A dashed rounded rectangle centred on (cx, cy): a place on the felt where a card will land. */
function dashedRect(g: Phaser.GameObjects.Graphics, cx: number, cy: number, w: number, h: number, r: number): void {
  const corners: [number, number, number][] = [
    [cx + w / 2 - r, cy - h / 2 + r, -90],
    [cx + w / 2 - r, cy + h / 2 - r, 0],
    [cx - w / 2 + r, cy + h / 2 - r, 90],
    [cx - w / 2 + r, cy - h / 2 + r, 180],
  ];
  const outline = corners.flatMap(([x, y, from]) =>
    [0, 15, 30, 45, 60, 75, 90].map((a) => {
      const rad = Phaser.Math.DegToRad(from + a);
      return new Phaser.Math.Vector2(x + r * Math.cos(rad), y + r * Math.sin(rad));
    }),
  );
  const path = new Phaser.Curves.Path(outline[0]!.x, outline[0]!.y);
  for (const p of [...outline.slice(1), outline[0]!]) path.lineTo(p.x, p.y);
  // a whole number of dashes, so the pattern joins up where it starts
  const length = path.getLength();
  const count = Math.round(length / 28);
  const step = length / count;
  for (let i = 0; i < count; i++) {
    const dash = [0, 0.2, 0.4, 0.6].map((f) => path.getPoint(((i + f) * step) / length)!);
    g.strokePoints(dash);
  }
}

export class BlackjackScene extends Phaser.Scene {
  private shoe = new Shoe(6);
  private round: BlackjackRound | null = null;
  private bet = 100;
  private chip = 100;
  private spots = 1;
  private side21 = false;
  private sidePP = false;
  private refresh!: () => void;
  private dealerSprites: Phaser.GameObjects.Image[] = [];
  private handSprites = new Map<PlayerHand, Phaser.GameObjects.Image[]>();
  private labels: Phaser.GameObjects.GameObject[] = [];
  private controls: Phaser.GameObjects.GameObject[] = [];
  private betLayer!: Phaser.GameObjects.Container;
  private infoText!: Phaser.GameObjects.Text;
  private dealLabel: Phaser.GameObjects.Text | null = null;
  private busy = false;
  private sideWon = 0;
  private sideStaked = 0;

  private dealer!: Dealer;

  constructor() {
    super('blackjack');
  }

  private get sideBet(): number {
    return Math.max(10, Math.round(this.bet / 4 / 10) * 10);
  }

  create(): void {
    const w = VW;
    const view = frame(this);
    // the table: lounge, curved felt with the printed rules, and a padded rail
    backdrop(this, 'table-blackjack');
    this.refresh = coinBar(this, 'Blackjack', () => this.scene.start('room', { room: 'tables' }), 'blackjack');
    // the dealer sits large behind the table; short screens get a smaller portrait under the top bar
    const size = Phaser.Math.Clamp(482 - (view.top + 200), 260, 444);
    this.dealer = new Dealer(this, 'blackjack', w / 2, 482 - size / 2, false, false, size);
    this.time.delayedCall(600, () => this.dealer.greet());
    this.betLayer = this.add.container(0, 0).setDepth(5);
    this.infoText = text(this, w / 2, 1555, '', 30, '800', '#e9e2c8').setDepth(6).setStroke('#04281f', 6);
    this.bettingPhase();
    (globalThis as Record<string, unknown>).__bj = {
      phase: () => (this.busy ? 'busy' : (this.round?.phase ?? 'betting')),
      stand: () => this.act('stand'),
      setup: (spots: number, s21: boolean, pp: boolean) => {
        this.spots = spots;
        this.side21 = s21;
        this.sidePP = pp;
        this.bettingPhase();
      },
    };
  }

  // ------------------------------------------------------------- betting
  private clearControls(): void {
    for (const c of this.controls) c.destroy();
    this.controls = [];
  }

  private colX(spot: number): number {
    return COLUMNS[this.spots]![spot]!;
  }

  private chipStack(x: number, y: number, amount: number, size: number): void {
    let rest = amount;
    let k = 0;
    for (const v of [...CHIPS].reverse()) {
      while (rest >= v && k < 6) {
        this.betLayer.add(this.add.image(x, y - k * 8, `chip-${v}`).setDisplaySize(size, size));
        rest -= v;
        k++;
      }
    }
  }

  /** A betting circle printed on the felt; side bets are dim until chosen. */
  private spotRing(x: number, y: number, r: number, on = true): void {
    const g = this.add.graphics();
    g.fillStyle(0x000000, 0.18).fillCircle(x, y, r);
    g.lineStyle(6, 0xe9c86a, on ? 1 : 0.4).strokeCircle(x, y, r);
    g.lineStyle(2, 0xe9c86a, on ? 0.8 : 0.35).strokeCircle(x, y, r - 12);
    this.betLayer.add(g);
  }

  /** The betting felt: card outlines, bet circles with chips, and the tappable side-bet circles. */
  private showBets(): void {
    this.betLayer.removeAll(true);
    const slots = this.add.graphics();
    slots.lineStyle(3, 0xe9c86a, 0.35);
    for (const dir of [-1, 1]) dashedRect(slots, VW / 2 + dir * 88, DEALER_Y, 150, 210, 16);
    this.betLayer.add(slots);
    const r = SPOT_R[this.spots]!;
    const sr = SIDE_R[this.spots]!;
    // three spots stand close together, so their side circles tuck in beside the main one
    const reach = r + sr + (this.spots === 3 ? 6 : 12);
    for (let s = 0; s < this.spots; s++) {
      const x = this.colX(s);
      this.spotRing(x, BET_Y, r);
      if (this.bet > 0) this.chipStack(x, BET_Y + 6, this.bet, r * 1.25);
      const sides: [boolean, string, number, () => void][] = [
        [this.side21, '21+3', -1, () => (this.side21 = !this.side21)],
        [this.sidePP, 'PAIRS', 1, () => (this.sidePP = !this.sidePP)],
      ];
      for (const [on, label, dir, flip] of sides) {
        const sx = x + dir * reach;
        const sy = BET_Y - 70;
        this.spotRing(sx, sy, sr, on);
        if (on) this.betLayer.add(this.add.image(sx, sy, `chip-${CHIPS.filter((v) => v <= this.sideBet).pop() ?? 10}`).setDisplaySize(sr * 1.4, sr * 1.4));
        this.betLayer.add(text(this, sx, on ? sy + sr + 22 : sy, label, this.spots === 3 ? 22 : 28, '800', on ? GOLD : '#d9c37e').setStroke('#04281f', 4));
        const zone = this.add.zone(sx, sy, Math.max(100, sr * 2), Math.max(100, sr * 2)).setInteractive({ useHandCursor: true });
        zone.on('pointerup', () => {
          if (this.busy) return;
          audio.unlock();
          audio.chip();
          flip();
          this.bettingPhase();
        });
        this.betLayer.add(zone);
      }
    }
    const sided = this.side21 || this.sidePP;
    this.infoText.setText(this.bet <= 0 ? 'Tap chips to bet' : sided ? `${this.spots} hand${this.spots > 1 ? 's' : ''} × ${fmt(this.bet)} + side bets` : 'Tap 21+3 or Pairs to add a side bet');
    this.dealLabel?.setText(this.bet > 0 ? `Deal  ·  ${fmt(this.totalStake())}` : 'Deal');
  }

  /** Everything the next deal costs: main bets and side bets on every spot. */
  private totalStake(): number {
    return (this.bet + (this.side21 ? this.sideBet : 0) + (this.sidePP ? this.sideBet : 0)) * this.spots;
  }

  /** The 1 / 2 / 3 hands switch on the felt. */
  private handsSwitch(): void {
    const g = this.add.graphics().setDepth(6);
    g.fillStyle(0x08030a, 0.55).fillRoundedRect(260, HANDS_Y - 38, 560, 76, 38);
    g.lineStyle(3, 0xe9c86a, 0.6).strokeRoundedRect(260, HANDS_Y - 38, 560, 76, 38);
    this.controls.push(g, text(this, 360, HANDS_Y, 'Hands', 32, '800', '#d9c4dc').setDepth(7));
    [1, 2, 3].forEach((n, i) => {
      const x = 500 + i * 110;
      const on = this.spots === n;
      if (on) g.fillStyle(0xe9bd52, 1).fillCircle(x, HANDS_Y, 31);
      const zone = this.add.zone(x, HANDS_Y, 108, 110).setDepth(8).setInteractive({ useHandCursor: true });
      zone.on('pointerup', () => {
        audio.unlock();
        audio.tap();
        this.spots = n;
        this.bettingPhase();
      });
      this.controls.push(text(this, x, HANDS_Y, String(n), 36, '800', on ? '#3a1a00' : GOLD).setDepth(7), zone);
    });
  }

  private bettingPhase(): void {
    this.busy = false;
    this.clearControls();
    const w = VW;
    // The chips and buttons spread into the extra height of tall phones.
    const extra = Math.max(0, Math.min(180, frame(this).bottom - 1920));
    const chipY = 1715 + extra * 0.64;
    const dealY = 1852 + extra * 0.99;
    // touch targets: 48 dp tall where the rows have room; the two rows never overlap
    const rowH = Math.min(minTap(this), dealY - chipY);
    this.handsSwitch();
    this.controls.push(
      ...chipPicker(this, chipY, CHIPS, this.chip, (v) => {
        this.chip = v;
        this.bet = Math.min(this.bet + v, 50_000);
        this.showBets();
      }, rowH),
    );
    const deal = makeButton(this, w / 2 + 160, dealY, 'Deal', () => this.deal(), { width: 640, height: 128, fontSize: 52, theme: THEME });
    this.dealLabel = deal.list[1] as Phaser.GameObjects.Text;
    this.controls.push(
      padHit(makeButton(this, 190, dealY, 'Clear', () => {
        audio.tap();
        this.bet = 0;
        this.showBets();
      }, { width: 290, height: 128, fontSize: 44, color: 0x6b2fb3, textColor: '#ffffff', theme: THEME }), 290, rowH),
      padHit(deal, 640, rowH),
    );
    this.showBets();
  }

  private deal(): void {
    if (this.busy || this.bet <= 0) return;
    const sidePer = (this.side21 ? this.sideBet : 0) + (this.sidePP ? this.sideBet : 0);
    const total = (this.bet + sidePer) * this.spots;
    if (!wallet.spend(total)) return outOfCoins(this, this.refresh);
    player.wager(total);
    this.refresh();
    audio.unlock();
    this.busy = true;
    this.clearControls();
    this.dealLabel = null;
    this.infoText.setText('');
    this.sideWon = 0;
    this.sideStaked = sidePer * this.spots;
    if (this.shoe.needsShuffle) {
      this.shoe.reshuffle();
      banner(this, 'Shuffling', '', '#ffffff', BANNER_Y);
    }
    this.round = new BlackjackRound(this.shoe, new Array(this.spots).fill(this.bet));
    analytics.track('level_start', { level: 0, attempt: 1 });
    const r = this.round;
    this.handSprites = new Map();
    this.dealerSprites = [];
    let d = 0;
    // deal order: each spot, dealer up card, each spot, dealer hole card
    for (let round2 = 0; round2 < 2; round2++) {
      r.hands.forEach((h) => {
        const list = this.handSprites.get(h) ?? [];
        this.handSprites.set(h, list);
        const pos = this.cardPos(h, round2, 2);
        list.push(dealCard(this, SHOE, pos.x, PLAYER_Y, h.cards[round2]!, d, SCALE[this.spots]));
        d += 220;
      });
      this.dealerSprites.push(dealCard(this, SHOE, this.dealerX(round2, 2), DEALER_Y, round2 === 0 ? r.dealer[0]! : null, d, DEALER_SCALE));
      d += 220;
    }
    // the felt switches to the playing layout: chips move under the cards
    this.showBetsDuringPlay();
    this.time.delayedCall(d + 400, () => {
      this.settleSideBets();
      this.busy = false;
      this.updateLabels();
      if (r.phase === 'settled') this.finish();
      else this.actionControls();
    });
  }

  /** 21+3 and Perfect Pairs are decided by the first two cards (and the dealer's up card). */
  private settleSideBets(): void {
    const r = this.round!;
    if (!this.side21 && !this.sidePP) return;
    r.hands.forEach((h) => {
      const [a, b] = h.cards as [typeof h.cards[0], typeof h.cards[0]];
      const x = this.colX(h.spot);
      const results: string[] = [];
      if (this.side21) {
        const res = twentyOnePlusThree(a!, b!, r.dealer[0]!);
        if (res) {
          const won = this.sideBet * (THREE_PAYS[res] + 1);
          this.sideWon += won;
          results.push(`21+3 ${SIDE_NAMES[res]} +${fmt(won - this.sideBet)}`);
        }
      }
      if (this.sidePP) {
        const res = perfectPairs(a!, b!);
        if (res) {
          const won = this.sideBet * (PAIR_PAYS[res] + 1);
          this.sideWon += won;
          results.push(`${SIDE_NAMES[res]} +${fmt(won - this.sideBet)}`);
        }
      }
      if (results.length) {
        // above the cards and the result tag, on its own backing so the felt's lettering doesn't show through
        const above = PLAYER_Y - (CARD_H * SCALE[this.spots]!) / 2 - 74;
        const t = text(this, x, above, results.join('\n'), 28, '900', GOLD).setOrigin(0.5, 1).setBackgroundColor('#04281f').setPadding(14, 6, 14, 6).setDepth(30);
        this.labels.push(t);
        audio.complete();
        haptics.fire('success');
      }
    });
    if (this.sideWon > 0) {
      wallet.add(this.sideWon);
      wallet.recordWin(this.sideWon);
      player.event('coins_won', this.sideWon - this.sideStaked);
      this.refresh();
      coinShower(this, VW / 2, PLAYER_Y, this.sideWon);
    }
    // side chips are settled: clear them from the felt
    this.showBetsDuringPlay();
  }

  private showBetsDuringPlay(): void {
    this.betLayer.removeAll(true);
    const r = this.round!;
    const radius = Math.round(84 * Math.min(1, SCALE[this.spots]!));
    for (const h of r.hands) {
      // split hands stand closer than a full circle, so theirs shrink to fit
      const rad = r.hands.filter((x) => x.spot === h.spot).length > 1 ? Math.min(radius, 62) : radius;
      this.spotRing(this.handX(h), PLAY_BET_Y, rad);
      this.chipStack(this.handX(h), PLAY_BET_Y, h.bet, rad * 1.25);
    }
  }

  // ---------------------------------------------------------- positions
  /** X center of a hand: its spot's column, split side by side if the spot split. */
  private handX(h: PlayerHand): number {
    const r = this.round!;
    const same = r.hands.filter((x) => x.spot === h.spot);
    const k = same.indexOf(h);
    const colW = this.spots === 1 ? 480 : this.spots === 2 ? 240 : 170;
    return this.colX(h.spot) + (k - (same.length - 1) / 2) * colW;
  }
  private cardPos(h: PlayerHand, j: number, n: number): { x: number } {
    const s = SCALE[this.spots]!;
    const split = this.round!.hands.filter((x) => x.spot === h.spot).length > 1;
    const gap = (split ? 40 : 62) * s;
    return { x: this.handX(h) + (j - (n - 1) / 2) * gap };
  }
  private dealerX(j: number, n: number): number {
    return VW / 2 + (j - (n - 1) / 2) * 70;
  }

  // ------------------------------------------------------------ playing
  private actionControls(): void {
    this.clearControls();
    const r = this.round!;
    if (r.phase !== 'player') return;
    const extra = Math.max(0, Math.min(180, frame(this).bottom - 1920));
    const y = 1710 + extra * 0.94;
    const y2 = 1852 + extra * 1.07;
    const button = (x: number, by: number, h: number, size: number, label: string, fn: () => void, color: number) =>
      this.controls.push(makeButton(this, x, by, label, fn, { width: 460, height: h, fontSize: size, color, textColor: '#ffffff', theme: THEME }));
    const turn = r.hands.length > 1 ? `Hand ${r.hands.indexOf(r.hand!) + 1} of ${r.hands.length}` : 'Your turn';
    // short screens have no room between the bet circle and the buttons for the caption
    if (extra >= 100) this.controls.push(text(this, VW / 2, y - 100, turn, 34, '800', '#e9e2c8').setStroke('#04281f', 6).setDepth(6));
    // the two choices every turn has are large; double and split sit below them
    button(290, y, 150, 60, 'Stand', () => this.act('stand'), 0xd4364e);
    button(790, y, 150, 60, 'Hit', () => this.act('hit'), 0x2fc27a);
    const more: [string, () => void, number][] = [];
    if (r.canDouble()) more.push(['Double', () => this.act('double'), 0x0f8a7a]);
    if (r.canSplit()) more.push(['Split', () => this.act('split'), 0x6b2fb3]);
    more.forEach(([label, fn, color], i) => button(more.length > 1 ? 290 + i * 500 : VW / 2, y2, 112, 44, label, fn, color));
    this.updateLabels();
  }

  /** Move every card to where it belongs now (after a split or a new card). */
  private relayout(): void {
    const r = this.round!;
    for (const h of r.hands) {
      const list = this.handSprites.get(h) ?? [];
      list.forEach((spr, j) => this.tweens.add({ targets: spr, x: this.cardPos(h, j, h.cards.length).x, duration: 220 }));
    }
    this.showBetsDuringPlay();
  }

  private act(kind: 'hit' | 'stand' | 'double' | 'split'): void {
    if (this.busy) return;
    const r = this.round!;
    const h = r.hand;
    if (kind === 'double' || kind === 'split') {
      if (!wallet.spend(h.bet)) return outOfCoins(this, this.refresh);
      player.wager(h.bet);
      this.refresh();
    }
    audio.tap();
    haptics.fire('light');
    const before = new Map(r.hands.map((x) => [x, x.cards.length]));
    if (kind === 'hit') r.hit();
    else if (kind === 'stand') r.stand();
    else if (kind === 'double') r.double();
    else r.split();
    this.busy = true;
    this.clearControls();
    let delay = 0;
    if (kind === 'split') {
      // the second card moves to the new hand
      const newHand = r.hands.find((x) => !before.has(x))!;
      const moved = this.handSprites.get(h)!.pop()!;
      this.handSprites.set(newHand, [moved]);
      before.set(h, 1);
      before.set(newHand, 1);
      this.relayout();
      delay = 300;
    }
    for (const hh of r.hands) {
      const list = this.handSprites.get(hh)!;
      for (let j = before.get(hh) ?? 0; j < hh.cards.length; j++) {
        this.relayout();
        const spr = dealCard(this, SHOE, this.cardPos(hh, j, hh.cards.length).x, PLAYER_Y, hh.cards[j]!, delay, SCALE[this.spots]);
        if (hh.doubled && j === 2) spr.setAngle(90);
        list.push(spr);
        delay += 280;
      }
    }
    this.time.delayedCall(delay + 350, () => {
      this.busy = false;
      this.relayout();
      this.updateLabels();
      if (r.phase === 'settled') this.finish();
      else this.actionControls();
    });
  }

  private updateLabels(): void {
    for (const l of this.labels) if ((l as Phaser.GameObjects.Container).getData?.('total')) l.destroy();
    this.labels = this.labels.filter((l) => l.active);
    const r = this.round;
    if (!r) return;
    for (const hh of r.hands) {
      const t = handTotal(hh.cards);
      const label = t.total > 21 ? 'Bust' : t.soft && t.total < 21 ? `${t.total - 10}/${t.total}` : String(t.total);
      const active = r.phase === 'player' && r.hand === hh && (r.hands.length > 1);
      // the total rides the cards' lower edge, clear of the bet circle under them
      this.labels.push(this.badge(this.handX(hh), PLAYER_Y + (CARD_H * SCALE[this.spots]!) / 2, label, active).setData('total', true));
    }
    if (r.phase === 'settled') {
      const d = handTotal(r.dealer).total;
      this.labels.push(this.badge(VW / 2, DEALER_Y + (CARD_H * DEALER_SCALE) / 2 + 30, d > 21 ? 'Bust' : String(d), false).setData('total', true));
    }
  }

  private badge(x: number, y: number, label: string, active: boolean): Phaser.GameObjects.Container {
    const t = text(this, 0, 0, label, this.spots === 3 ? 32 : 40, '800', active ? '#3a1a00' : '#ffffff');
    const g = this.add.graphics();
    const bw = Math.max(90, t.width + 40);
    g.fillStyle(active ? 0xe9b949 : 0x000000, active ? 1 : 0.55);
    g.fillRoundedRect(-bw / 2, -30, bw, 60, 30);
    return this.add.container(x, y, [g, t]).setDepth(20);
  }

  // -------------------------------------------------------------- result
  private finish(): void {
    const r = this.round!;
    this.busy = true;
    flipCard(this, this.dealerSprites[1]!, r.dealer[1]!);
    let delay = 450;
    const n = r.dealer.length;
    this.dealerSprites.forEach((s, j) => this.tweens.add({ targets: s, x: this.dealerX(j, n), duration: 200 }));
    for (let j = 2; j < n; j++) {
      this.dealerSprites.push(dealCard(this, SHOE, this.dealerX(j, n), DEALER_Y, r.dealer[j]!, delay, DEALER_SCALE));
      delay += 500;
    }
    this.time.delayedCall(delay + 300, () => this.settleUi());
  }

  private settleUi(): void {
    const r = this.round!;
    this.updateLabels();
    const payout = r.totalPayout;
    const staked = r.hands.reduce((s, h) => s + h.bet, 0);
    wallet.add(payout);
    r.hands.forEach((hh) => this.resultTag(hh));
    const net = payout - staked;
    player.event('blackjack_hand', r.hands.length);
    const wins = r.hands.filter((h) => h.result === 'win' || h.result === 'blackjack').length;
    if (wins) player.event('blackjack_win', wins);
    if (r.hands.some((h) => h.result === 'blackjack')) player.event('blackjack_blackjack');
    if (net > 0) player.event('coins_won', net);
    this.refresh();
    if (r.hands.some((h) => h.result === 'blackjack')) this.dealer.say('special');
    else this.dealer.react(net, staked);
    if (r.hands.some((h) => h.result === 'blackjack')) {
      banner(this, 'Blackjack!', net > 0 ? `+${fmt(net)}` : '', GOLD, BANNER_Y);
      audio.win();
    } else if (net > 0) {
      banner(this, 'You win', `+${fmt(net)}`, GOLD, BANNER_Y);
      audio.complete();
    } else if (net === 0) {
      banner(this, 'Push', '', '#ffffff', BANNER_Y);
    } else {
      audio.invalid();
    }
    if (net > 0) {
      haptics.fire('success');
      coinShower(this, VW / 2, PLAYER_Y, net);
      wallet.recordWin(net);
    }
    this.time.delayedCall(2400, () => this.clearTable());
  }

  private resultTag(hh: PlayerHand): void {
    const map = { blackjack: ['BLACKJACK', GOLD], win: ['WIN', '#5dff9a'], push: ['PUSH', '#ffffff'], lose: ['LOSE', '#ff6b7a'] } as const;
    const [label, color] = map[hh.result!];
    const size = this.spots === 3 ? 34 : 46;
    const t = text(this, this.handX(hh), PLAYER_Y - (CARD_H * SCALE[this.spots]!) / 2 - 44, label, size, '900', color).setStroke('#0a1f14', 10).setDepth(25);
    this.labels.push(t);
  }

  private clearTable(): void {
    const all = [...this.dealerSprites, ...[...this.handSprites.values()].flat()];
    this.tweens.add({ targets: all, x: -200, y: 300, angle: -30, duration: 350, ease: 'Cubic.easeIn', onComplete: () => all.forEach((s) => s.destroy()) });
    for (const l of this.labels) l.destroy();
    this.labels = [];
    this.round = null;
    this.time.delayedCall(380, () => this.bettingPhase());
  }
}

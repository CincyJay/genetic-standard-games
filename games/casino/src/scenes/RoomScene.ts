import Phaser from 'phaser';
import { LINES, MACHINES, type Machine } from '../logic/slots.ts';
import { fmt } from '../services.ts';
import type { UnlockId } from '../logic/progression.ts';
import { VW, backdrop, coinBar, frame, text } from '../ui/common.ts';
import { cardsArt, gameTile, reelArt, wheelArt, type Tile } from '../ui/tiles.ts';
import { FEATURE_TEXT, machineBg, symKey } from './SlotsScene.ts';

/** A lounge table's far edge and the felt above its lettering, which would show behind the tile's title. */
const LOUNGE_BAND: [number, number] = [0.27, 0.43];

export type RoomId = 'slots' | 'poker' | 'tables' | 'cards';

const SLOT_UNLOCK: Record<string, UnlockId | null> = {
  sevens: null,
  lanterns: 'slots-lanterns',
  pharaoh: 'slots-pharaoh',
  ocean: 'slots-ocean',
  goldrush: 'slots-goldrush',
  dragon: 'slots-dragon',
  empire: 'slots-empire',
  thunder: 'slots-thunder',
  tiger: 'slots-tiger',
  cosmic: 'slots-cosmic',
};
export const SHOWCASE: Record<string, string[]> = {
  sevens: ['seven', 'wild', 'seven'],
  lanterns: ['scatter', 'ingot', 'scatter'],
  pharaoh: ['mask', 'wild', 'gem'],
  ocean: ['shark', 'wild', 'pearl'],
  goldrush: ['nugget', 'wild', 'bar'],
  dragon: ['crown', 'scatter', 'chest'],
  empire: ['diamond', 'wild', 'diamond'],
  thunder: ['hammer', 'bolt', 'horn'],
  tiger: ['idol', 'tiger', 'emerald'],
  cosmic: ['planet', 'star', 'rocket'],
};
const RIBBON: Record<string, string> = { lanterns: 'HOT', sevens: 'HOT', dragon: 'HIGH LIMIT', empire: 'HIGH LIMIT', thunder: 'HIGH LIMIT', tiger: 'HIGH LIMIT', cosmic: 'HIGH LIMIT' };

export function slotTile(m: Machine): Tile {
  return {
    key: 'slots',
    title: m.name,
    sub: m.lineBets ? `${fmt(m.lineBets[0]!)} – ${fmt(m.lineBets[m.lineBets.length - 1]!)} per line · ${LINES.length} lines` : FEATURE_TEXT[m.feature],
    bg: machineBg(m),
    unlock: SLOT_UNLOCK[m.id] ?? null,
    ribbon: RIBBON[m.id],
    data: { machine: m.id },
    art: (scene, c) => reelArt(scene, c, SHOWCASE[m.id]!.map((s) => symKey(m, s)), -70, 118),
  };
}

export interface Room {
  id: RoomId;
  title: string;
  sub: string;
  bg: string;
  games: () => Tile[];
}

export const ROOMS: Room[] = [
  {
    id: 'slots',
    title: 'Slots Room',
    sub: `${MACHINES.length} machines · progressive jackpot`,
    bg: 'room-slots',
    games: () => MACHINES.map(slotTile),
  },
  {
    id: 'poker',
    title: 'Poker Room',
    sub: "Hold'em tables, Sit & Go, video poker",
    bg: 'room-poker',
    games: () => [
      {
        key: 'pokerlobby', title: 'Poker Series', sub: 'Tournaments · Sit & Go · Cash', bg: 'room-poker', unlock: null, ribbon: 'HOT',
        art: (s, c) => cardsArt(s, c, 'Ad Ac', true),
      },
      {
        key: 'videopoker', title: 'Jacks or Better', sub: 'Classic video poker', bg: 'room-poker', unlock: null, data: { variant: 'jacks' },
        art: (s, c) => cardsArt(s, c, 'Jh Jd Ks 7c 2h', false),
      },
      {
        key: 'videopoker', title: 'Deuces Wild', sub: 'Every 2 is wild', bg: 'room-poker', unlock: null, data: { variant: 'deuces' },
        art: (s, c) => cardsArt(s, c, '2s 2h Ac Ad Ah', false),
      },
      {
        key: 'videopoker', title: 'Double Double', sub: 'Big four-of-a-kind bonuses', bg: 'room-poker', unlock: null, data: { variant: 'ddb' },
        art: (s, c) => cardsArt(s, c, 'As Ah Ad Ac 2s', false),
      },
    ],
  },
  {
    id: 'tables',
    title: 'Table Games',
    sub: 'Blackjack, roulette, baccarat and more',
    bg: 'room-tables',
    games: () => [
      {
        key: 'blackjack', title: 'Blackjack', sub: 'Up to 3 hands · side bets', bg: 'table-blackjack', bgBand: LOUNGE_BAND, unlock: null,
        art: (s, c) => cardsArt(s, c, 'As Kh', true),
      },
      {
        key: 'roulette', title: 'Roulette', sub: 'European · racetrack', bg: 'table-roulette', bgBand: LOUNGE_BAND, unlock: null,
        art: (s, c) => c.add(s.add.image(0, -70, 'roulette-rotor').setDisplaySize(250, 250)),
      },
      {
        key: 'baccarat', title: 'Baccarat', sub: 'Player · Banker · Tie', bg: 'table-baccarat', bgBand: LOUNGE_BAND, unlock: null, ribbon: 'NEW',
        art: (s, c) => cardsArt(s, c, '9h Kd', true),
      },
      {
        key: 'threecard', title: 'Three Card Poker', sub: 'Ante · Pair Plus', bg: 'table-threecard', bgBand: LOUNGE_BAND, unlock: null, ribbon: 'NEW',
        art: (s, c) => cardsArt(s, c, 'Qh Kh Ah', false),
      },
      {
        key: 'craps', title: 'Craps', sub: 'Pass line · odds · hardways', bg: 'table-craps', unlock: null, ribbon: 'NEW',
        art: (s, c) => {
          c.add(s.add.image(-60, -80, 'die-5').setDisplaySize(130, 130).setAngle(-12));
          c.add(s.add.image(70, -60, 'die-2').setDisplaySize(130, 130).setAngle(14));
        },
      },
      {
        key: 'uth', title: "Ultimate Hold'em", sub: 'Play your hand vs the dealer', bg: 'table-uth', bgBand: LOUNGE_BAND, unlock: null, ribbon: 'NEW',
        art: (s, c) => cardsArt(s, c, 'As Ks', true),
      },
      {
        key: 'war', title: 'Casino War', sub: 'High card wins', bg: 'table-war', bgBand: LOUNGE_BAND, unlock: null, ribbon: 'NEW',
        art: (s, c) => cardsArt(s, c, 'Ks Kh', true),
      },
    ],
  },
  {
    id: 'cards',
    title: 'Card Club',
    sub: 'Euchre, Hearts and Spades with three other players',
    bg: 'room-cards',
    games: () => [
      {
        key: 'cardgame', title: 'Euchre', sub: 'Partners · bowers · first to 10', bg: 'bg-felt', unlock: null, ribbon: 'NEW', data: { game: 'euchre' },
        art: (s, c) => cardsArt(s, c, 'Jh Jd Ah', false),
      },
      {
        key: 'cardgame', title: 'Hearts', sub: 'Dodge the queen · shoot the moon', bg: 'bg-felt-red', unlock: null, ribbon: 'NEW', data: { game: 'hearts' },
        art: (s, c) => cardsArt(s, c, 'Qs Ah Kh', false),
      },
      {
        key: 'cardgame', title: 'Spades', sub: 'Partners · bid · first to 250', bg: 'bg-felt', unlock: null, ribbon: 'NEW', data: { game: 'spades' },
        art: (s, c) => cardsArt(s, c, 'As Ks Qs', false),
      },
    ],
  },
];

/** One room of the casino: its games as tiles, scrolling vertically. */
export class RoomScene extends Phaser.Scene {
  private room: Room = ROOMS[0]!;
  private list!: Phaser.GameObjects.Container;
  private dragged = false;

  constructor() {
    super('room');
  }

  init(data: { room?: RoomId }): void {
    this.room = ROOMS.find((r) => r.id === data.room) ?? ROOMS[0]!;
  }

  create(): void {
    const view = frame(this);
    backdrop(this, this.room.bg);
    // darken the room so the tiles pop
    this.add.rectangle(VW / 2, (view.top + view.bottom) / 2, view.right - view.left, view.bottom - view.top, 0x0a0210, 0.35);
    coinBar(this, this.room.title, () => this.scene.start('lobby'));
    const sub = text(this, VW / 2, view.top + 255, this.room.sub, 34, '700', '#e9d6ee').setStroke('#000000', 6);

    const games = this.room.games();
    const one = games.length <= 2;
    const w = one ? 1000 : 488;
    const h = one ? 620 : 540;
    const gap = one ? 40 : 24;
    const top = view.top + 320;
    // the subtitle scrolls with the tiles, so they never run across it
    this.list = this.add.container(0, 0, [sub]);
    games.forEach((t, i) => {
      const col = one ? 0 : i % 2;
      const row = one ? i : Math.floor(i / 2);
      const x = one ? VW / 2 : 40 + w / 2 + col * (w + gap);
      gameTile(this, this.list, t, x, top + h / 2 + row * (h + gap), w, h, i, () => this.dragged);
    });
    const rows = one ? games.length : Math.ceil(games.length / 2);
    const contentH = rows * h + (rows - 1) * gap + 60;
    const minY = Math.min(0, view.bottom - top - contentH);
    this.coverTop();
    this.scroller(minY);
    (globalThis as Record<string, unknown>).__room = {
      id: this.room.id,
      top,
      tile: { w, h, gap, cols: one ? 1 : 2 },
      scrollTo: (y: number) => (this.list.y = Phaser.Math.Clamp(y, minY, 0)),
      listY: () => this.list.y,
    };
  }

  /**
   * Redraws the room behind the top bar, above the tiles: they scroll away under
   * the bar instead of showing through it, and cannot be tapped there.
   */
  private coverTop(): void {
    const view = frame(this);
    const y1 = view.top + 200;
    backdrop(this, this.room.bg, { y0: view.top, y1 }).setDepth(40);
    this.add.rectangle(VW / 2, view.top + 100, view.right - view.left, 200, 0x0a0210, 0.35).setDepth(41).setInteractive();
  }

  /** Vertical drag with momentum. */
  private scroller(minY: number): void {
    let startY = 0;
    let start = 0;
    let down = false;
    let lastY = 0;
    let lastT = 0;
    let vel = 0;
    let glide: Phaser.Tweens.Tween | null = null;
    this.input.on('pointerdown', (p: Phaser.Input.Pointer) => {
      if (p.y < 200) return; // the top bar
      down = true;
      this.dragged = false;
      glide?.stop();
      startY = lastY = p.y;
      lastT = p.time;
      start = this.list.y;
      vel = 0;
    });
    this.input.on('pointermove', (p: Phaser.Input.Pointer) => {
      if (!down) return;
      const dy = p.y - startY;
      if (Math.abs(dy) > 14) this.dragged = true;
      if (!this.dragged) return;
      let y = start + dy;
      if (y > 0) y *= 0.35;
      if (y < minY) y = minY + (y - minY) * 0.35;
      this.list.y = y;
      vel = (p.y - lastY) / Math.max(1, p.time - lastT);
      lastY = p.y;
      lastT = p.time;
    });
    this.input.on('pointerup', () => {
      if (!down) return;
      down = false;
      glide = this.tweens.add({ targets: this.list, y: Phaser.Math.Clamp(this.list.y + vel * 380, minY, 0), duration: 520, ease: 'Cubic.easeOut' });
      this.time.delayedCall(0, () => (this.dragged = false));
    });
  }
}

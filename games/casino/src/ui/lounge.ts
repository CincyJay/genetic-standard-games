import Phaser from 'phaser';
import { DISPLAY_FONT, GOLD, THEME, fmt } from '../services.ts';
import { VW, dashedRect, frame, makeButton, padHit, text } from './common.ts';
import { Dealer } from './dealer.ts';
import type { BetBoard } from './tablekit.ts';

/**
 * The layout the lounge tables share: a large dealer behind a curved felt, the
 * chips and buttons on the ledge below, and the result where the buttons were.
 */

export const RED_BUTTON = 0xd4364e;
export const GREEN_BUTTON = 0x2fc27a;
export const PURPLE_BUTTON = 0x6b2fb3;

/** How much of a tall phone's extra height there is to spread the controls into. */
export function extraHeight(scene: Phaser.Scene): number {
  return Math.max(0, Math.min(180, frame(scene).bottom - 1920));
}

/**
 * The dealer seated behind the table, the portrait's lower edge at `foot`; short
 * screens get a smaller one that stays under the top bar. A long reply opens
 * wide at `replyTop`, which each table puts clear of its cards.
 */
export function heroDealer(scene: Phaser.Scene, game: string, replyTop: number, foot = 396, largest = 360): Dealer {
  const size = Phaser.Math.Clamp(foot - (frame(scene).top + 200), 180, largest);
  const dealer = new Dealer(scene, game as ConstructorParameters<typeof Dealer>[1], VW / 2, foot - size / 2, false, false, size);
  dealer.underTop = replyTop;
  scene.time.delayedCall(600, () => dealer.greet());
  return dealer;
}

/** Dashed places on the felt, each [x, y, width, height] about its centre, where cards will land. */
export function cardPlaces(g: Phaser.GameObjects.Graphics, places: [number, number, number, number][]): void {
  g.clear().lineStyle(3, 0xe9c86a, 0.35);
  for (const [x, y, w, h] of places) dashedRect(g, x, y, w, h, 16);
}

export interface Choice {
  label: string;
  fn: () => void;
}

/** The controls under a table. Each call replaces what was there. */
export class LoungeControls {
  private items: Phaser.GameObjects.GameObject[] = [];
  private dealText: Phaser.GameObjects.Text | null = null;
  private readonly scene: Phaser.Scene;

  constructor(scene: Phaser.Scene) {
    this.scene = scene;
  }

  clear(): void {
    this.items.forEach((o) => o.destroy());
    this.items = [];
    this.dealText = null;
  }

  button(x: number, y: number, w: number, h: number, size: number, label: string, fn: () => void, color?: number): Phaser.GameObjects.Container {
    const c = makeButton(this.scene, x, y, label, fn, { width: w, height: h, fontSize: size, color, textColor: color === undefined ? undefined : '#ffffff', theme: THEME });
    this.items.push(c);
    return c;
  }

  /** The chip rack with Clear, Rebet (once there is a bet to repeat) and Deal. */
  betting(board: BetBoard, deal: () => void, rebet: () => void = () => board.rebet()): void {
    this.clear();
    const extra = extraHeight(this.scene);
    board.showPicker(1690 + extra * 0.8);
    const y = 1850 + extra * 0.97;
    const h = 130;
    const again = Object.keys(board.last).length > 0;
    padHit(this.button(160, y, 240, h, 40, 'Clear', () => board.clear(), PURPLE_BUTTON), 250, h);
    if (again) padHit(this.button(425, y, 240, h, 40, 'Rebet', rebet, PURPLE_BUTTON), 250, h);
    // without a last bet to repeat, Deal takes Rebet's room
    const button = this.button(again ? 815 : 680, y, again ? 480 : 750, h, 52, 'Deal', deal);
    this.dealText = button.list[1] as Phaser.GameObjects.Text;
    this.total(board.total);
  }

  /** Shows the stake on the Deal button. */
  total(amount: number): void {
    this.dealText?.setText(amount ? `Deal · ${fmt(amount)}` : 'Deal');
  }

  /** Two large choices (the cautious one left), with a line saying what is being asked. */
  pair(left: Choice, right: Choice, prompt: string): void {
    this.clear();
    const extra = extraHeight(this.scene);
    const y = 1765 + extra * 0.95;
    this.prompt(y - 105, prompt);
    this.button(290, y, 460, 160, 56, left.label, left.fn, RED_BUTTON);
    this.button(790, y, 460, 160, 48, right.label, right.fn, GREEN_BUTTON);
  }

  /** A line above the buttons; short screens have no room for it under the bet circles. */
  prompt(y: number, message: string): void {
    if (extraHeight(this.scene) >= 100) this.items.push(text(this.scene, VW / 2, y, message, 32, '800', '#e4dcf0').setDepth(8));
  }

  /** The outcome takes the buttons' place, so it covers no cards. `net` is what the round won or lost. */
  result(title: string, color: string, net: number, why = ''): void {
    this.clear();
    const y = 1710 + extraHeight(this.scene) * 0.9;
    const amount = net > 0 ? `+${fmt(net)}` : net < 0 ? `-${fmt(-net)}` : 'Stake returned';
    const heading = text(this.scene, VW / 2, y, title, 92, '900', color, DISPLAY_FONT).setDepth(30);
    if (heading.width > VW - 60) heading.setScale((VW - 60) / heading.width);
    this.items.push(
      heading,
      text(this.scene, VW / 2, y + 100, amount, 60, '900', net > 0 ? GOLD : '#ffffff').setDepth(30),
      text(this.scene, VW / 2, y + 175, why, 32, '800', '#cfc2dc').setDepth(30),
    );
  }
}

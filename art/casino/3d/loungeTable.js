// The card tables as the player sees them (1080x2340, game y = image y - 210): a dim
// lounge where the dealer sits, a half-moon of felt with a wood and gold edge, the house
// rules printed along a curve, a padded rail and a dark ledge for the controls. The
// dealer, cards, chips and buttons are drawn by the game on top.
const W = 1080;
const H = 2340;

export async function loadTableFont() {
  const face = new FontFace('TablePlayfair', 'url(/node_modules/@fontsource/playfair-display/files/playfair-display-latin-900-normal.woff2)', { weight: '900' });
  document.fonts.add(await face.load());
}

const BLACKJACK = {
  lounge: ['#5a1830', '#260a1a', '#0b0409'],
  lamps: [[90, 330, 70], [210, 480, 34], [960, 300, 56], [860, 500, 42], [1030, 470, 26], [300, 270, 22], [790, 270, 18]],
  felt: ['#13805a', '#0a5a42', '#042e24'],
  // the felt's far corners and the top of its curve; the same for the player's side
  top: 790,
  topCurve: 500,
  rail: 1760,
  railCurve: 1940,
  edge: [46, 14, 25],
  ledge: 1900,
  arcY: 140,
  prints: [
    { text: 'BLACKJACK PAYS 3 TO 2', r: 1070, size: 58, color: 'rgba(240,208,122,0.92)', spacing: 3 },
    { text: 'Dealer stands on all 17s', r: 1140, size: 32, color: 'rgba(255,240,205,0.55)', spacing: 2 },
  ],
  line: 1180,
};

// five community cards sit above the lettering, so it runs lower and flatter
const UTH = {
  lounge: ['#2a2560', '#14102e', '#06040e'],
  lamps: [[90, 320, 70], [220, 470, 34], [970, 290, 56], [850, 480, 42], [1030, 450, 26], [300, 260, 22], [790, 260, 18]],
  felt: ['#1b55b8', '#0e3584', '#061a46'],
  top: 740,
  topCurve: 500,
  rail: 1790,
  railCurve: 1970,
  edge: [42, 13, 23],
  ledge: 1930,
  arcY: -640,
  prints: [
    { text: "ULTIMATE HOLD'EM", r: 2000, size: 60, color: 'rgba(240,208,122,0.92)', spacing: 3 },
    { text: 'Dealer opens with a pair or better', r: 2054, size: 30, color: 'rgba(235,240,255,0.6)', spacing: 2 },
  ],
};

export const renderBlackjackTable = () => render(BLACKJACK);
export const renderUthTable = () => render(UTH);
// the other card tables share Hold'em's shape; only the colours and the printing differ
const cardTable = (lounge, felt, arcY, title, rules, tint) => ({
  ...UTH,
  lounge,
  felt,
  arcY,
  prints: [
    { text: title, r: 2000, size: 60, color: 'rgba(240,208,122,0.92)', spacing: 3 },
    { text: rules, r: 2054, size: 30, color: tint, spacing: 2 },
  ],
});
const BACCARAT = cardTable(['#5a2418', '#2a100c', '#0c0504'], ['#a81428', '#74091a', '#38030c'], -850, 'BACCARAT', 'Banker pays 0.95 to 1  \u00b7  Tie pays 8 to 1', 'rgba(255,236,225,0.6)');
const THREECARD = cardTable(['#12414a', '#0a2229', '#04090c'], ['#12808c', '#0a5560', '#032a32'], -900, 'THREE CARD POKER', 'Dealer plays with Queen high or better', 'rgba(230,252,255,0.6)');
const WAR = cardTable(['#46164e', '#220b28', '#09040c'], ['#6a2186', '#47125c', '#20062c'], -900, 'CASINO WAR', 'Ties: go to war, or surrender half your bet', 'rgba(248,232,255,0.6)');

// the roulette layout covers more of the table, so its felt starts higher and has no printing
const ROULETTE = { ...UTH, lounge: ['#4a1424', '#220912', '#0a0306'], felt: ['#13805a', '#0a5a42', '#042e24'], top: 700, topCurve: 520, prints: [] };

// craps: the felt reaches up beside the dealer, where the dice land against the back wall
const CRAPS = {
  ...UTH,
  lounge: ['#4a3012', '#23160a', '#0a0603'],
  lamps: [[80, 300, 64], [200, 200, 30], [990, 280, 56], [880, 190, 30], [1040, 420, 24], [320, 150, 20], [760, 150, 18]],
  felt: ['#1c8a4c', '#0f5f34', '#052a16'],
  top: 600,
  topCurve: 380,
  prints: [],
};

export const renderRouletteTable = () => render(ROULETTE);
export const renderCrapsTable = () => render(CRAPS);
export const renderBaccaratTable = () => render(BACCARAT);
export const renderThreeCardTable = () => render(THREECARD);
export const renderWarTable = () => render(WAR);

function render(style) {
  const cv = document.createElement('canvas');
  cv.width = W;
  cv.height = H;
  const g = cv.getContext('2d');
  const gold = (y0, y1) => {
    const q = g.createLinearGradient(0, y0, 0, y1);
    q.addColorStop(0, '#fff0b8');
    q.addColorStop(0.5, '#e9bd52');
    q.addColorStop(1, '#8a5c12');
    return q;
  };
  const radial = (x, y, r0, r1, stops) => {
    const q = g.createRadialGradient(x, y, r0, x, y, r1);
    stops.forEach(([at, c]) => q.addColorStop(at, c));
    return q;
  };

  // the lounge behind the dealer, with soft lamps
  g.fillStyle = radial(540, 430, 40, 760, [[0, style.lounge[0]], [0.55, style.lounge[1]], [1, style.lounge[2]]]);
  g.fillRect(0, 0, W, H);
  for (const [x, y, r] of style.lamps) {
    g.fillStyle = radial(x, y, 0, r, [[0, 'rgba(255,205,120,0.55)'], [1, 'rgba(255,205,120,0)']]);
    g.fillRect(x - r, y - r, 2 * r, 2 * r);
  }

  // felt
  const felt = () => {
    g.beginPath();
    g.moveTo(-60, style.top);
    g.quadraticCurveTo(540, style.topCurve, 1140, style.top);
    g.lineTo(1140, style.rail);
    g.quadraticCurveTo(540, style.railCurve, -60, style.rail);
    g.closePath();
  };
  felt();
  g.fillStyle = radial(540, 1150, 60, 870, [[0, style.felt[0]], [0.65, style.felt[1]], [1, style.felt[2]]]);
  g.fill();
  g.save();
  felt();
  g.clip();
  for (let i = 0; i < 26000; i++) {
    g.fillStyle = i % 2 ? 'rgba(255,255,255,0.045)' : 'rgba(0,0,0,0.07)';
    g.fillRect((i * 733) % W, 560 + ((i * 1297) % 1340), 2, 2);
  }
  g.restore();

  // wood and gold edge on the dealer's side
  const edge = (dy, width, paint) => {
    g.beginPath();
    g.moveTo(-60, style.top + dy);
    g.quadraticCurveTo(540, style.topCurve + dy, 1140, style.top + dy);
    g.lineWidth = width;
    g.strokeStyle = paint;
    g.stroke();
  };
  edge(0, style.edge[0], '#2a0f0a');
  edge(-8, style.edge[1], '#6a2c14');
  edge(style.edge[2], 6, gold(style.top - 190, style.top + 30));

  // printing along a downward curve, centred on the table
  const arcText = (t, r, size, color, spacing) => {
    g.font = `900 ${size}px TablePlayfair`;
    g.fillStyle = color;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    const widths = [...t].map((ch) => g.measureText(ch).width + spacing);
    let a = Math.PI / 2 + widths.reduce((s, w) => s + w, 0) / r / 2;
    [...t].forEach((ch, i) => {
      a -= widths[i] / r / 2;
      g.save();
      g.translate(540 + Math.cos(a) * r, style.arcY + Math.sin(a) * r);
      g.rotate(a - Math.PI / 2);
      g.fillText(ch, 0, 0);
      g.restore();
      a -= widths[i] / r / 2;
    });
  };
  for (const p of style.prints) arcText(p.text, p.r, p.size, p.color, p.spacing);
  if (style.line) {
    g.lineWidth = 4;
    g.strokeStyle = 'rgba(233,200,106,0.45)';
    g.beginPath();
    g.arc(540, style.arcY, style.line, Math.PI * 0.36, Math.PI * 0.64);
    g.stroke();
  }

  // padded rail on the player's side
  const rail = (dy, width, paint) => {
    g.beginPath();
    g.moveTo(-60, style.rail + dy);
    g.quadraticCurveTo(540, style.railCurve + dy, 1140, style.rail + dy);
    g.lineWidth = width;
    g.strokeStyle = paint;
    g.stroke();
  };
  g.shadowColor = 'rgba(0,0,0,0.6)';
  g.shadowBlur = 30;
  g.shadowOffsetY = 14;
  rail(40, 90, '#160c14');
  g.shadowColor = 'transparent';
  rail(22, 16, 'rgba(255,255,255,0.07)');
  rail(-6, 6, gold(style.rail - 10, style.railCurve + 10));

  // the ledge under the controls
  const q = g.createLinearGradient(0, style.ledge, 0, H);
  q.addColorStop(0, 'rgba(12,5,12,0)');
  q.addColorStop(0.2, '#0c050c');
  q.addColorStop(1, '#0c050c');
  g.fillStyle = q;
  g.fillRect(0, style.ledge + 20, W, H - style.ledge - 20);

  return cv.toDataURL('image/jpeg', 0.9);
}

// The blackjack table as the player sees it (1080x2340, game y = image y - 210): a dim
// lounge where the dealer sits, a half-moon of felt with a wood and gold edge, the house
// rules printed along a curve, a padded rail and a dark ledge for the controls. The
// dealer, cards, chips and buttons are drawn by the game on top.
const W = 1080;
const H = 2340;

export async function loadTableFont() {
  const face = new FontFace('TablePlayfair', 'url(/node_modules/@fontsource/playfair-display/files/playfair-display-latin-900-normal.woff2)', { weight: '900' });
  document.fonts.add(await face.load());
}

export function renderBlackjackTable() {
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
  g.fillStyle = radial(540, 430, 40, 760, [[0, '#5a1830'], [0.55, '#260a1a'], [1, '#0b0409']]);
  g.fillRect(0, 0, W, H);
  for (const [x, y, r] of [[90, 330, 70], [210, 480, 34], [960, 300, 56], [860, 500, 42], [1030, 470, 26], [300, 270, 22], [790, 270, 18]]) {
    g.fillStyle = radial(x, y, 0, r, [[0, 'rgba(255,205,120,0.55)'], [1, 'rgba(255,205,120,0)']]);
    g.fillRect(x - r, y - r, 2 * r, 2 * r);
  }

  // felt
  const felt = () => {
    g.beginPath();
    g.moveTo(-60, 790);
    g.quadraticCurveTo(540, 500, 1140, 790);
    g.lineTo(1140, 1760);
    g.quadraticCurveTo(540, 1940, -60, 1760);
    g.closePath();
  };
  felt();
  g.fillStyle = radial(540, 1150, 60, 850, [[0, '#13805a'], [0.65, '#0a5a42'], [1, '#042e24']]);
  g.fill();
  g.save();
  felt();
  g.clip();
  for (let i = 0; i < 26000; i++) {
    g.fillStyle = i % 2 ? 'rgba(255,255,255,0.045)' : 'rgba(0,0,0,0.07)';
    g.fillRect((i * 733) % W, 560 + ((i * 1297) % 1300), 2, 2);
  }
  g.restore();

  // wood and gold edge on the dealer's side
  const edge = (dy, width, style) => {
    g.beginPath();
    g.moveTo(-60, 790 + dy);
    g.quadraticCurveTo(540, 500 + dy, 1140, 790 + dy);
    g.lineWidth = width;
    g.strokeStyle = style;
    g.stroke();
  };
  edge(0, 46, '#2a0f0a');
  edge(-8, 14, '#6a2c14');
  edge(25, 6, gold(600, 820));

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
      g.translate(540 + Math.cos(a) * r, 140 + Math.sin(a) * r);
      g.rotate(a - Math.PI / 2);
      g.fillText(ch, 0, 0);
      g.restore();
      a -= widths[i] / r / 2;
    });
  };
  arcText('BLACKJACK PAYS 3 TO 2', 1070, 58, 'rgba(240,208,122,0.92)', 3);
  arcText('Dealer stands on all 17s', 1140, 32, 'rgba(255,240,205,0.55)', 2);
  g.lineWidth = 4;
  g.strokeStyle = 'rgba(233,200,106,0.45)';
  g.beginPath();
  g.arc(540, 140, 1180, Math.PI * 0.36, Math.PI * 0.64);
  g.stroke();

  // padded rail on the player's side
  const rail = (dy, width, style) => {
    g.beginPath();
    g.moveTo(-60, 1760 + dy);
    g.quadraticCurveTo(540, 1940 + dy, 1140, 1760 + dy);
    g.lineWidth = width;
    g.strokeStyle = style;
    g.stroke();
  };
  g.shadowColor = 'rgba(0,0,0,0.6)';
  g.shadowBlur = 30;
  g.shadowOffsetY = 14;
  rail(40, 90, '#160c14');
  g.shadowColor = 'transparent';
  rail(22, 16, 'rgba(255,255,255,0.07)');
  rail(-6, 6, gold(1750, 1950));

  // the ledge under the controls
  const q = g.createLinearGradient(0, 1900, 0, H);
  q.addColorStop(0, 'rgba(12,5,12,0)');
  q.addColorStop(0.2, '#0c050c');
  q.addColorStop(1, '#0c050c');
  g.fillStyle = q;
  g.fillRect(0, 1920, W, H - 1920);

  return cv.toDataURL('image/jpeg', 0.9);
}

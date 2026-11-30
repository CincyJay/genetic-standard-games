// Velvet Ace court cards: twelve illustrated, double-ended figures, each with its own
// colours, headwear, face and the thing they hold. Same 200 x 280 card as cards.py.

const SERIF = "Georgia, 'Times New Roman', serif";
const RED = '#c8102e';
const BLACK = '#1d1d22';
const GOLD = '#e2b64a';
const GOLD_DARK = '#9a7420';
const GOLD_LIGHT = '#fbe7a1';

const SUIT_PATH = {
  h: 'M50,92 C22,68 0,48 0,28 C0,12 12,0 27,0 C38,0 46,7 50,16 C54,7 62,0 73,0 C88,0 100,12 100,28 C100,48 78,68 50,92 Z',
  d: 'M50,0 L86,50 L50,100 L14,50 Z',
  s: 'M50,0 C80,26 100,44 100,62 C100,78 88,88 74,88 C64,88 56,84 53,78 C55,88 60,95 66,100 L34,100 C40,95 45,88 47,78 C44,84 36,88 26,88 C12,88 0,78 0,62 C0,44 20,26 50,0 Z',
  c: 'M50,2 C63,2 72,12 72,24 C72,32 68,38 63,42 C67,40 71,39 75,39 C88,39 98,49 98,62 C98,75 88,85 75,85 C65,85 57,80 53,72 C55,84 60,93 67,100 L33,100 C40,93 45,84 47,72 C43,80 35,85 25,85 C12,85 2,75 2,62 C2,49 12,39 25,39 C29,39 33,40 37,42 C32,38 28,32 28,24 C28,12 37,2 50,2 Z',
};

const suit = (s, x, y, size, color, extra = '') => {
  const k = size / 100;
  return `<path d="${SUIT_PATH[s]}" fill="${color}" ${extra} transform="translate(${(x - 50 * k).toFixed(1)},${(y - 50 * k).toFixed(1)}) scale(${k.toFixed(3)})"/>`;
};

/**
 * Who is on each card. robe/sleeve/trim are the clothes, bg the panel behind them,
 * hat the headwear, hold what is in their hand.
 */
const CAST = {
  Kh: { skin: '#e8b48c', hair: '#8a3b1c', robe: '#b3122e', robe2: '#7a0a1e', sleeve: '#1f3a8a', bg: ['#fff3e6', '#f6d6c2'], hat: 'royal', beard: 'full', hold: 'swordBehind', pattern: 'fleur' },
  Qh: { skin: '#f3c9a8', hair: '#a4411f', robe: '#d6466a', robe2: '#9c1f42', sleeve: '#f4e4c0', bg: ['#fff1f1', '#f7cfd6'], hat: 'tiara', hairStyle: 'long', lips: '#c0203c', hold: 'rose', pattern: 'hearts' },
  Jh: { skin: '#c58a5e', hair: '#1f140e', robe: '#c42a2a', robe2: '#7d1414', sleeve: '#efd9a8', bg: ['#fff6e8', '#f3d9b8'], hat: 'beret', feather: '#f4f1ea', beard: 'moustache', hold: 'torch', pattern: 'stripes' },
  Kd: { skin: '#8d5a3b', hair: '#18100b', robe: '#d9741a', robe2: '#9c4a0c', sleeve: '#1c2f6e', bg: ['#fff7e2', '#f7deae'], hat: 'arched', beard: 'pointed', hold: 'axe', pattern: 'diamonds' },
  Qd: { skin: '#e0ac85', hair: '#3a2416', robe: '#7b2f8f', robe2: '#4e1a5e', sleeve: '#f0a43a', bg: ['#fff5ea', '#f5dcc0'], hat: 'coronet', hairStyle: 'bun', lips: '#b4304a', hold: 'fan', pattern: 'dots' },
  Jd: { skin: '#f1cba8', hair: '#d9a441', robe: '#1d3f8a', robe2: '#11255a', sleeve: '#e58a1f', bg: ['#f4f6ff', '#d9e0f4'], hat: 'cap', feather: '#e58a1f', hold: 'key', pattern: 'chevron' },
  Ks: { skin: '#f0cdb0', hair: '#e9e6e0', robe: '#1e2a5c', robe2: '#0f1638', sleeve: '#8a1c2c', bg: ['#f3f3f8', '#d6d8e6'], hat: 'spiked', beard: 'long', hold: 'swordUp', pattern: 'spades', silver: true },
  Qs: { skin: '#6e4630', hair: '#120c0a', robe: '#4b2a7a', robe2: '#2a1548', sleeve: '#c9cbd6', bg: ['#f5f1fa', '#dcd2ea'], hat: 'tiaraTall', hairStyle: 'straight', lips: '#7a1a36', hold: 'scepter', pattern: 'lattice', silver: true },
  Js: { skin: '#d6a078', hair: '#5a3418', robe: '#2b2f38', robe2: '#15171c', sleeve: '#1f8a86', bg: ['#eef6f6', '#cfe2e2'], hat: 'helm', hold: 'spear', pattern: 'stripes', silver: true },
  Kc: { skin: '#a86c47', hair: '#3b2414', robe: '#146b45', robe2: '#0a4029', sleeve: '#b3122e', bg: ['#f2f8ec', '#d6e8c8'], hat: 'fleur', beard: 'short', hold: 'orb', pattern: 'clubs' },
  Qc: { skin: '#f6d3b8', hair: '#c4501f', robe: '#2f8a4e', robe2: '#185a30', sleeve: '#f2d98a', bg: ['#f6fbef', '#dcebc6'], hat: 'coronet', hairStyle: 'curls', lips: '#c0303a', hold: 'tulip', pattern: 'dots' },
  Jc: { skin: '#c58a5f', hair: '#2a1a10', robe: '#3c6b1e', robe2: '#22420e', sleeve: '#9c4a1c', bg: ['#f8f6ea', '#e6dfbf'], hat: 'hood', beard: 'stubble', hold: 'bow', pattern: 'chevron' },
};

const shade = (hex, f) => {
  const n = parseInt(hex.slice(1), 16);
  const c = [n >> 16, (n >> 8) & 255, n & 255].map((v) => Math.round(f < 0 ? v * (1 + f) : v + (255 - v) * f));
  return `#${c.map((v) => v.toString(16).padStart(2, '0')).join('')}`;
};

// ---------- headwear (head centre 100,72; top of head about y 54) ----------
function hat(c, metal) {
  const m = metal;
  const jewel = (x, y, r, col) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${col}" stroke="${m.dark}" stroke-width="0.8"/><circle cx="${x - r * 0.35}" cy="${y - r * 0.35}" r="${r * 0.35}" fill="#fff" opacity="0.7"/>`;
  const band = (y, h = 7) => `<rect x="83" y="${y}" width="34" height="${h}" rx="2" fill="url(#metal)" stroke="${m.dark}" stroke-width="1"/>`;
  switch (c.hat) {
    case 'royal':
      return `<path d="M82,58 L80,36 L89,46 L95,30 L100,42 L105,30 L111,46 L120,36 L118,58 Z" fill="url(#metal)" stroke="${m.dark}" stroke-width="1.2"/>`
        + band(54) + jewel(80, 35, 2.2, '#c8102e') + jewel(95, 29, 2.2, '#2a5bd7') + jewel(105, 29, 2.2, '#2a5bd7') + jewel(120, 35, 2.2, '#c8102e') + jewel(100, 57.5, 2.4, '#1f8a4e');
    case 'arched':
      return `<path d="M83,56 Q83,34 100,32 Q117,34 117,56 Z" fill="${c.robe}" stroke="${m.dark}" stroke-width="1"/>`
        + `<path d="M84,55 Q86,36 100,33 M116,55 Q114,36 100,33 M100,33 L100,55" fill="none" stroke="url(#metal)" stroke-width="3"/>`
        + `<circle cx="100" cy="29" r="3.2" fill="url(#metal)" stroke="${m.dark}" stroke-width="0.8"/><path d="M100,21 L100,27 M97,23.5 L103,23.5" stroke="${m.base}" stroke-width="2"/>`
        + band(53, 8) + jewel(90, 57, 1.8, '#c8102e') + jewel(100, 57, 2.2, '#1f8a4e') + jewel(110, 57, 1.8, '#c8102e');
    case 'spiked':
      return `<path d="M82,58 L82,40 L86,48 L89,26 L93,46 L97,22 L100,44 L103,22 L107,46 L111,26 L114,48 L118,40 L118,58 Z" fill="url(#metal)" stroke="${m.dark}" stroke-width="1.1"/>`
        + band(54) + jewel(89, 26, 1.6, '#6b2fb3') + jewel(97, 22, 1.8, '#c8102e') + jewel(103, 22, 1.8, '#c8102e') + jewel(111, 26, 1.6, '#6b2fb3') + jewel(100, 57.5, 2.2, '#2a5bd7');
    case 'fleur': {
      const fl = (x) => `<path d="M${x},30 C${x - 4},36 ${x - 4},40 ${x},44 C${x + 4},40 ${x + 4},36 ${x},30 Z M${x},44 C${x - 7},38 ${x - 9},44 ${x - 5},47 M${x},44 C${x + 7},38 ${x + 9},44 ${x + 5},47" fill="url(#metal)" stroke="${m.dark}" stroke-width="1"/>`;
      return `<path d="M82,58 L82,46 L118,46 L118,58 Z" fill="url(#metal)" stroke="${m.dark}" stroke-width="1.1"/>` + fl(88) + fl(100) + fl(112)
        + band(53) + jewel(91, 56.5, 1.8, '#c8102e') + jewel(100, 56.5, 2.2, '#2a5bd7') + jewel(109, 56.5, 1.8, '#c8102e');
    }
    case 'tiara':
      return `<path d="M84,56 Q100,36 116,56 Q100,50 84,56 Z" fill="url(#metal)" stroke="${m.dark}" stroke-width="1"/>`
        + `<path d="M100,38 L103,44 L100,50 L97,44 Z" fill="#c8102e" stroke="${m.dark}" stroke-width="0.8"/>`
        + jewel(90, 49, 1.4, '#fff') + jewel(110, 49, 1.4, '#fff') + jewel(94, 44.5, 1.2, '#fff') + jewel(106, 44.5, 1.2, '#fff');
    case 'tiaraTall':
      return `<path d="M84,57 L88,44 L92,50 L96,34 L100,46 L104,34 L108,50 L112,44 L116,57 Q100,51 84,57 Z" fill="url(#metal)" stroke="${m.dark}" stroke-width="1"/>`
        + jewel(96, 34, 1.8, '#6b2fb3') + jewel(104, 34, 1.8, '#6b2fb3') + jewel(100, 50, 2.2, '#1f3a8a');
    case 'coronet':
      return `<path d="M84,56 L84,46 Q100,40 116,46 L116,56 Q100,52 84,56 Z" fill="url(#metal)" stroke="${m.dark}" stroke-width="1"/>`
        + [86, 93, 100, 107, 114].map((x, i) => `<circle cx="${x}" cy="${44 - (i === 2 ? 3 : i % 2 ? 1 : 0)}" r="2.3" fill="#fdfaf2" stroke="${m.dark}" stroke-width="0.6"/>`).join('')
        + jewel(100, 51, 2, c.sleeve === '#f2d98a' ? '#1f8a4e' : '#c8102e');
    case 'beret':
      return `<path d="M78,56 Q78,38 102,38 Q124,38 122,54 Q110,50 98,52 Q86,54 78,56 Z" fill="${c.robe2}" stroke="${shade(c.robe2, -0.4)}" stroke-width="1"/>`
        + `<path d="M108,42 Q128,22 136,30 Q124,32 112,46 Z" fill="${c.feather}" stroke="#bdb6a8" stroke-width="0.8"/><path d="M110,44 Q124,30 134,30" fill="none" stroke="#bdb6a8" stroke-width="0.8"/>`
        + `<rect x="80" y="53" width="40" height="4" rx="2" fill="url(#metal)"/>` + jewel(104, 50, 2, '#2a5bd7');
    case 'cap':
      return `<path d="M82,58 Q80,36 100,36 Q120,36 118,58 Q100,52 82,58 Z" fill="${c.robe}" stroke="${shade(c.robe, -0.4)}" stroke-width="1"/>`
        + `<path d="M80,58 Q100,50 120,58 L120,61 Q100,54 80,61 Z" fill="url(#metal)"/>`
        + `<path d="M84,44 Q70,24 64,30 Q74,34 82,50 Z" fill="${c.feather}" stroke="${shade(c.feather, -0.3)}" stroke-width="0.8"/>`;
    case 'helm':
      return `<path d="M81,62 Q79,34 100,32 Q121,34 119,62 L114,62 Q114,44 100,42 Q86,44 86,62 Z" fill="url(#metal)" stroke="${m.dark}" stroke-width="1.1"/>`
        + `<path d="M100,32 Q104,20 114,18 Q108,26 104,34 Z" fill="${c.sleeve}" stroke="${shade(c.sleeve, -0.4)}" stroke-width="0.8"/>`
        + `<path d="M100,33 L100,44" stroke="${m.dark}" stroke-width="1.2"/>`;
    case 'hood':
      return `<path d="M78,92 Q74,40 100,34 Q126,40 122,92 L116,92 Q118,52 100,50 Q82,52 84,92 Z" fill="${c.robe2}" stroke="${shade(c.robe2, -0.4)}" stroke-width="1"/>`
        + `<path d="M100,34 Q96,40 98,50" fill="none" stroke="${shade(c.robe2, -0.4)}" stroke-width="1"/>`;
    default:
      return '';
  }
}

// ---------- hair drawn behind the head ----------
function hairBack(c) {
  const h = c.hair;
  switch (c.hairStyle) {
    case 'long':
      return `<path d="M84,60 Q72,80 76,102 Q72,114 64,122 Q82,122 92,102 L108,102 Q118,122 136,122 Q128,114 124,102 Q128,80 116,60 Z" fill="${h}" stroke="${shade(h, -0.3)}" stroke-width="0.8"/><path d="M80,80 Q78,98 70,116 M120,80 Q122,98 130,116" fill="none" stroke="${shade(h, 0.25)}" stroke-width="1"/>`;
    case 'straight':
      return `<path d="M83,58 L80,110 L92,104 L92,90 L108,90 L108,104 L120,110 L117,58 Z" fill="${h}"/>`;
    case 'curls':
      return [[82, 70], [79, 82], [80, 94], [84, 104], [118, 70], [121, 82], [120, 94], [116, 104]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="6.5" fill="${h}"/>`).join('');
    case 'bun':
      return `<circle cx="100" cy="47" r="9" fill="${h}"/>`;
    default:
      return '';
  }
}

// ---------- the face ----------
function head(c, queen, jack) {
  const sk = c.skin;
  const dark = shade(sk, -0.35);
  let s = `<rect x="94" y="84" width="12" height="12" fill="${shade(sk, -0.12)}"/>`;
  s += `<ellipse cx="100" cy="72" rx="${queen ? 13.5 : 14.5}" ry="17" fill="url(#skin)" stroke="${dark}" stroke-width="1"/>`;
  // ears
  if (c.hat !== 'hood' && c.hairStyle !== 'long' && c.hairStyle !== 'straight') s += `<ellipse cx="85.5" cy="73" rx="2.6" ry="4" fill="${sk}" stroke="${dark}" stroke-width="0.8"/><ellipse cx="114.5" cy="73" rx="2.6" ry="4" fill="${sk}" stroke="${dark}" stroke-width="0.8"/>`;
  // hair on the forehead
  const fringe = {
    long: `<path d="M86,64 Q90,52 100,54 Q110,52 114,64 Q108,58 100,60 Q92,58 86,64 Z"/>`,
    straight: `<path d="M86,66 L86,56 L114,56 L114,66 Q108,60 100,61 Q92,60 86,66 Z"/>`,
    curls: `<path d="M86,64 Q84,52 94,52 Q100,48 106,52 Q116,52 114,64 Q110,58 104,60 Q100,56 96,60 Q90,58 86,64 Z"/>`,
    bun: `<path d="M86,64 Q88,52 100,53 Q112,52 114,64 Q106,57 100,58 Q94,57 86,64 Z"/>`,
  }[c.hairStyle] ?? (c.hat === 'hood' || c.hat === 'helm' ? '' : `<path d="M86,64 Q86,54 100,55 Q114,54 114,64 Q107,59 100,60 Q93,59 86,64 Z"/><path d="M85.5,62 L84,76 L87,76 Z M114.5,62 L116,76 L113,76 Z"/>`);
  s += `<g fill="${c.hair}">${fringe}</g>`;
  // brows, eyes, nose
  const browCol = c.hair === '#e9e6e0' ? '#9a9a9a' : shade(c.hair, -0.2);
  s += `<path d="M90,${queen ? 66 : 65.5} Q94,${queen ? 63.5 : 64} 97.5,65.5 M102.5,65.5 Q106,${queen ? 63.5 : 64} 110,${queen ? 66 : 65.5}" fill="none" stroke="${browCol}" stroke-width="${queen ? 1.1 : 1.8}" stroke-linecap="round"/>`;
  for (const x of [94, 106]) {
    s += `<path d="M${x - 4},70.2 Q${x},66.4 ${x + 4},70.2 Q${x},73.2 ${x - 4},70.2 Z" fill="#fffdf6" stroke="${dark}" stroke-width="0.6"/>`;
    s += `<circle cx="${x}" cy="70" r="1.9" fill="${c.eyes ?? '#4a3020'}"/><circle cx="${x}" cy="70" r="0.9" fill="#120a06"/><circle cx="${x + 0.7}" cy="69.3" r="0.6" fill="#fff"/>`;
    s += `<path d="M${x - 4.2},70 Q${x},65.8 ${x + 4.2},70" fill="none" stroke="#2a1a12" stroke-width="${queen ? 1.3 : 1}" stroke-linecap="round"/>`;
    if (queen) s += `<path d="M${x - 3.6},68.8 Q${x},65.8 ${x + 3.6},68.8" fill="none" stroke="${shade(c.robe, 0.2)}" stroke-width="1.4" opacity="0.45"/>`;
  }
  s += `<path d="M101,71 Q102,75 101.4,77.6" fill="none" stroke="${dark}" stroke-width="0.7" opacity="0.6" stroke-linecap="round"/><path d="M97.6,78 Q100,79.8 102.4,78" fill="none" stroke="${dark}" stroke-width="1" stroke-linecap="round"/>`;
  s += `<circle cx="92" cy="77" r="3" fill="#e0607a" opacity="${queen ? 0.28 : 0.14}"/><circle cx="108" cy="77" r="3" fill="#e0607a" opacity="${queen ? 0.28 : 0.14}"/>`;
  // mouth
  if (queen) s += `<path d="M95.6,82.6 Q100,80.6 104.4,82.6 Q100,85.8 95.6,82.6 Z" fill="${c.lips}"/><path d="M95.6,82.6 Q100,83.4 104.4,82.6" fill="none" stroke="${shade(c.lips, -0.4)}" stroke-width="0.6"/>`;
  else s += `<path d="M96,83 Q100,84.6 104,83" fill="none" stroke="${shade(sk, -0.5)}" stroke-width="1.1" stroke-linecap="round"/>`;
  // facial hair
  const fh = c.hair;
  const fhStroke = shade(fh, fh === '#e9e6e0' ? -0.25 : -0.3);
  switch (c.beard) {
    case 'full':
      s += `<path d="M86,74 Q86,96 100,100 Q114,96 114,74 Q112,86 104,84 Q100,86 96,84 Q88,86 86,74 Z" fill="${fh}" stroke="${fhStroke}" stroke-width="0.6"/>`
        + `<path d="M92,82 Q100,78 108,82 Q104,84 100,82.6 Q96,84 92,82 Z" fill="${fh}"/>`
        + [[92, 92], [100, 96], [108, 92], [96, 89], [104, 89]].map(([x, y]) => `<path d="M${x - 2},${y} q2,-2 4,0" fill="none" stroke="${fhStroke}" stroke-width="0.6"/>`).join('');
      break;
    case 'pointed':
      s += `<path d="M90,82 Q100,86 110,82 Q108,90 100,104 Q92,90 90,82 Z" fill="${fh}"/><path d="M90,81 Q95,78 100,80.4 Q105,78 110,81 Q114,79 116,76 Q112,84 104,82.6 Q100,83 96,82.6 Q88,84 84,76 Q86,79 90,81 Z" fill="${fh}"/>`;
      break;
    case 'long':
      s += `<path d="M85,72 Q84,96 92,112 Q100,122 108,112 Q116,96 115,72 Q112,86 104,84 Q100,86 96,84 Q88,86 85,72 Z" fill="${fh}" stroke="${fhStroke}" stroke-width="0.6"/>`
        + `<path d="M91,82 Q100,77 109,82 Q104,84.6 100,83 Q96,84.6 91,82 Z" fill="${fh}" stroke="${fhStroke}" stroke-width="0.5"/>`
        + `<path d="M96,90 Q97,102 99,112 M104,90 Q103,102 101,112 M92,94 Q93,104 95,110 M108,94 Q107,104 105,110" fill="none" stroke="${fhStroke}" stroke-width="0.6"/>`;
      break;
    case 'short':
      s += `<path d="M86,76 Q87,94 100,96 Q113,94 114,76 Q111,87 104,85 Q100,86.4 96,85 Q89,87 86,76 Z" fill="${fh}"/><path d="M92,82 Q100,78.5 108,82 Q104,84 100,82.8 Q96,84 92,82 Z" fill="${fh}"/>`;
      break;
    case 'moustache':
      s += `<path d="M93,82 Q100,78.6 107,82 Q109,83 110,81 Q108,86 104,83.6 Q100,83 96,83.6 Q92,86 90,81 Q91,83 93,82 Z" fill="${fh}"/>`;
      break;
    case 'stubble':
      s += `<path d="M87,78 Q89,94 100,96 Q111,94 113,78 Q110,88 100,88 Q90,88 87,78 Z" fill="${fh}" opacity="0.35"/>`;
      break;
    default:
      if (jack) s += '';
  }
  return s;
}

// ---------- body: robe, collar, sleeves (shoulders at y 100) ----------
function body(c, rank, metal) {
  let s = '';
  // robe
  s += `<path d="M49,141 L49,118 Q49,103 64,99 L90,93 L110,93 L136,99 Q151,103 151,118 L151,141 Z" fill="url(#robe)" stroke="${shade(c.robe2, -0.4)}" stroke-width="1.2"/>`;
  // patterned front panel
  s += `<path d="M88,95 L112,95 L118,141 L82,141 Z" fill="url(#pat)" stroke="${metal.dark}" stroke-width="0.8"/>`;
  s += `<path d="M88,95 L82,141 M112,95 L118,141" stroke="url(#metal)" stroke-width="2.4"/>`;
  // sleeves
  s += `<path d="M49,141 L49,118 Q49,104 62,100 Q72,112 71,141 Z" fill="${c.sleeve}" stroke="${shade(c.sleeve, -0.35)}" stroke-width="1"/>`;
  s += `<path d="M151,141 L151,118 Q151,104 138,100 Q128,112 129,141 Z" fill="${c.sleeve}" stroke="${shade(c.sleeve, -0.35)}" stroke-width="1"/>`;
  s += `<path d="M52,114 Q60,110 68,116 M52,126 Q60,122 70,128 M148,114 Q140,110 132,116 M148,126 Q140,122 130,128" fill="none" stroke="${shade(c.sleeve, -0.3)}" stroke-width="0.8"/>`;
  if (rank === 'J') {
    const slash = (x) => `<path d="M${x},106 Q${x - 2},124 ${x},141" fill="none" stroke="${c.robe}" stroke-width="2.4" opacity="0.85"/>`;
    s += [55, 62, 138, 145].map(slash).join('');
  }
  // shoulder pieces
  s += `<path d="M58,101 Q66,96 76,98 Q70,106 60,108 Z M142,101 Q134,96 124,98 Q130,106 140,108 Z" fill="url(#metal)" stroke="${metal.dark}" stroke-width="0.7"/>`;
  // collar
  if (rank === 'K' || rank === 'Q') {
    // ermine
    s += `<path d="M76,99 Q88,108 100,106 Q112,108 124,99 Q116,94 108,93 L92,93 Q84,94 76,99 Z" fill="#fbf8f0" stroke="#cfc6b2" stroke-width="0.8"/>`;
    s += [[84, 99], [92, 102], [100, 101], [108, 102], [116, 99]].map(([x, y]) => `<path d="M${x},${y - 2} L${x + 1.2},${y + 1} L${x},${y + 2.6} L${x - 1.2},${y + 1} Z" fill="#1d1d22"/>`).join('');
  } else {
    s += `<path d="M84,96 Q92,104 100,99 Q108,104 116,96 Q108,92 100,94 Q92,92 84,96 Z" fill="${c.sleeve}" stroke="${shade(c.sleeve, -0.35)}" stroke-width="0.8"/>`;
  }
  // necklace / chain
  s += `<path d="M86,104 Q100,122 114,104" fill="none" stroke="url(#metal)" stroke-width="1.6" stroke-dasharray="2.4 1.2"/>`;
  s += `<circle cx="100" cy="114" r="3.4" fill="url(#metal)" stroke="${metal.dark}" stroke-width="0.6"/>`;
  return s;
}

function arch(c, metal) {
  const rays = Array.from({ length: 13 }, (_, i) => {
    const a = Math.PI * (i / 12);
    return `<path d="M100,84 L${(100 - Math.cos(a) * 60).toFixed(1)},${(84 - Math.sin(a) * 60).toFixed(1)}" stroke="${metal.base}" stroke-width="1.2" opacity="0.35"/>`;
  }).join('');
  return `<path d="M60,141 L60,74 A40,40 0 0 1 140,74 L140,141 Z" fill="${shade(c.bg[1], -0.08)}" stroke="url(#metal)" stroke-width="1.8"/>`
    + `<g clip-path="url(#archclip)">${rays}</g>`
    + `<path d="M65,141 L65,75 A35,35 0 0 1 135,75 L135,141" fill="none" stroke="${metal.dark}" stroke-width="0.6" opacity="0.6"/>`;
}

const hand = (c, x, y) => `<ellipse cx="${x}" cy="${y}" rx="4.6" ry="4" fill="${c.skin}" stroke="${shade(c.skin, -0.35)}" stroke-width="0.8"/>`;

// ---------- what they hold ----------
function prop(c, metal) {
  const m = metal;
  switch (c.hold) {
    case 'swordBehind':
      return {
        back: `<path d="M68,34 L74,30 L134,126 L128,130 Z" fill="url(#blade)" stroke="#6d7280" stroke-width="0.8"/><path d="M71,32 L131,128" stroke="#ffffff" stroke-width="0.8" opacity="0.7"/>`,
        front: `<path d="M124,124.5 L137.5,114.8" stroke="url(#metal)" stroke-width="3.6" stroke-linecap="round"/><path d="M131,120 L137,128.4" stroke="#5a2a14" stroke-width="4.4" stroke-linecap="round"/>` + hand(c, 133.6, 124) + `<circle cx="138.4" cy="130.4" r="2.8" fill="url(#metal)" stroke="${m.dark}" stroke-width="0.6"/>`,
      };
    case 'swordUp':
      return {
        back: `<path d="M126,30 L131,24 L136,30 L136,114 L126,114 Z" fill="url(#blade)" stroke="#6d7280" stroke-width="0.8"/><path d="M131,28 L131,112" stroke="#fff" stroke-width="0.8" opacity="0.7"/>`,
        front: `<path d="M122,113 Q131,109 140,113 L140,116.6 Q131,113 122,116.6 Z" fill="url(#metal)" stroke="${m.dark}" stroke-width="0.6"/><rect x="128.4" y="116" width="5.2" height="15" rx="1.5" fill="#3a1a10"/>` + hand(c, 131, 124) + `<circle cx="131" cy="134" r="3" fill="url(#metal)"/>`,
      };
    case 'axe':
      return {
        back: `<rect x="128" y="38" width="5" height="96" rx="2" fill="#6a3e1e" stroke="#3a1f0c" stroke-width="0.8"/>`
          + `<path d="M133,42 Q150,40 152,58 Q150,72 133,66 Z" fill="url(#blade)" stroke="#5c616d" stroke-width="0.9"/><path d="M128,46 Q120,50 122,58 L128,60 Z" fill="url(#blade)" stroke="#5c616d" stroke-width="0.8"/>`,
        front: hand(c, 130.5, 118),
      };
    case 'scepter':
      return {
        back: `<rect x="128.5" y="40" width="4" height="92" rx="2" fill="url(#metal)" stroke="${m.dark}" stroke-width="0.6"/>`
          + `<circle cx="130.5" cy="36" r="6" fill="#6b2fb3" stroke="${m.dark}" stroke-width="1"/><circle cx="128.6" cy="34" r="2" fill="#fff" opacity="0.6"/>`
          + `<path d="M124,44 L137,44 L134,48 L127,48 Z" fill="url(#metal)"/>`,
        front: hand(c, 130.5, 116),
      };
    case 'spear':
      return {
        back: `<rect x="129" y="36" width="4" height="100" fill="#6a3e1e"/><path d="M131,16 L137,34 L131,40 L125,34 Z" fill="url(#blade)" stroke="#5c616d" stroke-width="0.8"/>`
          + `<path d="M125,40 L137,40" stroke="url(#metal)" stroke-width="3"/><path d="M133,44 Q142,48 140,58 Q136,52 133,52 Z" fill="${c.sleeve}"/>`,
        front: hand(c, 131, 120),
      };
    case 'orb':
      return {
        back: '',
        front: `<circle cx="124" cy="120" r="10" fill="url(#metal)" stroke="${m.dark}" stroke-width="1"/><path d="M114,120 L134,120 M124,110 L124,130" stroke="${m.dark}" stroke-width="1"/>`
          + `<path d="M124,104 L124,110 M121,106.5 L127,106.5" stroke="${m.base}" stroke-width="2"/><circle cx="120" cy="116" r="2.6" fill="#fff" opacity="0.55"/>` + hand(c, 124, 132),
      };
    case 'rose':
      return {
        back: `<path d="M126,128 Q128,90 132,56" fill="none" stroke="#2f6b2a" stroke-width="2.2"/><path d="M128,92 Q118,84 116,90 Q122,94 128,92 Z M131,76 Q140,68 142,74 Q136,78 131,76 Z" fill="#3f8a34"/>`
          + `<path d="M124,50 Q124,58 132,59 Q140,58 140,50 Q136,53 132,52 Q128,53 124,50 Z" fill="#a50d26"/>`
          + `<circle cx="132" cy="49" r="7.4" fill="#d01432"/><path d="M126.5,50 Q127,43 132,42.5 Q137,43 137.5,50 Q135,46 132,46.5 Q129,46 126.5,50 Z" fill="#e8304d"/>`
          + `<path d="M129,50 Q130,47 132.4,47.4 Q134.6,48 134,50.4 Q132.6,49 131.4,50.6" fill="none" stroke="#7a0a1e" stroke-width="1.1" stroke-linecap="round"/>`,
        front: hand(c, 126, 124),
      };
    case 'tulip':
      return {
        back: `<path d="M126,128 Q128,92 130,60" fill="none" stroke="#2f6b2a" stroke-width="2.2"/><path d="M128,98 Q116,90 114,96 Q122,102 128,98 Z" fill="#3f8a34"/>`
          + `<path d="M122,48 Q124,64 130,64 Q136,64 138,48 L134,54 L130,44 L126,54 Z" fill="#f0a43a" stroke="#b86a10" stroke-width="0.8"/>`,
        front: hand(c, 126, 124),
      };
    case 'fan':
      return {
        back: '',
        front: `<path d="M124,128 L104,96 Q124,84 146,98 Z" fill="${c.sleeve}" stroke="${shade(c.sleeve, -0.4)}" stroke-width="1"/>`
          + [0, 1, 2, 3, 4].map((i) => { const x = 104 + i * 10.5; const y = 96 - Math.sin((i / 4) * Math.PI) * 8 + (i === 4 ? 2 : 0); return `<path d="M124,128 L${x.toFixed(1)},${y.toFixed(1)}" stroke="${shade(c.sleeve, -0.45)}" stroke-width="0.7"/>`; }).join('')
          + `<path d="M106,97 Q124,88 144,99" fill="none" stroke="url(#metal)" stroke-width="2"/>` + hand(c, 124, 128),
      };
    case 'torch':
      return {
        back: `<path d="M128,62 L134,62 L132,132 L130,132 Z" fill="#6a3e1e" stroke="#3a1f0c" stroke-width="0.6"/><rect x="126" y="58" width="10" height="6" rx="1" fill="url(#metal)"/>`
          + `<path d="M131,30 Q140,44 136,54 Q134,60 131,60 Q124,58 125,50 Q126,42 131,30 Z" fill="#f08a1a"/><path d="M131,40 Q136,48 134,54 Q131,58 128,54 Q127,48 131,40 Z" fill="#ffd84a"/>`,
        front: hand(c, 131, 118),
      };
    case 'key':
      return {
        back: '',
        front: `<path d="M124,96 L124,128" stroke="url(#metal)" stroke-width="3.4"/><circle cx="124" cy="90" r="6" fill="none" stroke="url(#metal)" stroke-width="3"/><path d="M124,120 L130,120 M124,126 L131,126" stroke="url(#metal)" stroke-width="3"/>` + hand(c, 122, 110),
      };
    case 'bow':
      return {
        back: `<path d="M136,30 Q112,80 136,132" fill="none" stroke="#7a4a1c" stroke-width="3"/><path d="M136,30 L136,132" stroke="#e9e2cc" stroke-width="0.8"/>`
          + `<path d="M140,36 L120,128" stroke="#6a3e1e" stroke-width="1.6"/><path d="M140,36 L137,28 L144,32 Z" fill="url(#blade)"/><path d="M122,120 L116,124 M122,124 L117,130" stroke="#c42a2a" stroke-width="2"/>`,
        front: hand(c, 128, 86 + 26),
      };
    default:
      return { back: '', front: '' };
  }
}

const PATTERN = {
  fleur: (a, b) => `<rect width="10" height="10" fill="${a}"/><path d="M5,1 C3.6,3 3.6,4 5,5.6 C6.4,4 6.4,3 5,1 Z M5,5.6 L5,8.6" stroke="${b}" fill="${b}" stroke-width="0.8"/>`,
  hearts: (a, b) => `<rect width="10" height="10" fill="${a}"/><path d="M5,8 C2.5,6 1.2,4.6 1.2,3.2 C1.2,2 2.2,1.4 3,1.4 C4,1.4 4.6,2 5,2.8 C5.4,2 6,1.4 7,1.4 C7.8,1.4 8.8,2 8.8,3.2 C8.8,4.6 7.5,6 5,8 Z" fill="${b}"/>`,
  stripes: (a, b) => `<rect width="10" height="10" fill="${a}"/><rect width="4" height="10" fill="${b}"/>`,
  diamonds: (a, b) => `<rect width="10" height="10" fill="${a}"/><path d="M5,1 L9,5 L5,9 L1,5 Z" fill="${b}"/>`,
  dots: (a, b) => `<rect width="10" height="10" fill="${a}"/><circle cx="5" cy="5" r="2" fill="${b}"/><circle cx="0" cy="0" r="1.2" fill="${b}"/><circle cx="10" cy="10" r="1.2" fill="${b}"/><circle cx="10" cy="0" r="1.2" fill="${b}"/><circle cx="0" cy="10" r="1.2" fill="${b}"/>`,
  chevron: (a, b) => `<rect width="10" height="10" fill="${a}"/><path d="M0,7 L5,3 L10,7" fill="none" stroke="${b}" stroke-width="2.2"/>`,
  spades: (a, b) => `<rect width="10" height="10" fill="${a}"/><path d="M5,1.4 C7,3.2 8.4,4.4 8.4,5.8 C8.4,6.9 7.6,7.6 6.6,7.6 C6,7.6 5.5,7.3 5.3,6.9 C5.4,7.6 5.8,8.2 6.2,8.6 L3.8,8.6 C4.2,8.2 4.6,7.6 4.7,6.9 C4.5,7.3 4,7.6 3.4,7.6 C2.4,7.6 1.6,6.9 1.6,5.8 C1.6,4.4 3,3.2 5,1.4 Z" fill="${b}"/>`,
  lattice: (a, b) => `<rect width="10" height="10" fill="${a}"/><path d="M0,0 L10,10 M10,0 L0,10" stroke="${b}" stroke-width="1.2"/>`,
  clubs: (a, b) => `<rect width="10" height="10" fill="${a}"/><circle cx="5" cy="3" r="1.7" fill="${b}"/><circle cx="3.2" cy="5.6" r="1.7" fill="${b}"/><circle cx="6.8" cy="5.6" r="1.7" fill="${b}"/><path d="M5,5 L4,8.6 L6,8.6 Z" fill="${b}"/>`,
};

/** One court card as SVG. `id` is like 'Kh'. */
export function faceCard(id) {
  const rank = id[0];
  const s = id[1];
  const c = CAST[id];
  const queen = rank === 'Q';
  const jack = rank === 'J';
  const ink = 'hd'.includes(s) ? RED : BLACK;
  const metal = c.silver ? { base: '#c9ccd6', light: '#ffffff', dark: '#5f6472' } : { base: GOLD, light: GOLD_LIGHT, dark: GOLD_DARK };
  const p = prop(c, metal);
  const defs = `<defs>
<linearGradient id="metal" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${metal.light}"/><stop offset="0.45" stop-color="${metal.base}"/><stop offset="1" stop-color="${metal.dark}"/></linearGradient>
<linearGradient id="gold" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${GOLD_LIGHT}"/><stop offset="0.5" stop-color="${GOLD}"/><stop offset="1" stop-color="${GOLD_DARK}"/></linearGradient>
<linearGradient id="blade" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#f4f6fa"/><stop offset="0.5" stop-color="#c3c8d2"/><stop offset="1" stop-color="#8a909c"/></linearGradient>
<radialGradient id="skin" cx="0.42" cy="0.38" r="0.7"><stop offset="0" stop-color="${shade(c.skin, 0.18)}"/><stop offset="1" stop-color="${shade(c.skin, -0.12)}"/></radialGradient>
<linearGradient id="robe" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${shade(c.robe, 0.12)}"/><stop offset="1" stop-color="${c.robe2}"/></linearGradient>
<linearGradient id="bg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${c.bg[0]}"/><stop offset="1" stop-color="${c.bg[1]}"/></linearGradient>
<pattern id="pat" width="10" height="10" patternUnits="userSpaceOnUse">${PATTERN[c.pattern](shade(c.robe2, -0.1), metal.base)}</pattern>
<pattern id="bgpat" width="18" height="18" patternUnits="userSpaceOnUse">${suit(s, 9, 9, 6, shade(c.bg[1], -0.12), 'opacity="0.7"')}</pattern>
<clipPath id="archclip"><path d="M60,141 L60,74 A40,40 0 0 1 140,74 L140,141 Z"/></clipPath>
<clipPath id="half"><rect x="40" y="24" width="120" height="116"/></clipPath>
</defs>`;
  const figure = `<g id="fig" clip-path="url(#half)">
<rect x="40" y="24" width="120" height="116" fill="url(#bg)"/><rect x="40" y="24" width="120" height="116" fill="url(#bgpat)"/>
${arch(c, metal)}${p.back}<g transform="translate(100,96) scale(1.07) translate(-100,-90)">${hairBack(c)}</g>${body(c, rank, metal)}<g transform="translate(100,96) scale(1.07) translate(-100,-90)">${head(c, queen, jack)}${hat(c, metal)}</g>${p.front}
</g>`;
  return `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" viewBox="0 0 200 280" width="200" height="280">${defs}
<rect x="1" y="1" width="198" height="278" rx="16" fill="#fffdf8" stroke="#d8d2c4" stroke-width="2"/>
${figure}<use href="#fig" xlink:href="#fig" transform="rotate(180 100 140)"/>
<rect x="40" y="24" width="120" height="232" rx="8" fill="none" stroke="url(#gold)" stroke-width="3.5"/>
<rect x="45" y="29" width="110" height="222" rx="5" fill="none" stroke="${GOLD_DARK}" stroke-width="0.8" opacity="0.8"/>
<path d="M42,140 L158,140" stroke="url(#gold)" stroke-width="3"/>
<circle cx="100" cy="140" r="10.5" fill="#fffdf8" stroke="url(#gold)" stroke-width="2.4"/>${suit(s, 100, 140, 11, ink)}
${[[40, 24], [160, 24], [40, 256], [160, 256]].map(([x, y]) => `<path d="M${x},${y - 5} L${x + 5},${y} L${x},${y + 5} L${x - 5},${y} Z" fill="url(#gold)" stroke="${GOLD_DARK}" stroke-width="0.6"/>`).join('')}
${corner(rank, s, ink)}
</svg>`;
}

function corner(rank, s, color) {
  const out = `<text x="22" y="46" font-family="${SERIF}" font-weight="700" font-size="38" fill="${color}" text-anchor="middle">${rank}</text>${suit(s, 22, 66, 22, color)}`;
  return out + `<g transform="rotate(180 100 140)">${out}</g>`;
}

export const FACE_IDS = Object.keys(CAST);

// `node art/casino/faces.mjs` writes the twelve cards into the game (cards.py leaves them alone)
if (typeof process !== 'undefined' && import.meta.url === (await import('node:url')).pathToFileURL(process.argv[1] ?? '').href) {
  const { writeFileSync } = await import('node:fs');
  const dir = new URL('../../games/casino/public/art/cards/', import.meta.url);
  for (const id of FACE_IDS) writeFileSync(new URL(`${id}.svg`, dir), faceCard(id));
  console.log(`${FACE_IDS.length} face cards written`);
}

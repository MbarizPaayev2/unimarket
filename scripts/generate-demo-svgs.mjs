import fs from 'node:fs';
import path from 'node:path';

const outDir = path.resolve(process.cwd(), 'public', 'demo');
fs.mkdirSync(outDir, { recursive: true });

const cards = [
  {
    file: 'biology-book.svg',
    bg1: '#E6F5F3',
    bg2: '#CBEBE7',
    accent: '#0A7A90',
    accent2: '#1A9FB8',
    label: 'BIOLOGY I',
    sub: 'Dərslik / Textbook',
    icon: `<g transform="translate(300 220)" fill="none" stroke="#0D2765" stroke-width="6" stroke-linecap="round" stroke-linejoin="round">
      <rect x="-78" y="-96" width="156" height="192" rx="14" fill="#fff"/>
      <rect x="-78" y="-96" width="26" height="192" rx="8" fill="#0A7A90" stroke="#0A7A90"/>
      <path d="M-20 -36 C12 -64, 48 -40, 26 2 C10 34, -22 22, -20 -36 Z" fill="#1A9FB8" fill-opacity="0.25" stroke="#0A7A90"/>
      <path d="M-12 20 C4 -6, 18 -18, 28 -30" stroke="#0A7A90"/>
      <line x1="-22" y1="54" x2="52" y2="54" stroke="#94A3B8" stroke-width="5"/>
      <line x1="-22" y1="70" x2="36" y2="70" stroke="#CBD5E1" stroke-width="5"/>
    </g>`,
  },
  {
    file: 'calculus-book.svg',
    bg1: '#EAEFFB',
    bg2: '#D4E0FA',
    accent: '#1C3DAA',
    accent2: '#0D2765',
    label: 'CALCULUS I–II',
    sub: 'İcarə / Rent',
    icon: `<g transform="translate(300 220)" fill="none" stroke="#0D2765" stroke-width="6" stroke-linecap="round" stroke-linejoin="round">
      <rect x="-78" y="-96" width="156" height="192" rx="14" fill="#fff"/>
      <rect x="-78" y="-96" width="26" height="192" rx="8" fill="#1C3DAA" stroke="#1C3DAA"/>
      <text x="12" y="-12" text-anchor="middle" font-family="Georgia, serif" font-size="68" font-weight="700" fill="#1C3DAA" stroke="none">∫</text>
      <path d="M-26 32 Q-6 4, 14 26 T54 14" stroke="#1A9FB8" stroke-width="5"/>
      <line x1="-26" y1="56" x2="54" y2="56" stroke="#94A3B8" stroke-width="5"/>
      <line x1="-26" y1="72" x2="32" y2="72" stroke="#CBD5E1" stroke-width="5"/>
    </g>`,
  },
  {
    file: 'calculator.svg',
    bg1: '#EFEAFB',
    bg2: '#DDD3F8',
    accent: '#6B4ADD',
    accent2: '#0D2765',
    label: 'SCIENTIFIC',
    sub: 'Kalkulyator / Tech',
    icon: `<g transform="translate(300 220)" stroke="#0D2765" stroke-width="6" stroke-linejoin="round">
      <rect x="-66" y="-96" width="132" height="192" rx="22" fill="#fff"/>
      <rect x="-46" y="-74" width="92" height="44" rx="10" fill="#E6F5F3" stroke="#0A7A90" stroke-width="4"/>
      <text x="34" y="-44" text-anchor="end" font-family="monospace" font-size="24" font-weight="700" fill="#0D2765" stroke="none">3.1416</text>
      <g fill="#F2F5FC" stroke="#CBD5E1" stroke-width="3">
        <rect x="-44" y="-14" width="24" height="20" rx="5"/><rect x="-12" y="-14" width="24" height="20" rx="5"/><rect x="20" y="-14" width="24" height="20" rx="5"/>
        <rect x="-44" y="16" width="24" height="20" rx="5"/><rect x="-12" y="16" width="24" height="20" rx="5"/><rect x="20" y="16" width="24" height="20" rx="5"/>
        <rect x="-44" y="46" width="24" height="24" rx="5"/><rect x="-12" y="46" width="24" height="24" rx="5"/>
      </g>
      <rect x="20" y="46" width="24" height="24" rx="5" fill="#6B4ADD" stroke="#6B4ADD"/>
    </g>`,
  },
  {
    file: 'physics-notes.svg',
    bg1: '#FFF6DE',
    bg2: '#FCEAB7',
    accent: '#D97706',
    accent2: '#0D2765',
    label: 'PHYSICS I',
    sub: 'Konspekt / Notes',
    icon: `<g transform="translate(300 220)" fill="none" stroke="#0D2765" stroke-width="5" stroke-linecap="round" stroke-linejoin="round">
      <rect x="-74" y="-92" width="148" height="184" rx="16" fill="#fff"/>
      <g stroke="#FFB703" stroke-width="5">
        <ellipse cx="0" cy="-22" rx="44" ry="16"/>
        <ellipse cx="0" cy="-22" rx="44" ry="16" transform="rotate(60 0 -22)"/>
        <ellipse cx="0" cy="-22" rx="44" ry="16" transform="rotate(-60 0 -22)"/>
      </g>
      <circle cx="0" cy="-22" r="7" fill="#0D2765" stroke="none"/>
      <line x1="-46" y1="36" x2="46" y2="36" stroke="#94A3B8"/>
      <line x1="-46" y1="54" x2="34" y2="54" stroke="#CBD5E1"/>
      <line x1="-46" y1="72" x2="22" y2="72" stroke="#CBD5E1"/>
    </g>`,
  },
  {
    file: 'chemistry-book.svg',
    bg1: '#E7F4FA',
    bg2: '#CDE8F5',
    accent: '#0A7A90',
    accent2: '#1A9FB8',
    label: 'ORGANIC CHEM',
    sub: 'Dərslik / Textbook',
    icon: `<g transform="translate(300 220)" fill="none" stroke="#0D2765" stroke-width="6" stroke-linecap="round" stroke-linejoin="round">
      <path d="M-24 -76 H24 V-28 L66 64 A16 16 0 0 1 52 86 H-52 A16 16 0 0 1 -66 64 L-24 -28 Z" fill="#fff"/>
      <path d="M-46 38 Q0 24, 46 38 L58 64 A10 10 0 0 1 48 76 H-48 A10 10 0 0 1 -58 64 Z" fill="#1A9FB8" fill-opacity="0.35" stroke="none"/>
      <line x1="-30" y1="-76" x2="30" y2="-76"/>
      <circle cx="-14" cy="56" r="5" fill="#0A7A90" stroke="none"/>
      <circle cx="14" cy="48" r="7" fill="#0A7A90" stroke="none"/>
      <circle cx="4" cy="68" r="4" fill="#0A7A90" stroke="none"/>
    </g>`,
  },
  {
    file: 'economics-book.svg',
    bg1: '#EAEFFB',
    bg2: '#D7E2FB',
    accent: '#1C3DAA',
    accent2: '#0A7A90',
    label: 'MICROECON',
    sub: 'Dərslik / Textbook',
    icon: `<g transform="translate(300 220)" fill="none" stroke="#0D2765" stroke-width="6" stroke-linecap="round" stroke-linejoin="round">
      <rect x="-78" y="-96" width="156" height="192" rx="14" fill="#fff"/>
      <rect x="-78" y="-96" width="26" height="192" rx="8" fill="#0D2765" stroke="#0D2765"/>
      <line x1="-26" y1="34" x2="52" y2="34" stroke="#94A3B8"/>
      <line x1="-26" y1="-44" x2="-26" y2="34" stroke="#94A3B8"/>
      <path d="M-18 -34 L46 24" stroke="#CE3336" stroke-width="5"/>
      <path d="M-18 22 L46 -32" stroke="#0A7A90" stroke-width="5"/>
      <line x1="-26" y1="58" x2="48" y2="58" stroke="#CBD5E1" stroke-width="5"/>
    </g>`,
  },
  {
    file: 'arduino-kit.svg',
    bg1: '#E6F5F3',
    bg2: '#C6EAE5',
    accent: '#0A7A90',
    accent2: '#0D2765',
    label: 'IOT / LAB KIT',
    sub: 'Texnika / Tech',
    icon: `<g transform="translate(300 220)" fill="none" stroke="#0D2765" stroke-width="5" stroke-linejoin="round">
      <rect x="-86" y="-58" width="172" height="116" rx="14" fill="#0A7A90" stroke="#0D2765"/>
      <rect x="-46" y="-24" width="66" height="48" rx="6" fill="#0D2765"/>
      <circle cx="48" cy="-22" r="14" fill="#FFB703" stroke="#0D2765"/>
      <rect x="34" y="10" width="28" height="24" rx="4" fill="#fff"/>
      <g stroke="#E2E8F0" stroke-width="4" stroke-linecap="round">
        <line x1="-68" y1="-72" x2="-68" y2="-58"/><line x1="-48" y1="-72" x2="-48" y2="-58"/><line x1="-28" y1="-72" x2="-28" y2="-58"/>
        <line x1="-68" y1="58" x2="-68" y2="72"/><line x1="-48" y1="58" x2="-48" y2="72"/><line x1="-28" y1="58" x2="-28" y2="72"/>
      </g>
    </g>`,
  },
  {
    file: 'laptop-stand.svg',
    bg1: '#EFEAFB',
    bg2: '#DDD5FA',
    accent: '#6B4ADD',
    accent2: '#0D2765',
    label: 'ALUMINUM',
    sub: 'Aksesuar / Tech',
    icon: `<g transform="translate(300 220)" fill="none" stroke="#0D2765" stroke-width="6" stroke-linecap="round" stroke-linejoin="round">
      <path d="M-84 56 L-28 -52 L66 -12 L84 56 Z" fill="#fff" fill-opacity="0.9"/>
      <path d="M-92 56 H92" stroke="#0D2765" stroke-width="8"/>
      <path d="M-56 56 L22 -28" stroke="#6B4ADD" stroke-width="7"/>
      <circle cx="-56" cy="56" r="6" fill="#6B4ADD" stroke="none"/>
      <circle cx="22" cy="-28" r="6" fill="#6B4ADD" stroke="none"/>
      <path d="M-96 -52 L44 -88" stroke="#1A9FB8" stroke-width="8"/>
    </g>`,
  },
  {
    file: 'coding-notes.svg',
    bg1: '#EBF4FC',
    bg2: '#CEE4F8',
    accent: '#1C3DAA',
    accent2: '#1A9FB8',
    label: 'ALGORITHMS',
    sub: 'Konspekt / Notes',
    icon: `<g transform="translate(300 220)" fill="none" stroke="#0D2765" stroke-width="5" stroke-linecap="round" stroke-linejoin="round">
      <rect x="-78" y="-92" width="156" height="184" rx="16" fill="#fff"/>
      <polyline points="-28,-42 -50,-20 -28,2" stroke="#1C3DAA" stroke-width="7"/>
      <polyline points="28,-42 50,-20 28,2" stroke="#1C3DAA" stroke-width="7"/>
      <line x1="10" y1="-48" x2="-10" y2="8" stroke="#1A9FB8" stroke-width="6"/>
      <line x1="-48" y1="36" x2="48" y2="36" stroke="#94A3B8"/>
      <line x1="-48" y1="54" x2="32" y2="54" stroke="#CBD5E1"/>
      <line x1="-48" y1="72" x2="16" y2="72" stroke="#CBD5E1"/>
    </g>`,
  },
  {
    file: 'econ-notes.svg',
    bg1: '#FFF6DE',
    bg2: '#FBE8B2',
    accent: '#D97706',
    accent2: '#0D2765',
    label: 'MACROECON',
    sub: 'İmtahan / Notes',
    icon: `<g transform="translate(300 220)" fill="none" stroke="#0D2765" stroke-width="5" stroke-linecap="round" stroke-linejoin="round">
      <rect x="-74" y="-92" width="148" height="184" rx="16" fill="#fff"/>
      <rect x="-46" y="-12" width="20" height="44" rx="4" fill="#1A9FB8" stroke="none"/>
      <rect x="-12" y="-34" width="20" height="66" rx="4" fill="#1C3DAA" stroke="none"/>
      <rect x="22" y="-56" width="20" height="88" rx="4" fill="#FFB703" stroke="none"/>
      <line x1="-50" y1="36" x2="50" y2="36" stroke="#0D2765"/>
      <line x1="-46" y1="58" x2="38" y2="58" stroke="#94A3B8"/>
      <line x1="-46" y1="74" x2="22" y2="74" stroke="#CBD5E1"/>
    </g>`,
  },
  {
    file: 'drafting-kit.svg',
    bg1: '#FCEBEB',
    bg2: '#F8D4D5',
    accent: '#CE3336',
    accent2: '#0D2765',
    label: 'DRAFTING SET',
    sub: 'Digər / Other',
    icon: `<g transform="translate(300 220)" fill="none" stroke="#0D2765" stroke-width="6" stroke-linecap="round" stroke-linejoin="round">
      <polygon points="-76,68 -76,-68 60,68" fill="#fff"/>
      <polygon points="-50,42 -50,-16 8,42" fill="#F2F5FC" stroke="#CE3336" stroke-width="4"/>
      <line x1="-18" y1="-72" x2="72" y2="18" stroke="#0D2765" stroke-width="7"/>
      <path d="M54 -6 L72 18 L48 6" fill="#FFB703" stroke="#0D2765" stroke-width="4"/>
    </g>`,
  },
  {
    file: 'backpack.svg',
    bg1: '#EAEFFB',
    bg2: '#D4E0F9',
    accent: '#0D2765',
    accent2: '#1A9FB8',
    label: 'CAMPUS BAG',
    sub: 'Digər / Other',
    icon: `<g transform="translate(300 220)" fill="none" stroke="#0D2765" stroke-width="6" stroke-linecap="round" stroke-linejoin="round">
      <path d="M-24 -76 A24 24 0 0 1 24 -76" stroke="#0D2765" stroke-width="7"/>
      <rect x="-66" y="-66" width="132" height="156" rx="34" fill="#1C3DAA"/>
      <rect x="-44" y="6" width="88" height="58" rx="16" fill="#fff"/>
      <line x1="-26" y1="-22" x2="26" y2="-22" stroke="#1A9FB8" stroke-width="7"/>
      <circle cx="0" cy="34" r="7" fill="#FFB703" stroke="none"/>
    </g>`,
  },
];

for (const c of cards) {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 450" width="600" height="450">
  <defs>
    <linearGradient id="bg" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="${c.bg1}"/>
      <stop offset="100%" stop-color="${c.bg2}"/>
    </linearGradient>
  </defs>
  <rect width="600" height="450" fill="url(#bg)"/>
  <circle cx="520" cy="70" r="90" fill="#ffffff" fill-opacity="0.38"/>
  <circle cx="70" cy="390" r="110" fill="#ffffff" fill-opacity="0.32"/>
  ${c.icon}
  <text x="300" y="378" text-anchor="middle" font-family="Poppins, Arial, sans-serif" font-size="22" font-weight="700" fill="#0D2765" letter-spacing="1">${c.label}</text>
  <text x="300" y="406" text-anchor="middle" font-family="Inter, Arial, sans-serif" font-size="15" font-weight="500" fill="#475569">${c.sub}</text>
</svg>
`;
  fs.writeFileSync(path.join(outDir, c.file), svg, 'utf8');
}

console.log(`Generated ${cards.length} demo SVGs in ${outDir}`);

// Carioca Asset Generator — Plugin local para Figma Desktop
// Genera 4 páginas organizadas con tokens, naipes (140x196), reversos,
// iconos de las 9 cartas Turbo e iconos de UI listos para editar y exportar a SVG.

const COLOR_TOKENS = [
  { name: 'table/feltPrimary', hex: '#123C34' },
  { name: 'table/feltDark', hex: '#0A2420' },
  { name: 'table/feltAccent', hex: '#1B564A' },
  { name: 'table/nightPrimary', hex: '#241442' },
  { name: 'surface/cardFace', hex: '#FFFDF8' },
  { name: 'surface/cardBorder', hex: '#D8D2C5' },
  { name: 'surface/cardBackPrimary', hex: '#1F4E78' },
  { name: 'surface/cardBackAccent', hex: '#F2B84B' },
  { name: 'suit/red', hex: '#D92B4B' },
  { name: 'suit/black', hex: '#1B232E' },
  { name: 'suit/joker', hex: '#8B3DFF' },
  { name: 'semantic/gold', hex: '#F5B82E' },
  { name: 'semantic/cyan', hex: '#2DD4BF' },
  { name: 'semantic/success', hex: '#22C55E' },
  { name: 'semantic/danger', hex: '#EF4444' },
  { name: 'semantic/turbo', hex: '#F97316' },
];

const SUIT_SVGS = {
  'Suit/Spade': '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><path d="M32 6C24 18 10 27 10 38C10 45.2 15.6 50 22.2 50C25.9 50 28.9 48.2 30.8 45.6C30.4 50.6 28.3 54.8 23.5 58H40.5C35.7 54.8 33.6 50.6 33.2 45.6C35.1 48.2 38.1 50 41.8 50C48.4 50 54 45.2 54 38C54 27 40 18 32 6Z" fill="#1B232E"/></svg>',
  'Suit/Heart': '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><path d="M32 56C29.5 53.8 8 38.6 8 22.8C8 14.3 14.5 8 22.5 8C26.9 8 30.4 10.2 32 13.4C33.6 10.2 37.1 8 41.5 8C49.5 8 56 14.3 56 22.8C56 38.6 34.5 53.8 32 56Z" fill="#D92B4B"/></svg>',
  'Suit/Diamond': '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><path d="M32 6L54 32L32 58L10 32L32 6Z" fill="#D92B4B"/></svg>',
  'Suit/Club': '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><circle cx="32" cy="19" r="12" fill="#1B232E"/><circle cx="19" cy="36" r="12" fill="#1B232E"/><circle cx="45" cy="36" r="12" fill="#1B232E"/><path d="M29 36H35L41 58H23L29 36Z" fill="#1B232E"/></svg>',
};

const CARD_ART_SVGS = {
  'Card/JokerEmblem': '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 96 96"><circle cx="48" cy="48" r="42" fill="#F5EEFF"/><path d="M18 46C22 30 32 22 48 22C64 22 74 30 78 46L64 38L48 50L32 38L18 46Z" fill="#8B3DFF"/><circle cx="18" cy="46" r="5" fill="#F5B82E"/><circle cx="48" cy="18" r="5" fill="#F5B82E"/><circle cx="78" cy="46" r="5" fill="#F5B82E"/><path d="M28 54H68C68 66 59 75 48 75C37 75 28 66 28 54Z" fill="#2DD4BF"/></svg>',
  'Card/BackClassic': '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 140 196"><rect x="2" y="2" width="136" height="192" rx="10" fill="#1F4E78" stroke="#FFFDF8" stroke-width="4"/><rect x="12" y="12" width="116" height="172" rx="6" fill="#163958" stroke="#F2B84B" stroke-width="2"/><path d="M70 34L108 98L70 162L32 98L70 34Z" stroke="#F2B84B" stroke-width="2.5" fill="#1F4E78"/><path d="M70 54L94 98L70 142L46 98L70 54Z" fill="#F2B84B"/><circle cx="70" cy="98" r="12" fill="#163958"/></svg>',
  'Card/BackGeometric': '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 140 196"><rect x="2" y="2" width="136" height="192" rx="10" fill="#241442" stroke="#FFFDF8" stroke-width="4"/><rect x="12" y="12" width="116" height="172" rx="6" fill="#1A0E31" stroke="#2DD4BF" stroke-width="2"/><circle cx="70" cy="98" r="38" stroke="#F5B82E" stroke-width="2.5"/><circle cx="70" cy="98" r="24" stroke="#2DD4BF" stroke-width="2.5"/><path d="M70 76L86 98L70 120L54 98L70 76Z" fill="#8B3DFF"/></svg>',
};

const TURBO_SVGS = {
  'Turbo/Descarga': '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48"><path d="M27 4L10 27H23L19 44L38 20H25L27 4Z" fill="#F5B82E" stroke="#182026" stroke-width="2.5"/></svg>',
  'Turbo/Atraco': '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48"><path d="M6 21C10 15 17 13 24 13C31 13 38 15 42 21L39 32C34 35 29 33 24 28C19 33 14 35 9 32L6 21Z" fill="#1B232E"/><ellipse cx="16.5" cy="23" rx="4.5" ry="3" fill="#FFFDF8"/><ellipse cx="31.5" cy="23" rx="4.5" ry="3" fill="#FFFDF8"/></svg>',
  'Turbo/Intercambio': '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48"><path d="M8 16H36M36 16L28 8M36 16L28 24" stroke="#2DD4BF" stroke-width="4" stroke-linecap="round"/><path d="M40 32H12M12 32L20 24M12 32L20 40" stroke="#F5B82E" stroke-width="4" stroke-linecap="round"/></svg>',
  'Turbo/Escudo': '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48"><path d="M24 5L40 11V23C40 33.5 33.2 40.6 24 44C14.8 40.6 8 33.5 8 23V11L24 5Z" fill="#2DD4BF" stroke="#0A2420" stroke-width="3"/><path d="M17 24L22 29L32 18" stroke="#0A2420" stroke-width="3.5" stroke-linecap="round"/></svg>',
  'Turbo/Reversa': '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48"><path d="M36 16C33 10.5 27 8 20.5 9.2C14.5 10.3 10 15.2 9.2 21.5" stroke="#8B3DFF" stroke-width="4" stroke-linecap="round"/><path d="M12 32C15 37.5 21 40 27.5 38.8C33.5 37.7 38 32.8 38.8 26.5" stroke="#F5B82E" stroke-width="4" stroke-linecap="round"/></svg>',
  'Turbo/Bomba': '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48"><circle cx="22" cy="29" r="14" fill="#1B232E"/><path d="M28 16L33 11C35 9 38 9 40 11" stroke="#F97316" stroke-width="3.5" stroke-linecap="round"/><circle cx="40" cy="11" r="3.5" fill="#F5B82E"/></svg>',
  'Turbo/Vision': '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48"><path d="M5 24C10 15 16.5 11 24 11C31.5 11 38 15 43 24C38 33 31.5 37 24 37C16.5 37 10 33 5 24Z" fill="#FFFDF8" stroke="#8B3DFF" stroke-width="3.5"/><circle cx="24" cy="24" r="7" fill="#8B3DFF"/></svg>',
  'Turbo/Cambiazo': '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48"><rect x="7" y="13" width="16" height="22" rx="3" fill="#FFFDF8" stroke="#182026" stroke-width="2.5"/><rect x="16" y="9" width="16" height="22" rx="3" fill="#2DD4BF" stroke="#182026" stroke-width="2.5"/><rect x="25" y="15" width="16" height="22" rx="3" fill="#F5B82E" stroke="#182026" stroke-width="2.5"/></svg>',
  'Turbo/Remezon': '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48"><path d="M8 20C14 14 20 14 24 20C28 26 34 26 40 20" stroke="#F97316" stroke-width="4" stroke-linecap="round"/><path d="M8 30C14 24 20 24 24 30C28 36 34 36 40 30" stroke="#2DD4BF" stroke-width="4" stroke-linecap="round"/></svg>',
  'UI/Crown': '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48"><path d="M6 34L10 14L20 23L24 11L28 23L38 14L42 34H6Z" fill="#F5B82E" stroke="#182026" stroke-width="2.5"/></svg>',
  'UI/Dealer': '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48"><circle cx="24" cy="24" r="19" fill="#FFFDF8" stroke="#1F4E78" stroke-width="4"/><circle cx="24" cy="24" r="11" fill="#F5B82E"/></svg>',
  'UI/Skip': '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48"><circle cx="24" cy="24" r="17" stroke="#EF4444" stroke-width="4.5"/><path d="M12 12L36 36" stroke="#EF4444" stroke-width="4.5" stroke-linecap="round"/></svg>',
};

function hexToRgb(hex) {
  const clean = hex.replace('#', '');
  const n = parseInt(clean, 16);
  return {
    r: ((n >> 16) & 255) / 255,
    g: ((n >> 8) & 255) / 255,
    b: (n & 255) / 255,
  };
}

function getOrCreatePage(name) {
  const existing = figma.root.children.find((p) => p.name === name);
  if (existing) return existing;
  const page = figma.createPage();
  page.name = name;
  return page;
}

function addSvgComponent(parent, name, svg, x, y) {
  const node = figma.createNodeFromSvg(svg);
  const comp = figma.createComponent();
  comp.name = name;
  comp.resize(node.width, node.height);
  comp.x = x;
  comp.y = y;
  for (const child of [...node.children]) {
    comp.appendChild(child);
  }
  node.remove();
  parent.appendChild(comp);
  return comp;
}

async function main() {
  await figma.loadFontAsync({ family: 'Inter', style: 'Bold' });
  await figma.loadFontAsync({ family: 'Inter', style: 'Regular' });

  // Página 1: Tokens
  const tokensPage = getOrCreatePage('01 · Tokens');
  let col = 0;
  let row = 0;
  for (const token of COLOR_TOKENS) {
    const swatch = figma.createFrame();
    swatch.name = token.name;
    swatch.resize(160, 88);
    swatch.cornerRadius = 12;
    swatch.x = col * 180;
    swatch.y = row * 112;
    swatch.fills = [{ type: 'SOLID', color: hexToRgb(token.hex) }];

    const label = figma.createText();
    label.fontName = { family: 'Inter', style: 'Bold' };
    label.fontSize = 11;
    label.characters = `${token.name}\n${token.hex}`;
    label.x = 10;
    label.y = 52;
    swatch.appendChild(label);
    tokensPage.appendChild(swatch);

    col++;
    if (col === 4) {
      col = 0;
      row++;
    }
  }

  // Página 2: Naipes
  const cardsPage = getOrCreatePage('02 · Naipes');
  const cardBase = figma.createComponent();
  cardBase.name = 'Card/Base';
  cardBase.resize(140, 196);
  cardBase.cornerRadius = 10;
  cardBase.fills = [{ type: 'SOLID', color: hexToRgb('#FFFDF8') }];
  cardBase.strokes = [{ type: 'SOLID', color: hexToRgb('#D8D2C5') }];
  cardBase.strokeWeight = 2;
  const rankText = figma.createText();
  rankText.fontName = { family: 'Inter', style: 'Bold' };
  rankText.fontSize = 28;
  rankText.characters = 'A';
  rankText.x = 12;
  rankText.y = 10;
  rankText.fills = [{ type: 'SOLID', color: hexToRgb('#D92B4B') }];
  cardBase.appendChild(rankText);
  cardsPage.appendChild(cardBase);

  let sx = 180;
  for (const [name, svg] of Object.entries(SUIT_SVGS)) {
    addSvgComponent(cardsPage, name, svg, sx, 0);
    sx += 88;
  }

  let cx = 0;
  for (const [name, svg] of Object.entries(CARD_ART_SVGS)) {
    addSvgComponent(cardsPage, name, svg, cx, 240);
    cx += 170;
  }

  // Página 3: Iconos Turbo y UI
  const iconsPage = getOrCreatePage('03 · Iconos Turbo y UI');
  let ix = 0;
  let iy = 0;
  for (const [name, svg] of Object.entries(TURBO_SVGS)) {
    addSvgComponent(iconsPage, name, svg, ix * 96, iy * 96);
    ix++;
    if (ix === 6) {
      ix = 0;
      iy++;
    }
  }

  // Página 4: Pantalla Móvil Base (390x844)
  const screenPage = getOrCreatePage('04 · Pantalla Móvil (390x844)');
  const phone = figma.createFrame();
  phone.name = 'Mesa Vertical · Clásico';
  phone.resize(390, 844);
  phone.cornerRadius = 24;
  phone.fills = [{ type: 'SOLID', color: hexToRgb('#123C34') }];
  screenPage.appendChild(phone);

  await figma.setCurrentPageAsync(cardsPage);
  figma.viewport.scrollAndZoomIntoView(cardsPage.children);
  figma.notify('Carioca Design System generado en Figma (4 páginas listas).');
  figma.closePlugin();
}

main().catch((err) => {
  figma.notify(`Error generando assets: ${err.message}`);
  figma.closePlugin();
});

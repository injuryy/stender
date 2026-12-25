// Zoradenie podľa hodnoty a pestrý výber.
import { isKnownBrand, isRare, isWanted } from './triedenie.mjs';
import { eur } from './produkt.mjs';

// Orientačná „bežná“ cena druhu slúži iba na poradie, na stránke sa nikde neuvádza.
const BAND = { bundy: 200, mikiny: 100, tricka: 50, kosele: 100, nohavice: 110, svetre: 110, topanky: 120, doplnky: 45, ine: 90, lyziarky: 300, 'lyziarske-nohavice': 160, okuliare: 100, prilby: 120, rukavice: 50, ciapky: 35, termo: 60 };
export function score(p) {
  const cheap = Math.max(-0.5, 1 - eur(p) / BAND[p.category]);
  return Math.min(p.discount ?? 10, 70) + cheap * 35 + (isWanted(p.brand) ? 24 : isKnownBrand(p.brand) ? 10 : 0) + (p.stockUnknown ? 9 : Math.min(p.sizes[0] === 'Univerzálna' ? 4 : p.sizes.length, 5) * 4) + (p.gender === 'zeny' ? -12 : 0) + (p.winter ? 4 : 0);
}

export function pick(products, { max = 700, perBrand = 30, perShop = 165, perCategory = { lyziarky: 60, topanky: 60, nohavice: 90, doplnky: 45, ine: 15 }, minStyle = 110, minWinter = 240, maxSki = 130 } = {}) {
  const sorted = products.map(p => [score(p), p]).sort((a, b) => b[0] - a[0] || a[1].id.localeCompare(b[1].id)).map(x => x[1]);
  const chosen = new Set(), brand = {}, shop = {}, cat = {};
  const fits = p => (brand[p.brand] ?? 0) < perBrand * (isWanted(p.brand) ? 1.4 : isKnownBrand(p.brand) ? 1 : 0.4) && (shop[p.shop] ?? 0) < perShop && (cat[p.category] ?? 0) < (perCategory[p.category] ?? 120);
  const take = (filter, n) => { for (const p of sorted) { if (n <= 0 || chosen.size >= max) return; if (chosen.has(p) || !filter(p) || !fits(p)) continue; chosen.add(p); n--; brand[p.brand] = (brand[p.brand] ?? 0) + 1; shop[p.shop] = (shop[p.shop] ?? 0) + 1; cat[p.category] = (cat[p.category] ?? 0) + 1; } };
  take(p => isRare(p.brand), max);
  take(p => p.ski, maxSki);
  take(p => p.styles.includes('mestsky') && !p.ski, minStyle); // najmenej zdrojov, preto prvý
  // Najprv kúsok z každej značky, aby výber nezaplnili dve veľké.
  const seen = new Set(); take(p => !seen.has(p.brand) && seen.add(p.brand) && !p.ski, 90);
  take(p => isWanted(p.brand), 160);
  take(p => p.winter, minWinter - [...chosen].filter(p => p.winter).length);
  for (const s of ['casual', 'mestsky', 'underground']) take(p => p.styles.includes(s) && !p.ski, minStyle - [...chosen].filter(p => p.styles.includes(s)).length);
  take(p => !p.ski, max);
  return sorted.filter(p => chosen.has(p));
}

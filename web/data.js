// Čistá logika bez DOM: očista dát, filtre, hľadanie, triedenie, formátovanie.
export const STYLES = {
  casual: { name: 'Casual', text: 'Nadčasové kusy a outdoor na každý deň' },
  mestsky: { name: 'Mestský', text: 'Čisté strihy do mesta, do školy aj do práce' },
  underground: { name: 'Underground', text: 'Streetwear a menšie značky' },
};
export const CATS = {
  bundy: 'Bundy', mikiny: 'Mikiny', svetre: 'Svetre', tricka: 'Tričká', kosele: 'Košele',
  nohavice: 'Nohavice', topanky: 'Topánky', doplnky: 'Doplnky',
  lyziarky: 'Lyžiarky', 'lyziarske-nohavice': 'Lyžiarske nohavice', prilby: 'Prilby', okuliare: 'Lyžiarske okuliare',
  rukavice: 'Rukavice', ciapky: 'Čiapky', termo: 'Termoprádlo', ine: 'Iné',
};
// Slovenské slová, aby hľadanie našlo aj kusy s anglickým názvom.
const CAT_WORDS = {
  bundy: 'bunda bundy kabat vetrovka', mikiny: 'mikina mikiny', svetre: 'sveter svetre', tricka: 'tricko tricka',
  kosele: 'kosela kosele', nohavice: 'nohavice rifle', topanky: 'topanky tenisky', doplnky: 'doplnky',
  lyziarky: 'lyziarky lyziarska obuv', 'lyziarske-nohavice': 'lyziarske nohavice oteplovacky', prilby: 'prilba prilby helma',
  okuliare: 'lyziarske okuliare', rukavice: 'rukavice', ciapky: 'ciapka ciapky', termo: 'termo termopradlo', ine: '',
};
// Poradie vo filtri. Hodnota je trieda farebnej bodky v style.css.
export const COLORS = {
  'čierna': 'cierna', biela: 'biela', 'sivá': 'siva', 'béžová': 'bezova', 'hnedá': 'hneda', 'modrá': 'modra', 'zelená': 'zelena',
  'žltá': 'zlta', 'oranžová': 'oranzova', 'červená': 'cervena', 'ružová': 'ruzova', 'fialová': 'fialova', 'viacfarebná': 'viac',
};
// Známe značky, ktoré sú vo filtri hore ako tlačidlá (iba ak ich práve máme).
export const TOP_BRANDS = ['Nike', 'adidas', 'The North Face', 'Jordan', 'Carhartt WIP', 'Columbia', 'Stone Island', 'C.P. Company', 'Lacoste', 'Fred Perry', 'Patagonia', 'Dickies', 'Napapijri', 'Calvin Klein'];
export const GENDERS = { muzi: 'Muži', zeny: 'Ženy', neuvedene: 'Neuvedené' };
export const SORTS = { zlava: 'Najväčšia zľava', cena: 'Najnižšia cena', drahsie: 'Najvyššia cena', overene: 'Naposledy overené' };
export const STALE_MS = 48 * 3600e3;

export function safeUrl(u) {
  if (typeof u !== 'string') return null;
  try {
    const x = new URL(u);
    return x.protocol === 'https:' && !x.username && !x.password ? x.href : null;
  } catch { return null; }
}
const text = (v, max = 300) => (typeof v === 'string' || typeof v === 'number' ? String(v).replace(/\s+/g, ' ').trim().slice(0, max) : '');
const list = (v) => (Array.isArray(v) ? v : []);
const uniq = (a) => [...new Set(a)];
const num = (v) => (typeof v === 'number' && Number.isFinite(v) && v > 0 ? v : null);
const time = (v) => { const t = Date.parse(v); return Number.isFinite(t) ? t : null; };

export function fold(s) {
  return s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .replace(/ł/g, 'l').replace(/ø/g, 'o').replace(/đ/g, 'd').replace(/ß/g, 'ss').replace(/æ/g, 'ae')
    .replace(/[^a-z0-9]+/g, ' ').trim();
}

export function normalize(raw) {
  if (!raw || typeof raw !== 'object' || !Array.isArray(raw.products)) throw new Error('Súbor s ponukami má nečakaný tvar.');
  const shops = new Map();
  for (const s of list(raw.shops)) {
    if (!s || !text(s.id)) continue;
    shops.set(text(s.id), {
      id: text(s.id), name: text(s.name) || text(s.id), url: safeUrl(s.url),
      shipsToSk: typeof s.shipsToSk === 'boolean' ? s.shipsToSk : null, shippingNote: text(s.shippingNote, 400), about: text(s.trust, 400),
      checkedAt: time(s.checkedAt), failed: s.status === 'chyba',
    });
  }
  const seen = new Set();
  const brandNames = new Map(); // „Puma“ a „PUMA“ sú jedna značka
  const products = [];
  for (const p of raw.products) {
    if (!p || typeof p !== 'object') continue;
    const id = text(p.id), url = safeUrl(p.url), price = num(p.price), title = text(p.title);
    if (!id || seen.has(id) || !url || !price || !title) continue;
    seen.add(id);
    const currency = /^[A-Z]{3}$/.test(p.currency) ? p.currency : 'EUR';
    const eur = currency === 'EUR' ? price : num(p.priceEur);
    let old = num(p.oldPrice);
    if (old !== null && old <= price) old = null;
    const rawBrand = text(p.brand, 80) || 'Bez značky', brandKey = fold(rawBrand) || rawBrand;
    if (!brandNames.has(brandKey)) brandNames.set(brandKey, rawBrand);
    const brand = brandNames.get(brandKey);
    const category = Object.hasOwn(CATS, p.category) ? p.category : 'ine';
    const shop = text(p.shop), ski = p.ski === true;
    const colors = uniq(list(p.colors).map((c) => text(c, 40)).filter(Boolean)), materials = uniq(list(p.materials).map((c) => text(c, 40)).filter(Boolean));
    products.push({
      id, shop, shopName: shops.get(shop)?.name || shop || 'obchod', brand, title, url, price, old, currency, eur,
      rrp: old !== null && p.oldPriceType === 'odporucana', // odporúčaná cena, nie predošlá cena obchodu
      oldEur: old && eur ? (currency === 'EUR' ? old : (old * eur) / price) : null,
      discount: old ? Math.round(num(p.discount) ?? (1 - price / old) * 100) || null : null,
      styles: uniq(list(p.styles).filter((s) => Object.hasOwn(STYLES, s))), category,
      gender: ['muzi', 'zeny', 'unisex'].includes(p.gender) ? p.gender : null, winter: p.winter === true || ski, ski,
      stockUnknown: p.stockUnknown === true,
      sizes: uniq((p.stockUnknown === true ? [] : list(p.sizes)).map((s) => text(s, 24).replace(/^EU (?=\d)/, '')).filter(Boolean)).sort(bySize),
      colors, materials,
      images: uniq(list(p.images).map(safeUrl).filter(Boolean)).slice(0, 12), checkedAt: time(p.checkedAt),
      hay: fold(`${brand} ${title} ${CAT_WORDS[category]} ${colors.join(' ')} ${materials.join(' ')}`), tight: fold(brand + title).replace(/ /g, ''),
    });
  }
  const links = list(raw.links).map((l) => l && {
    brand: text(l.brand, 80), style: l.style, label: text(l.label, 80), url: safeUrl(l.url),
  }).filter((l) => l && l.brand && l.url);
  return { updatedAt: time(raw.updatedAt), shops, products, links, rateDate: time(raw.rate?.date) };
}

const LETTERS = ['XXXS', 'XXS', 'XS', 'S', 'M', 'L', 'XL', 'XXL', '2XL', 'XXXL', '3XL', '4XL', '5XL'];
export function bySize(a, b) {
  const rank = (s) => {
    const i = LETTERS.indexOf(s.toUpperCase());
    if (i >= 0) return [0, i];
    const m = s.match(/\d+([.,]\d+)?/);
    return m ? [1, parseFloat(m[0].replace(',', '.'))] : [2, 0];
  };
  const x = rank(a), y = rank(b);
  return x[0] - y[0] || x[1] - y[1] || a.localeCompare(b, 'sk');
}

// ---- filtre a URL ----
export const MULTI = { styl: 'Štýl', pre: 'Pre koho', kat: 'Kategória', velkost: 'Veľkosť', farba: 'Farba', material: 'Materiál', znacka: 'Značka', obchod: 'Obchod' };
export const FLAGS = { zima: ['Zimné', (p) => p.winter], lyze: ['Na lyže', (p) => p.ski] };
export function parseFilters(params = new URLSearchParams()) {
  const f = { q: (params.get('q') || '').trim().slice(0, 80) };
  for (const k in MULTI) f[k] = uniq(params.getAll(k).filter(Boolean));
  const n = (k, hi) => { const v = Number(params.get(k)); return Number.isFinite(v) && v > 0 && v <= hi ? v : null; };
  f.max = n('max', 100000);
  f.zlava = n('zlava', 99);
  for (const k in FLAGS) f[k] = params.get(k) === '1';
  f.zorad = Object.hasOwn(SORTS, params.get('zorad') || '') ? params.get('zorad') : 'zlava';
  return f;
}
export function filtersToUrl(f) {
  const p = new URLSearchParams();
  if (f.q) p.set('q', f.q);
  for (const k in MULTI) for (const v of f[k] || []) p.append(k, v);
  if (f.max) p.set('max', f.max);
  if (f.zlava) p.set('zlava', f.zlava);
  for (const k in FLAGS) if (f[k]) p.set(k, '1');
  if (f.zorad && f.zorad !== 'zlava') p.set('zorad', f.zorad);
  const s = p.toString();
  return '/ponuky' + (s ? '?' + s : '');
}
export const VALUES = {
  styl: (p) => p.styles,
  // Unisex kusy patria do oboch oddelení.
  pre: (p) => (p.gender === 'unisex' ? ['muzi', 'zeny'] : [p.gender || 'neuvedene']),
  kat: (p) => [p.category],
  velkost: (p) => p.sizes,
  farba: (p) => p.colors,
  material: (p) => p.materials,
  znacka: (p) => [p.brand],
  obchod: (p) => [p.shop],
};
export function matches(p, f, skip) {
  for (const k in VALUES) {
    if (k !== skip && f[k].length && !VALUES[k](p).some((v) => f[k].includes(v))) return false;
  }
  for (const k in FLAGS) if (k !== skip && f[k] && !FLAGS[k][1](p)) return false;
  if (skip !== 'max' && f.max && !(p.eur !== null && p.eur <= f.max)) return false;
  if (skip !== 'zlava' && f.zlava && !((p.discount || 0) >= f.zlava)) return false;
  if (f.q) {
    const q = fold(f.q);
    if (!q) return false;
    if (!q.split(' ').every((w) => p.hay.includes(w)) && !(q.length > 5 && p.tight.includes(q.replace(/ /g, '')))) return false;
  }
  return true;
}
const byDiscount = (a, b) => (b.discount || 0) - (a.discount || 0) || (a.eur ?? 1e9) - (b.eur ?? 1e9) || a.id.localeCompare(b.id);
const COMPARE = {
  zlava: byDiscount,
  cena: (a, b) => (a.eur ?? 1e9) - (b.eur ?? 1e9) || byDiscount(a, b),
  drahsie: (a, b) => (b.eur ?? -1) - (a.eur ?? -1) || byDiscount(a, b),
  overene: (a, b) => (b.checkedAt || 0) - (a.checkedAt || 0) || byDiscount(a, b),
};
export const sortBy = (items, how) => [...items].sort(COMPARE[how] || byDiscount);
export function countValues(items, key) {
  const m = new Map();
  for (const p of items) for (const v of VALUES[key](p)) m.set(v, (m.get(v) || 0) + 1);
  return m;
}
export const isWear = (p) => ['bundy', 'mikiny', 'svetre', 'kosele', 'tricka'].includes(p.category);
/** Výber s rozumnou pestrosťou: najviac `per` kusov z jednej značky. Vybrané pridá do `used`. */
export function pickVaried(items, n, per = 1, used = new Set()) {
  const brands = new Map(), out = [];
  for (const p of items) {
    if (out.length === n) break;
    if (used.has(p.id) || !p.images.length || (brands.get(p.brand) || 0) >= per) continue;
    brands.set(p.brand, (brands.get(p.brand) || 0) + 1);
    used.add(p.id);
    out.push(p);
  }
  return out;
}

// ---- zimné oddelenie ----
export const WINTER = [
  ['Bundy', { kat: ['bundy'], zima: true }],
  ['Lyžiarky', { kat: ['lyziarky'] }],
  ['Lyžiarske oblečenie', { kat: ['bundy', 'lyziarske-nohavice'], lyze: true }],
  ['Prilby a okuliare', { kat: ['prilby', 'okuliare'] }],
  ['Rukavice a čiapky', { kat: ['rukavice', 'ciapky'], zima: true }],
  ['Termo', { kat: ['termo'] }],
  ['Mikiny a svetre', { kat: ['mikiny', 'svetre'], zima: true }],
  ['Zimné topánky', { kat: ['topanky'], zima: true }],
].map(([name, patch]) => ({ name, filter: { ...parseFilters(), ...patch } }));

// ---- formátovanie ----
export function money(v, cur = 'EUR') {
  try { return new Intl.NumberFormat('sk-SK', { style: 'currency', currency: cur }).format(v); } catch { return `${v} ${cur}`; }
}
export const plural = (n, one, few, many) => `${n.toLocaleString('sk-SK')} ${n === 1 ? one : n >= 2 && n <= 4 ? few : many}`;
export const pieces = (n) => plural(n, 'kus', 'kusy', 'kusov');
export const isStale = (t, now = Date.now()) => t === null || now - t > STALE_MS;
export function when(t, now = Date.now()) {
  if (t === null) return 'neznámo kedy';
  const d = new Date(t), clock = d.toLocaleTimeString('sk-SK', { hour: 'numeric', minute: '2-digit' });
  const day = (x) => { const y = new Date(x); return Date.UTC(y.getFullYear(), y.getMonth(), y.getDate()) / 864e5; };
  const days = day(now) - day(t);
  if (days === 0) return `dnes o ${clock}`;
  if (days === 1) return `včera o ${clock}`;
  if (days > 1 && days < 15) return `pred ${days} dňami`;
  return d.toLocaleDateString('sk-SK');
}

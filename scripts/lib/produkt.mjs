// Z údajov obchodu vyrobí produkt podľa KONTRAKT.md alebo povie, prečo ho vynechal.
import { categoryFor, colorsFor, genderFor, isKids, isNotClothes, isRare, plain, skiFor, stylesFor, winterFor } from './triedenie.mjs';
import { composition, materialsFromTitle } from './material.mjs';

const BRANDS = { 'a.p.c.': 'A.P.C.', pompeii: 'Pompeii', 'pompeii brand': 'Pompeii', 'cp company': 'C.P. Company', stussy: 'Stüssy', adidas: 'adidas', 'adidas originals': 'adidas', 'adidas performance': 'adidas', 'adidas sportswear': 'adidas', 'nike acg': 'Nike', 'nike sb': 'Nike', 'nike sportswear': 'Nike', 'air jordan': 'Jordan', 'thinking mu': 'Thinking MU', arte: 'Arte Antwerp', 'stone island': 'Stone Island', 'by parra': 'Parra', 'columbia sportswear': 'Columbia', 'levis': "Levi's", 'boss black': 'BOSS', 'nn07': 'NN07', 'kway': 'K-Way', 'patagonia fishing': 'Patagonia', '-1 nordic denim': 'Nordic Denim', 'adidas terrex': 'adidas' };
export function cleanBrand(v) {
  let b = String(v ?? '').replace(/\s+/g, ' ').trim().replace(/\s*-\s*(?:MEN|WMN|UNI)$/, '');
  if (BRANDS[plain(b)]) return BRANDS[plain(b)];
  if (b.length >= 5 && b === b.toUpperCase() && /[AEIOUY]/.test(b) && !/\d/.test(b)) b = b.toLowerCase().replace(/(^|[\s&-])(\p{L})/gu, (_, a, c) => a + c.toUpperCase());
  return b;
}
const decode = s => String(s ?? '').replace(/&amp;/g, '&').replace(/&quot;|&#34;/g, '"').replace(/&#0?39;|&apos;/g, "'").replace(/&nbsp;/g, ' ').replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(+n));
export function cleanTitle(title, brand) {
  let t = decode(title).replace(/\s+/g, ' ').trim();
  if (plain(t).startsWith(plain(brand) + ' ') && t.length > brand.length + 4) t = t.slice(brand.length).replace(/^[\s\-–:|]+/, '');
  if (brand === 'BOSS') t = t.replace(/^(?:BOSS )?BLACK /, ''); // „BOSS Black“ je rad značky, nie farba
  if (t.length > 6 && t === t.toUpperCase()) t = t.toLowerCase().replace(/(^|[\s/(-])(\p{L})/gu, (_, a, b) => a + b.toUpperCase());
  return t;
}

const WORDS = { 'xx-small': 'XXS', 'x-small': 'XS', xsmall: 'XS', small: 'S', medium: 'M', large: 'L', 'x-large': 'XL', xlarge: 'XL', 'xx-large': 'XXL', '2x-large': 'XXL', 'xxx-large': '3XL', '2xl': 'XXL', xxxl: '3XL', '2xs': 'XXS', onesize: 'Univerzálna', 'one size': 'Univerzálna', 'one size fits all': 'Univerzálna', os: 'Univerzálna', 'o/s': 'Univerzálna', u: 'Univerzálna', uni: 'Univerzálna', univerzalna: 'Univerzálna', 'one-size': 'Univerzálna', tu: 'Univerzálna' };
export function cleanSize(s) {
  const t = decode(s).replace(/\s+/g, ' ').trim();
  const m = t.match(/^(XXS|XS|S|M|L|XL|XXL|3XL|4XL)\/\d$/i);
  if (m) return m[1].toUpperCase();
  return WORDS[plain(t)] ?? t.replace(/(\d),(\d)/g, '$1.$2').replace(/^(\d+) \/ (\d+)"?$/, '$1/$2');
}

const ORDER = ['XXS', 'XS', 'S', 'M', 'L', 'XL', 'XXL', '3XL', 'XXXL', '4XL', 'XXXXL', '5XL'];
const sortSizes = a => a.every(s => ORDER.includes(s)) ? a.sort((x, y) => ORDER.indexOf(x) - ORDER.indexOf(y)) : a;

// Najnižšia uveriteľná cena. Pod ňou ide takmer isto o chybu alebo falzifikát, preto kus vynecháme.
const LUXURY = new Set(['stone island', 'c.p. company', "arc'teryx", 'moncler', 'canada goose', 'acne studios', 'jil sander']);
export const MAX_DISCOUNT = 85;
export function priceProblem({ brand, category, price, oldPrice }) {
  if (!Number.isFinite(price) || price <= 0) return 'cena chýba';
  if (price < 3 || price > 1500) return 'cena mimo rozsahu';
  if (oldPrice != null && (oldPrice / price) > 100 / (100 - MAX_DISCOUNT)) return 'neuveriteľná zľava';
  if (category === 'bundy' && price < 10) return 'bunda podozrivo lacná';
  if (category === 'lyziarky' && price < 25) return 'lyžiarky podozrivo lacné';
  if (LUXURY.has(plain(brand)) && price < (['doplnky', 'ciapky', 'rukavice'].includes(category) ? 20 : category === 'bundy' ? 80 : 35)) return 'značka podozrivo lacná';
  return null;
}

const round2 = n => Math.round(n * 100) / 100;

/** raw: {key,title,vendor,type,tags[],body,variants:[{price,old,available,size,color}],images[],url,genderHint} */
export function buildProduct(raw, shop, checkedAt) {
  const skip = reason => ({ skip: reason });
  const tags = raw.tags ?? [], tagText = tags.join(' ; ');
  const brand = cleanBrand(raw.vendor && !shop.ownBrand ? raw.vendor : shop.brand);
  const title = cleanTitle(raw.title, brand);
  if (!brand || !title || !raw.url || !raw.images?.length) return skip('neúplné údaje');
  if (isNotClothes(title, raw.type)) return skip('nie je oblečenie');
  // Štítky opisujú aj kolekcie, preto pri deťoch stačí názov, typ a výslovný štítok pohlavia.
  if (isKids(`${title} ${raw.type} ${tags.filter(t => /^(?:gender|department|geschlecht|pohlav)/i.test(t)).join(' ')}`)) return skip('detské');
  const avail = raw.variants.filter(v => v.available && Number(v.price) > 0);
  if (!avail.length) return skip('vypredané');
  const price = Math.min(...avail.map(v => Number(v.price)));
  const same = avail.filter(v => Number(v.price) === price); // veľkosti iba za uvedenú cenu
  const olds = same.map(v => Number(v.old)).filter(o => o > price);
  const oldPrice = olds.length ? Math.min(...olds) : null;
  // Pevný druh dáva sekcia obchodu (napr. výpis lyžiarok), inak rozhoduje názov.
  const category = raw.categoryFixed ?? categoryFor(title, raw.type, tags.filter(t => /^(?:category|apparel|style|product_group|subcategory|top category)/i.test(t)).join(' ; '), raw.categoryHint);
  if (category === 'ine' && !/dress|skirt|saty|sukn|vestido|falda|swim|plavk|tracksuit|suprav|jumpsuit/.test(plain(`${title} ${raw.type}`))) return skip('neznámy druh');
  const problem = priceProblem({ brand, category, price, oldPrice });
  if (problem) return skip(problem);
  const discount = oldPrice ? Math.round((1 - price / oldPrice) * 100) : null;
  if (discount !== null ? discount < (isRare(brand) ? 5 : shop.minDiscount ?? 15) : !shop.allowNoOldPrice) return skip('malá alebo neuvedená zľava');
  const sizes = sortSizes([...new Set(same.map(v => v.size).filter(Boolean).map(cleanSize))]);
  if (sizes.length && category !== 'topanky' && sizes.every(s => /^(?:9[28]|1[0-7]\d)$/.test(s))) return skip('detské'); // výšky v cm
  const ski = raw.skiHint === true || skiFor(category, title, raw.type);
  const genderTags = tags.filter(t => t.length < 40 && !/size|collection|season|sale/i.test(t));
  const colorSrc = tags.filter(t => /^colou?r[:\-_]/i.test(t)).map(t => t.replace(/^colou?r[:\-_]/i, '')).join(' ');
  const slug = decodeURIComponent(raw.url.split(/[?#]/)[0].split('/').filter(Boolean).pop() ?? '').replace(/[-_.]+/g, ' ');
  const colors = [`${title} ${same[0].color ?? ''}`, colorSrc, slug].map(colorsFor).find(c => c.length) ?? [];
  return { product: {
    id: `${shop.id}:${raw.key}`, shop: shop.id, brand, title,
    styles: stylesFor(brand, shop.styles), category,
    gender: genderFor([title, raw.vendor ?? '', raw.type ?? '', ...genderTags], raw.genderHint ?? shop.gender ?? null),
    winter: ski || winterFor(category, title, raw.type, raw.body), ski,
    price: round2(price), oldPrice: oldPrice && round2(oldPrice), currency: shop.currency ?? 'EUR', discount,
    sizes,
    colors, materials: [...new Set([...materialsFromTitle(title, slug), ...composition(raw.body) ?? []])],
    images: [...new Set(raw.images)].slice(0, 4), url: raw.url, checkedAt,
    ...(raw.stockUnknown ? { stockUnknown: true } : {}),
    ...(oldPrice && shop.oldPriceType ? { oldPriceType: shop.oldPriceType } : {}),
  } };
}

export function dedupe(products) {
  const best = new Map();
  for (const p of products) {
    const key = plain(`${p.brand}|${p.title}|${p.colors.join()}`).replace(/[^a-z0-9|]+/g, '');
    const prev = best.get(key);
    if (!prev || eur(p) < eur(prev)) best.set(key, p);
  }
  return [...best.values()];
}
export const eur = p => p.priceEur ?? p.price;

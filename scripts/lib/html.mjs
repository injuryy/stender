// Čítačky výpisov obchodov bez otvoreného katalógu. Každá dostane HTML jednej stránky a vráti „raw“ produkty.
// stockUnknown = výpis nehovorí nič o sklade alebo o veľkostiach.
const decode = s => String(s ?? '').replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCodePoint(parseInt(h, 16))).replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(+d))
  .replace(/&nbsp;/g, ' ').replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&gt;/g, '>').replace(/&lt;/g, '<').replace(/&amp;/g, '&');
const text = s => decode(String(s ?? '').replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ').trim();
const get = (s, re) => s.match(re)?.[1] ?? null;
/** „1 249,90 €“, „EUR 75.00“, „1.249,00 €“ → číslo. Iná mena než EUR → null. */
export function euro(s) {
  const t = decode(s ?? '').replace(/\s+/g, '');
  if (!/€|EUR/i.test(t)) return null;
  let n = t.match(/\d[\d.,]*/)?.[0]?.replace(/[.,]$/, '');
  if (!n) return null;
  if (/[.,]\d{1,2}$/.test(n)) n = n.slice(0, n.search(/[.,]\d{1,2}$/)).replace(/[.,]/g, '') + '.' + n.match(/\d+$/)[0];
  else n = n.replace(/[.,]/g, '');
  return Number(n);
}
const blocks = (html, re) => html.replace(/\s+/g, ' ').split(re).slice(1);
// Pred hlavným odkazom môžu byť odkazy na iné farby toho istého kusu.
const fromMain = b => b.includes('class="product-link"') ? b.slice(b.lastIndexOf('<a ', b.indexOf('class="product-link"'))) : b;
const item = (base, o) => {
  if (!o.title || !o.url || !o.price) return null;
  const url = new URL(decode(o.url), base);
  url.hash = '';
  const sizes = (o.available == null ? [] : o.sizes ?? []).map(text).filter(Boolean);
  return {
    key: o.key ?? url.pathname.replace(/^\/|\/$|\.html?$/g, '').split('/').pop(), title: text(o.title), vendor: text(o.vendor), type: o.type ?? '', tags: o.tags ?? [], body: '',
    variants: (sizes.length ? sizes : [null]).map(size => ({ price: o.price, old: o.old ?? null, available: o.available !== false, size, color: o.color ?? null })),
    images: (o.images ?? []).filter(Boolean).map(i => new URL(decode(i), base).href), url: url.href, stockUnknown: o.available == null,
  };
};
const list = (base, arr) => arr.map(o => item(base, o)).filter(Boolean);

// Viacslovné značky, ktoré sa z názvu nedajú odhadnúť podľa prvého slova.
const LONG = ['Dalbello', 'Black Diamond', 'La Sportiva', 'Rossignol', 'Polo Ralph Lauren', 'Peak Performance', 'Helly Hansen', 'Jack Wolfskin', 'Salewa', 'Under Armour', 'The North Face', 'Sweet Protection'];
const firstBrand = t => LONG.find(b => t.toLowerCase().startsWith(b.toLowerCase() + ' ')) ?? t.split(' ')[0];

export const PARSERS = {
  careofcarl: (html, base) => list(base, blocks(html, /<article class="product-cell/).map(b => {
    const label = decode(get(b, /aria-label="([^"]+)"/));
    const m = label.match(/^(.*), Regular price ([\d\s.,]+€), Reduced price ([\d\s.,]+€)$/);
    if (!m) return {};
    const track = text(get(b, /aria-label="((?:Men|Women|Unisex)?)[^"]*" tabindex="-1" data-track/) ?? '');
    return { title: m[1], price: euro(m[3]), old: euro(m[2]), vendor: get(b, /id="product-brand-[^"]*"[^>]*>([^<]+)</), url: get(b, /href="(\/en\/[^"]+)" class="product__img/), tags: track ? [`gender:${track}`] : [],
      images: [get(b, /class="product_img--standard"[^>]*? src="([^"]+)"/)], sizes: [...b.matchAll(/<span class="product__item *" data-id="[^"]*">([^<]+)</g)].map(x => x[1]), available: /product__item *"/.test(b) ? true : null };
  })),

  footshop: (html, base) => {
    const raw = get(html, /data-hypernova-key="ProductListing"[^>]*><!--([\s\S]*?)-->\s*<\/script>/);
    if (!raw) throw new Error('Výpis nemá údaje o výrobkoch');
    const found = [];
    (function walk(n) { if (Array.isArray(n)) n.forEach(walk); else if (n && typeof n === 'object') { if (n.price?.value && n.manufacturer && n.url && n.name) found.push(n); else Object.values(n).forEach(walk); } })(JSON.parse(raw.replace(/&gt;/g, '>')));
    const g = c => /^(?:Pánsk|Men)/i.test(c) ? ['gender:men'] : /^(?:Dámsk|Women)/i.test(c) ? ['gender:women'] : /^(?:Detsk|Kid)/i.test(c) ? ['gender:kids'] : [];
    return list(base, found.filter(p => p.price.currency_code === 'EUR').map(p => ({
      key: String(p.id), title: p.title || p.name, vendor: p.manufacturer.name, price: p.price.value, old: p.price.value_without_reduction, url: `/sk/${p.url}`, type: p.main_category?.name_en ?? '',
      tags: [...g(p.main_category?.name ?? ''), `color:${p.color_en ?? ''}`], color: p.color_en, images: [p.image, p.last_image], sizes: (p.attributes?.variants ?? []).map(v => v.name), available: p.in_stock === true && !p.sold_out,
    })));
  },

  skatedeluxe: (html, base) => list(base, blocks(html, /<div class="listing-product" ?>/).map(b => ({
    title: `${text(get(b, /class="listing-product-manufacturer ?">(.*?)<\/div>/))} ${text(get(b, /class="listing-product-name ?">(.*?)<\/div>/))}`, vendor: get(b, /class="listing-product-manufacturer ?">(.*?)<\/div>/),
    color: get(b, /title="[^"]*\(([^")]+)\)"/), price: euro(text(get(b, /listing-product-price-new[^>]*>(.*?)<\/div>/))), old: euro(text(get(b, /listing-product-price-old[^>]*>(.*?)<\/div>/))),
    url: get(b, /<a href="([^"]+\/en\/p\/[^"]+)"/), images: (get(b, /data-sources="([^"]+)"/) ?? '').split(/,(?=https:)/).slice(0, 3), available: null,
  }))),

  edwin: (html, base) => list(base, blocks(html, /<li class="item product product-item"/).map(b => ({
    title: text(get(b, /product-item-link"[^>]*>(.*?)<\/a>/)), vendor: 'Edwin', price: Number(get(b, /data-price-amount="([\d.]+)" data-price-type="finalPrice"/)), old: Number(get(b, /data-price-amount="([\d.]+)" data-price-type="oldPrice"/)) || null,
    color: get(b, /product-card__desc"> ?<span>(.*?)<\/span>/), url: get(b, /product-item-link" href="([^"]+)"/), tags: [`gender:${get(b, /category&quot;:&quot;(\w+)/) ?? ''}`], images: [get(b, /src="(https:\/\/edwin-europe\.com\/media[^"]+)"/)], available: null,
  }))),

  // wpj.cz: Horsefeathers a Meatfly. MOC/DMOC je iba odporúčaná cena, preto ju za starú cenu nepovažujeme.
  wpj: (html, base) => list(base, blocks(html, /<div class="catalog-outer">/).map(fromMain).map(b => {
    const priceBox = get(b, /<p class="price">(.*?)<\/p>/) ?? '';
    return {
      title: get(b, /<h3[^>]*title[^>]*>(.*?)<\/h3>/) ?? get(b, /<p class="title">(.*?)<\/p>/), vendor: null, price: euro(get(priceBox, /<strong>(.*?)<\/strong>/)),
      old: euro(get(priceBox.replace(/<span class="dmoc-price">.*$/, ''), /<del[^>]*>(.*?)<\/del>/)), url: get(b, /<a href="(\/[^"]+_z\d+\/)/), images: [get(b, /data-src="([^"]+)"/), get(b, /data-rotator="([^"]+)"/)],
      sizes: [...b.matchAll(/class="catalog-variation-item[^"]*"[^>]*>(.*?)<\/a>/g)].map(m => m[1]), available: /class="delivery delivery-0"/.test(b) ? true : /class="delivery/.test(b) || /"availability":"(?!skladom)/i.test(b) ? false : null,
    };
  })),

  bushman: (html, base) => list(base, blocks(html, /<li class="list-products__item /).map(b => ({
    title: get(b, /info__title">(.*?)<\/h2>/), vendor: 'Bushman', price: euro(get(b, /item__main">([^<]+)</)), old: euro(get(b, /item__old">([^<]+)</)), url: get(b, /data-url="([^"]+)"/), images: [get(b, /data-src="([^"]+)"/)],
    sizes: [...b.matchAll(/in-badge--product-list">([^<]+)</g)].map(m => m[1]), available: /availability__text"[^>]*> ?skladom/i.test(b),
  }))),

  // Next.js výpis: veľkosti lyžiarok sú v milimetroch (265 = mondopoint 26.5).
  sportrysy: (html, base) => {
    const d = JSON.parse(get(html, /__NEXT_DATA__"[^>]*>([\s\S]*?)<\/script>/) ?? 'null');
    const ps = d?.props?.pageProps?.data?.productCategoryData?.products?.products;
    if (!ps) throw new Error('Výpis nemá údaje o výrobkoch');
    return list(base, ps.filter(p => p.currency === 'EUR').map(p => ({
      key: p.product_publish_url, title: p.name, vendor: p.brand, price: p.main_good_price, old: p.main_good_oldprice, url: `/${p.product_publish_url}`,
      tags: /^(Pánsk|Dámsk|Detsk|Junior)/i.test(p.description ?? '') ? [`gender:${p.description.split(' ')[0]}`] : [],
      images: [`/_next/image?url=${encodeURIComponent(`https://www.sportrysy.sk/api-eshop/v1/image?query=${encodeURIComponent(p.picture)}&width=266&height=248&webp=1`)}&w=640&q=75`],
      sizes: (p.stockAttribs ?? []).filter(a => a.uniqid === 'VELKOST' && a.order_available).map(a => /^[23]\d[05]$/.test(a.value) ? String(a.value / 10) : a.value), available: p.main_good_availability?.avail_uniqid === 'ONSTOCK',
    })));
  },

  sportokay: (html, base) => list(base, blocks(html, /<article class="b_catalog-product-list-item /).map(b => {
    const title = text(get(b, /__product-name"[^>]*>(.*?)<\/span>/));
    return { title, vendor: firstBrand(title), price: euro(get(b, /special-price">.*?class="price"[^>]*>([^<]+)</)), old: euro(get(b, /old-price">.*?class="price"[^>]*>([^<]+)</)), url: get(b, /<a href="([^"#]+)[^"]*" data-url-type="product-view"/),
      images: [get(b, /(https:\/\/cdn-www\.sportokay\.com\/__imgproxy\/[^" ]+)/)], available: null };
  })),

};

export async function readHtml(shop, http, log) {
  const parse = PARSERS[shop.parser], out = new Map(); let ok = 0, lastErr;
  for (const l of shop.lists) {
    const page = typeof l === 'string' ? { url: l } : l;
    try {
      const r = await http.text(page.url);
      const items = parse(r.body, r.url);
      if (items.length) ok++; else log(`${shop.id}: prázdny výpis ${page.url}`);
      for (const p of items) if (!out.has(p.key)) out.set(p.key, { ...p, vendor: p.vendor || page.brand || shop.brand, genderHint: page.gender, categoryFixed: page.category, skiHint: page.ski });
    } catch (e) { lastErr = e; log(`${shop.id}: ${e.message}`); if ([401, 403, 429].includes(e.status)) throw e; }
  }
  if (!ok) throw lastErr ?? new Error('Výpisy sú prázdne, obchod asi zmenil stránku');
  return [...out.values()];
}

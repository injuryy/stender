// Čítačky obchodov. Každá vráti pole „raw“ produktov pre buildProduct().
import { readHtml } from './html.mjs';

const strip = h => String(h ?? '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').slice(0, 3000);
const width = src => /cdn\.shopify\.com|\/cdn\/shop\//.test(src) ? src + (src.includes('?') ? '&' : '?') + 'width=700' : src;

export function parseShopify(json, base, hint = {}) {
  if (!Array.isArray(json?.products)) throw new Error('V odpovedi chýba zoznam produktov');
  return json.products.map(p => {
    const names = (p.options ?? []).map(o => o.name);
    const si = names.findIndex(n => /size|talla|gr(?:ö|oe)(?:ß|ss)e|taille|ve[ľl]kos|velikost|taglia/i.test(n));
    const ci = names.findIndex(n => /colou?r|farb|couleur|barva/i.test(n));
    return {
      key: p.handle, title: p.title, vendor: p.vendor, type: p.product_type ?? '',
      tags: Array.isArray(p.tags) ? p.tags : String(p.tags ?? '').split(/,\s*/), body: strip(p.body_html),
      variants: (p.variants ?? []).map(v => ({ price: v.price, old: v.compare_at_price, available: v.available === true, size: si >= 0 ? v[`option${si + 1}`] : null, color: ci >= 0 ? v[`option${ci + 1}`] : null })),
      images: (p.images ?? []).map(i => width(i.src)), url: `${base}/products/${encodeURIComponent(p.handle)}`,
      genderHint: hint.gender, categoryHint: hint.category,
    };
  });
}

// Katalóg musí byť v tej istej mene a cene, akú vidí návštevník na stránke výrobku.
export function checkShopifyPage(html, expectedCurrency, price) {
  const cur = html.match(/Shopify\.currency\s*=\s*\{\s*"active"\s*:\s*"([A-Z]{3})"/)?.[1];
  if (cur !== expectedCurrency) throw new Error(`Stránka obchodu ukazuje menu ${cur ?? 'neznámu'}, nie ${expectedCurrency}`);
  const cents = Math.round(Number(price) * 100), whole = (cents / 100).toFixed(2);
  const forms = [whole, whole.replace('.', ','), String(cents), ...(cents % 100 ? [] : [String(cents / 100) + '.0'])];
  if (!forms.some(f => new RegExp(`(?<![\\d.,])${f.replace('.', '\\.')}(?!\\d)`).test(html))) throw new Error('Cena v katalógu nesedí so stránkou výrobku');
}

// Obchod si v /agents.md určuje pravidlá pre programy. Ak žiada podpísané požiadavky (Web Bot Auth), ktoré nevieme poslať, nečítame ho.
export function agentsAllow(md) {
  if (/No Authentication Required/i.test(md)) return true;
  return !/must use \[?Web Bot Auth/i.test(md);
}

export async function readShopify(shop, http, log) {
  const md = await http.text(new URL('/agents.md', shop.base).href).catch(e => { if (e.status === 404) return { body: '' }; throw e; });
  if (!agentsAllow(md.body)) throw new Error('Obchod v agents.md nedovoľuje čítanie bez overenia');
  const out = new Map(); let ok = 0, lastErr;
  for (const c of shop.collections) {
    const col = typeof c === 'string' ? { handle: c } : c;
    try {
      for (let page = 1; page <= (col.pages ?? 1); page++) {
        const { data } = await http.json(`${shop.base}/collections/${col.handle}/products.json?country=SK&limit=250${page > 1 ? `&page=${page}` : ''}`);
        const items = parseShopify(data, shop.base, col);
        for (const p of items) if (!out.has(p.key)) out.set(p.key, p);
        if (items.length) ok++;
        if (items.length < 250) break;
      }
    } catch (e) { lastErr = e; log(`${shop.id}/${col.handle}: ${e.message}`); if ([401, 403, 429].includes(e.status)) throw e; }
  }
  if (!ok) throw lastErr ?? new Error('Všetky kolekcie sú prázdne');
  const sample = [...out.values()].find(p => p.variants.some(v => v.available && Number(v.price) > 0));
  if (sample) {
    const { body } = await http.text(sample.url + (sample.url.includes('?') ? '&' : '?') + 'country=SK'); // ceny pre Slovensko, aj keď čítame z inej krajiny
    checkShopifyPage(body, shop.currency ?? 'EUR', sample.variants.find(v => v.available && Number(v.price) > 0).price);
  }
  return [...out.values()];
}

export function jsonLd(html) {
  const out = [];
  const walk = n => { if (Array.isArray(n)) n.forEach(walk); else if (n && typeof n === 'object') { out.push(n); if (n['@graph']) walk(n['@graph']); if (n.mainEntity) walk(n.mainEntity); } };
  for (const m of html.matchAll(/<script[^>]*application\/ld\+json[^>]*>([\s\S]*?)<\/script>/gi)) { try { walk(JSON.parse(m[1].trim())); } catch { /* pokazený blok preskočíme */ } }
  return out;
}
const isType = (n, t) => [n['@type']].flat().includes(t);
const num = v => v == null || v === '' ? null : Number(String(v).replace(/\s/g, '').replace(',', '.'));
export function parseJsonLd(html, url, currency = 'EUR', hint = {}) {
  const root = jsonLd(html).find(n => isType(n, 'ProductGroup') || isType(n, 'Product'));
  if (!root) throw new Error('Stránka nemá údaje o výrobku');
  const items = root.hasVariant ? [root.hasVariant].flat() : [root];
  const variants = [];
  for (const it of items) for (const o of [it.offers].flat().filter(Boolean).flatMap(o => o.offers ?? [o])) {
    const specs = [o.priceSpecification].flat().filter(Boolean);
    const list = specs.find(s => /ListPrice|StrikethroughPrice|MSRP/.test(s.priceType ?? ''));
    const sale = specs.find(s => s !== list);
    if ((o.priceCurrency ?? sale?.priceCurrency) !== currency) continue;
    variants.push({ price: num(o.price ?? o.lowPrice ?? sale?.price), old: num(list?.price), available: /InStock|LimitedAvailability|OnlineOnly/i.test(o.availability ?? ''), size: [it.size ?? o.size].flat()[0]?.name ?? [it.size ?? o.size].flat()[0] ?? null, color: it.color ?? root.color ?? null });
  }
  const old = hint.oldPriceRe && num(html.match(hint.oldPriceRe)?.[1]);
  if (old) for (const v of variants) v.old ??= old;
  if (hint.sizesRe) { const sizes = [...html.matchAll(hint.sizesRe)].map(m => m[1].trim()); if (sizes.length && variants.length === 1) variants.push(...sizes.map(size => ({ ...variants[0], size }))); }
  return {
    key: new URL(url).pathname.replace(/^\/|\/$|\.html?$/g, '').replace(/\//g, '_'), title: root.name, vendor: root.brand?.name ?? (typeof root.brand === 'string' ? root.brand : ''),
    type: typeof root.category === 'string' ? root.category : '', tags: [], body: strip(root.description), variants,
    images: [root.image ?? items[0]?.image].flat().filter(Boolean).map(i => typeof i === 'string' ? i : i.url ?? i.contentUrl).filter(Boolean).map(i => new URL(i, url).href),
    url, genderHint: hint.gender, categoryHint: hint.category,
  };
}

export async function readJsonLd(shop, http, log) {
  const out = []; let bad = 0, lastErr;
  for (const l of shop.lists) {
    const { body, url } = await http.text(l.url);
    const links = [...new Set([...body.matchAll(shop.linkRe)].map(m => new URL(m[1].replace(/&amp;/g, '&'), url).href))].slice(0, l.max ?? 25);
    for (const u of links) {
      try { const r = await http.text(u); out.push(parseJsonLd(r.body, r.url, shop.currency ?? 'EUR', { ...shop, ...l })); }
      catch (e) { bad++; lastErr = e; log(`${shop.id}: ${e.message}`); if ([401, 403, 429].includes(e.status)) throw e; }
    }
  }
  if (!out.length) throw lastErr ?? new Error('Zoznam výrobkov je prázdny');
  if (bad > out.length) throw new Error(`Väčšina výrobkov sa nedala prečítať (${lastErr.message})`);
  return out;
}
export const READERS = { shopify: readShopify, jsonld: readJsonLd, html: readHtml };

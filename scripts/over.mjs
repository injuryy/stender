// Náhodná kontrola: otvorí stránky výrobkov a porovná cenu, sklad a odkaz s data/ponuky.json. Použitie: npm run over -- 15
import { readFile } from 'node:fs/promises';
import { client } from './lib/siet.mjs';
import { jsonLd } from './lib/zdroje.mjs';
const d = JSON.parse(await readFile(new URL('../data/ponuky.json', import.meta.url), 'utf8'));
const n = Number(process.argv[2]) || 15, by = new Map(), clients = new Map();
for (const p of d.products.toSorted(() => Math.random() - 0.5)) by.set(p.shop, [...(by.get(p.shop) ?? []), p]);
const sample = [];
while (sample.length < Math.min(n, d.products.length)) for (const l of by.values()) if (l.length && sample.length < n) sample.push(l.pop());
let good = 0;
for (const p of sample) {
  const http = clients.get(p.shop) ?? client(); clients.set(p.shop, http);
  try {
    const { url, body } = await http.text(p.url);
    const nodes = jsonLd(body), offers = [];
    JSON.stringify(nodes, (k, v) => { if (v && typeof v === 'object' && !Array.isArray(v) && (v['@type'] === 'Offer' || v['@type'] === 'AggregateOffer')) offers.push(v); return v; });
    const prices = [...new Set(offers.map(o => Number(o.price ?? o.lowPrice ?? [o.priceSpecification].flat()[0]?.price)).filter(Boolean))];
    const cur = [...new Set(offers.map(o => o.priceCurrency ?? [o.priceSpecification].flat()[0]?.priceCurrency).filter(Boolean))];
    const stock = offers.some(o => /InStock|LimitedAvailability|OnlineOnly/i.test(o.availability ?? ''));
    // Údaje v JSON-LD často opisujú len prvú veľkosť, preto pri Shopify overíme sklad po veľkostiach.
    let sizes = null, ldOk = prices.some(x => Math.abs(x - p.price) < 0.01);
    if (/\/products\//.test(p.url) && /Shopify/.test(body)) {
      const { data } = await http.json(p.url + '.js');
      const av = data.variants.filter(v => v.available && v.price === Math.round(p.price * 100));
      sizes = p.sizes.length ? av.length === p.sizes.length : av.length > 0;
    }
    const text = body.replace(/<(script|style)[\s\S]*?<\/\1>/g, ' ').replace(/<[^>]+>/g, ' ').replace(/&nbsp;|&#160;/g, ' ').replace(/&euro;/g, '€');
    const num = p.price.toFixed(2).replace('.', '[.,]') + (Number.isInteger(p.price) ? '|' + p.price : '');
    const visible = new RegExp(`(?:€|EUR)\\s?(?:${num})(?![\\d.,]\\d)|(?<![\\d.,])(?:${num})\\s?(?:€|EUR)`).test(text);
    const pageCur = body.match(/Shopify\.currency\s*=\s*\{\s*"active"\s*:\s*"([A-Z]{3})"/)?.[1] ?? (cur.join() || (visible ? 'EUR' : '?'));
    // Bez údajov o sklade v JSON-LD hľadáme slová na stránke; null = nedá sa zistiť.
    const words = /skladom|na sklade|in stock|add to (?:cart|bag|basket)|pridať do košíka|do košíka|in den warenkorb|do nákupného košíka/i.test(text) ? 'podľa textu' : null;
    const inStock = sizes ?? (offers.length ? stock : words), name = body.match(/<title[^>]*>([^<]+)/i)?.[1]?.replace(/\s+/g, ' ').trim();
    const ok = pageCur === p.currency && (visible || ldOk) && inStock;
    if (ok) good++;
    console.log(`${ok ? 'OK ' : 'ZLE'} ${p.shop} | ${p.brand} ${p.title} | dáta ${p.price} ${p.currency}, veľkosti ${p.sizes.join('/') || '-'} | mena stránky ${pageCur}, cena viditeľná ${visible}, JSON-LD ${prices.join('/') || '-'} ${cur}, sklad a veľkosti ${inStock} | ${name} | ${url}`);
  } catch (e) { console.log(`ZLE ${p.shop} | ${p.title} | ${e.message}`); }
}
console.log(`${good}/${sample.length} sedí`);

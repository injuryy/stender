// Materiál kusu: z názvu (rifľovina, fleece…) a zo zloženia v popise („80 % bavlna, 20 % polyester“).
import { plain } from './triedenie.mjs';
import { client } from './siet.mjs';

const FROM_TITLE = [
  ['rifľovina', /\b(?:denim|jeans?|rifle|riflov\w*)\b/],
  ['menčester', /\b(?:corduroy|cord|mencestr\w*|mencester)\b/],
  ['fleece', /\b(?:\w*fleece|sherpa|flisov\w*)\b/],
  ['flanel', /\b(?:flannel|flanel\w*)\b/],
  ['softshell', /\bsoft ?shell\w*/],
  ['semiš', /\b(?:suede|semis\w*|nubuck)\b/],
  ['koža', /(?<!\b(?:faux|vegan|eco|fake) )\bleather\b(?! look)|\bkozen\w*/],
  ['vlna', /\b(?:\w*wool(?:len)?|merino|cashmere|kasmir\w*|mohair|alpaca|tweed|vln\w+)\b/],
  ['ľan', /\b(?:linen|lanov\w*)\b/],
  ['bavlna', /\b(?:cotton|bavln\w*)\b/],
  ['nylon', /\b(?:nylon|ripstop)\b/],
];
export function materialsFromTitle(...texts) {
  const s = plain(texts.join(' ')).replace(/[-_/]+/g, ' ');
  return FROM_TITLE.filter(([, re]) => re.test(s)).map(([n]) => n);
}

const FIBRES = [
  ['bavlna', 'cotton|bavln\\w*|baumwolle'], ['vlna', '(?:lambs)?wool|merino\\w*|cashmere|vln\\w*|kasmir\\w*|alpa[ck]a|mohair|wolle'], ['ľan', 'linen|lan(?:u|om)?|flax'],
  ['polyester', 'polyester\\w*'], ['nylon', 'nylon\\w*|polyamid\\w*'], ['viskóza', 'visco[sz]e|viskoz\\w*|lyocell?\\w*|tencel|modal|rayon'],
  ['koža', 'leather|koz[ae]|cow ?hide'], ['', 'elast\\w*|spandex|lycra|polyuret\\w*|pu|acryl\\w*|akryl\\w*|polypropylen\\w*|polyethylen\\w*|hemp|konop\\w*|silk|hodvab\\w*|other fib\\w*|ine vlakn\\w*|paper|down|feathers?|econyl|cupro|acetat\\w*'],
];
const QUALIFIER = '(?:(?:organic|recycled|recyklovan\\w*|organick\\w*|bio|virgin|pure|new|combed|certified|regenerative|extra|fine|extrafine|soft|supima|pima|ecotec|merino|lamb|lambs|cisteho|cista|cisty|zo?|z)[ -]+){0,3}';
const PART = new RegExp(`(\\d{1,3}) ?% ?(?:of )?${QUALIFIER}(${FIBRES.map(([, f]) => f).join('|')})\\b`, 'g');
const fibre = w => FIBRES.find(([, f]) => new RegExp(`^(?:${f})$`).test(w))?.[0] ?? '';

/** Prvé zloženie, ktoré spolu dáva presne 100 %. Inak nič: zľavy a cudzie výrobky na stránke tak neprejdú. */
export function composition(text) {
  const s = plain(text).replace(/\s+/g, ' ');
  const parts = [...s.matchAll(PART)].map(m => ({ n: +m[1], f: fibre(m[2]), at: m.index, end: m.index + m[0].length }));
  for (let i = 0; i < parts.length; i++) {
    let sum = 0;
    for (let j = i; j < parts.length && (j === i || parts[j].at - parts[j - 1].end < 40); j++) {
      sum += parts[j].n;
      if (sum > 100) break;
      if (sum === 100) return [...new Set(parts.slice(i, j + 1).filter(p => p.n >= 25 && p.f).sort((a, b) => b.n - a.n).map(p => p.f))];
    }
  }
  return null;
}
export const pageText = html => html.replace(/<(script|style|noscript)\b[\s\S]*?<\/\1>/gi, ' ').replace(/<[^>]+>/g, ' ').replace(/&nbsp;|&#160;/g, ' ').replace(/&amp;/g, '&').replace(/\s+/g, ' ');

const NO_FABRIC = new Set(['lyziarky', 'okuliare', 'prilby']);
/** Doplní zloženie zo stránok výrobkov. Každý kus sa číta iba raz, výsledok ostáva v cache {id: [materiály]}. */
export async function addMaterials(products, { shops, cache = {}, perShop = 90, makeClient = client, log = () => {} }) {
  const next = {};
  const merge = (p, m) => { p.materials = [...new Set([...(p.materials ?? []), ...m])]; };
  await Promise.all(shops.map(async shop => {
    const mine = products.filter(p => p.shop === shop.id && !NO_FABRIC.has(p.category));
    const http = makeClient();
    let read = 0, failed = 0;
    for (const p of mine) {
      if (cache[p.id]) { next[p.id] = cache[p.id]; merge(p, cache[p.id]); continue; }
      // Shopify má popis už v katalógu, stránku čítame iba vtedy, keď v ňom materiál nebol.
      if ((shop.type === 'shopify' && p.materials?.length) || shop.noDetail || read >= perShop || failed >= 3) continue;
      try { read++; const { body } = await http.text(p.url); next[p.id] = composition(pageText(body)) ?? []; merge(p, next[p.id]); failed = 0; }
      catch (e) { failed = [401, 403, 429].includes(e.status) ? 3 : failed + 1; log(`${shop.id}: materiál ${e.message}`); }
    }
    log(`${shop.id}: materiál pri ${mine.filter(p => p.materials?.length).length} z ${mine.length}, nových stránok ${read}`);
  }));
  return next;
}

import { mkdir, readFile, rename, writeFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { client } from './lib/siet.mjs';
import { buildProduct, dedupe } from './lib/produkt.mjs';
import { READERS } from './lib/zdroje.mjs';
import { pick, score } from './lib/vyber.mjs';
import { SHOPS } from './obchody.mjs';
import { LINKS } from './odkazy.mjs';
import { addMaterials } from './lib/material.mjs';

const OUT = resolve(dirname(fileURLToPath(import.meta.url)), '../data/ponuky.json');

export async function ecbRates(currencies, http = client()) {
  const { body } = await http.text('https://www.ecb.europa.eu/stats/eurofxref/eurofxref-daily.xml');
  const rate = { date: body.match(/time=['"]([\d-]+)/)?.[1] };
  for (const c of currencies) {
    const r = Number(body.match(new RegExp(`currency=['"]${c}['"] rate=['"]([\\d.]+)`))?.[1]);
    if (!r) throw new Error(`Kurz ${c} chýba`);
    rate[c] = Math.round(1e6 / r) / 1e6; // koľko EUR je 1 jednotka meny
  }
  return rate;
}

/** Prečíta jeden obchod. Pri chybe vráti staré kusy so starým časom. */
export async function updateShop(shop, prev, { http = client(), now = () => new Date().toISOString(), log = () => {}, readers = READERS } = {}) {
  const oldItems = (prev?.products ?? []).filter(p => p.shop === shop.id);
  const oldShop = (prev?.shops ?? []).find(s => s.id === shop.id);
  const meta = { id: shop.id, name: shop.name, url: shop.url, shipsToSk: true, shippingNote: shop.shippingNote ?? null, trust: shop.trust };
  const started = Date.now();
  try {
    const raw = await readers[shop.type](shop, http, log);
    const checkedAt = now(), skipped = {};
    let items = [];
    for (const r of raw) {
      const b = buildProduct(r, shop, checkedAt);
      if (b.product) items.push(b.product); else skipped[b.skip] = (skipped[b.skip] ?? 0) + 1;
    }
    if (shop.maxNoOldPrice != null) {
      let n = 0;
      items = items.sort((a, b) => score(b) - score(a)).filter(p => p.oldPrice || n++ < shop.maxNoOldPrice);
    }
    if (!items.length) throw new Error('Nenašiel sa ani jeden vhodný kus');
    if (oldItems.length >= 20 && items.length < oldItems.length * 0.25) throw new Error(`Podozrivo málo kusov (${items.length}, naposledy ${oldItems.length})`);
    log(`${shop.id}: ${raw.length} prečítaných, ${items.length} vhodných, ${http.count} požiadaviek, ${Math.round((Date.now() - started) / 1000)} s, vynechané ${JSON.stringify(skipped)}`);
    return { shop: { ...meta, checkedAt, status: 'ok', error: null }, fresh: items, kept: [] };
  } catch (e) {
    log(`${shop.id}: CHYBA ${e.message}`);
    return { shop: { ...meta, checkedAt: oldShop?.checkedAt ?? null, status: 'chyba', error: e.message }, fresh: [], kept: oldItems };
  }
}

export async function update({ shops = SHOPS, links = LINKS, prev = null, limits = {}, rates = ecbRates, now = () => new Date().toISOString(), ...opts } = {}) {
  // Rôzne obchody naraz (najviac 4), každý má vlastného klienta s pauzami.
  const results = new Array(shops.length); let next = 0;
  await Promise.all(Array.from({ length: Math.min(4, shops.length) }, async () => { while (next < shops.length) { const i = next++; results[i] = await updateShop(shops[i], prev, { now, ...opts }); } }));
  const kept = results.flatMap(r => r.kept);
  let fresh = results.flatMap(r => r.fresh), rate = prev?.rate;
  const foreign = [...new Set(fresh.map(p => p.currency).filter(c => c !== 'EUR'))];
  if (foreign.length) {
    try { rate = { ...rate, ...await rates(foreign) }; } catch (e) { if (!foreign.every(c => rate?.[c])) throw e; }
    fresh = fresh.map(p => p.currency === 'EUR' ? p : { ...p, priceEur: Math.round(p.price * rate[p.currency] * 100) / 100 });
  }
  const keptIds = new Set(kept.map(p => p.id));
  const max = Math.max(0, (limits.max ?? 520) - kept.length);
  const chosen = pick(dedupe(fresh.filter(p => !keptIds.has(p.id))), { ...limits, max });
  const products = [...chosen, ...kept].sort((a, b) => score(b) - score(a));
  if (!products.length) throw new Error('Žiadny obchod nedal údaje, súbor nemením.');
  return { updatedAt: now(), ...(foreign.length || products.some(p => p.currency !== 'EUR') ? { rate } : {}), shops: results.map(r => r.shop), products, links };
}

export async function save(path, data) {
  await mkdir(dirname(path), { recursive: true });
  await writeFile(path + '.tmp', JSON.stringify(data, null, 1) + '\n');
  await rename(path + '.tmp', path); // nikdy nenechá napoly zapísaný súbor
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const t = Date.now();
  let prev = null;
  try { prev = JSON.parse(await readFile(OUT, 'utf8')); } catch (e) { if (e.code !== 'ENOENT') { console.error(`Starý súbor sa nedá prečítať, nič nemením: ${e.message}`); process.exit(1); } }
  try {
    // VEREJNE=1: verzia na web. Obchody označené ibaDoma sa nečítajú, sú tam iba ako odkaz.
    const web = process.env.VEREJNE === '1';
    const data = await update({
      prev, log: m => console.log(m),
      shops: web ? SHOPS.filter(s => !s.ibaDoma) : SHOPS,
      links: web ? [...LINKS, ...SHOPS.filter(s => s.ibaDoma).map(s => ({ brand: s.name, style: s.styles[0], label: s.id === 'sportokay' ? 'Lyžiarky a lyžovanie' : 'Výpredaj', url: s.url, note: 'bez cien: iba odkaz na obchod' }))] : LINKS,
    });
    const matFile = resolve(dirname(OUT), 'materialy.json');
    const cache = await readFile(matFile, 'utf8').then(JSON.parse).catch(() => ({})); // zlá cache sa iba načíta nanovo
    await save(matFile, await addMaterials(data.products, { shops: SHOPS, cache, log: m => console.log(m) }));
    await save(OUT, data);
    const c = f => data.products.filter(f).length;
    console.log(`Hotovo za ${Math.round((Date.now() - t) / 1000)} s: ${data.products.length} kusov | casual ${c(p => p.styles.includes('casual'))}, mestský ${c(p => p.styles.includes('mestsky'))}, underground ${c(p => p.styles.includes('underground'))} | zima ${c(p => p.winter)}, lyže ${c(p => p.ski)}`);
    const bad = data.shops.filter(s => s.status !== 'ok');
    if (bad.length) console.log(`Chyby (ostali staré ceny): ${bad.map(s => `${s.name}: ${s.error}`).join('; ')}`);
  } catch (e) { console.error(e.message); process.exit(1); }
}

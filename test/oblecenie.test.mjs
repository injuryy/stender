import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { client, parseRobots, robotsAllows } from '../scripts/lib/siet.mjs';
import { PARSERS, euro } from '../scripts/lib/html.mjs';
import { agentsAllow, checkShopifyPage, parseJsonLd, parseShopify } from '../scripts/lib/zdroje.mjs';
import { buildProduct, cleanSize, dedupe, priceProblem } from '../scripts/lib/produkt.mjs';
import { categoryFor, genderFor, isKids, skiFor, stylesFor, winterFor } from '../scripts/lib/triedenie.mjs';
import { addMaterials, composition, materialsFromTitle } from '../scripts/lib/material.mjs';
import { colorsFor } from '../scripts/lib/triedenie.mjs';
import { pick } from '../scripts/lib/vyber.mjs';
import { update } from '../scripts/aktualizuj.mjs';
import { SHOPS } from '../scripts/obchody.mjs';

const fx = n => readFile(new URL(`./fixtures/${n}`, import.meta.url), 'utf8');
const T = '2026-12-25T00:00:00.000Z';
const shop = { id: 's', name: 'S', type: 'x', url: 'https://s.test', styles: ['underground'] };
const raw = (o = {}) => ({ key: 'k', title: 'Hoodie', vendor: 'Obey', type: '', tags: [], variants: [{ price: 40, old: 80, available: true, size: 'M' }], images: ['https://i.test/1.jpg'], url: 'https://s.test/k', ...o });

test('Shopify: cena, stará cena, iba veľkosti skladom za uvedenú cenu', async () => {
  const r = parseShopify(JSON.parse(await fx('shopify.json')), 'https://s.test');
  const { product: p } = buildProduct(r[0], shop, T);
  assert.deepEqual([p.id, p.title, p.price, p.oldPrice, p.discount, p.sizes, p.category, p.gender, p.winter, p.ski, p.colors, p.styles],
    ['s:columbia-puffect-jacket-black', 'Puffect Jacket Black', 80, 160, 50, ['S'], 'bundy', 'muzi', true, false, ['čierna'], ['casual']]);
  assert.equal(buildProduct(r[1], shop, T).skip, 'vypredané');
  assert.equal(buildProduct(r[2], shop, T).skip, 'nie je oblečenie');
  assert.throws(() => parseShopify({}, 'x'));
});

test('schema.org: lyžiarky s mondopoint veľkosťou', async () => {
  const r = parseJsonLd(await fx('lyziarky.html'), 'https://s.test/p/mach.html');
  const { product: p } = buildProduct(r, shop, T);
  assert.deepEqual([p.brand, p.category, p.ski, p.winter, p.price, p.oldPrice, p.sizes, p.gender, p.images[0]], ['Tecnica', 'lyziarky', true, true, 199.9, 399.9, ['27.5'], 'muzi', 'https://s.test/img/1.jpg']);
  assert.throws(() => parseJsonLd('<html></html>', 'https://s.test/x'));
});

test('kategórie', () => {
  for (const [t, type, want] of [
    ['Lyžiarky Nordica Sportmachine', '', 'lyziarky'], ['Snowboard Boots Moto', 'shoes', 'lyziarky'], ['Pánske lyžiarske nohavice', '', 'lyziarske-nohavice'], ['Snow Pants Banshee', '', 'lyziarske-nohavice'],
    ['Lyžiarske okuliare Uvex', '', 'okuliare'], ['Lyžiarska prilba', '', 'prilby'], ['Etip Recycled Glove', '', 'rukavice'], ['Pom Beanie', '', 'ciapky'], ['Pánske termoprádlo set', '', 'termo'],
    ['Diagonal Raised Fleece Goggle Zip Sweatshirt', '', 'mikiny'], ['OTW XS Helmet Bag', '', 'doplnky'], ['6in Premium Puffer Bt', 'shoes', 'topanky'], ['1908 Jogger OX', 'Sneaker', 'topanky'],
    ['Tech Fleece Short', '', 'nohavice'], ['Crewneck T-shirt', '', 'tricka'], ['Short Sleeve Shirt', '', 'kosele'], ['Lambswool knit vest', '', 'svetre'], ['Overshirt', '', 'kosele'], ['Ligull Classic', 'Ligull Hooded', 'mikiny'], ['Sunglasses Casper', '', 'doplnky'], ['Xyz', '', 'ine'],
  ]) assert.equal(categoryFor(t, type), want, t);
});

test('zima, lyže, pohlavie, štýl, deti', () => {
  assert.ok(winterFor('bundy', 'Down Jacket') && winterFor('bundy', 'Jacket', '', 'with insulated body') && winterFor('ciapky', 'Beanie'));
  assert.ok(!winterFor('bundy', 'Windbreaker') && !winterFor('tricka', 'Wool Tee'));
  assert.ok(skiFor('bundy', 'Pánska lyžiarska bunda') && !skiFor('topanky', 'Skive sneaker'));
  assert.equal(genderFor(['department-Men', 'department-Women']), 'unisex');
  assert.equal(genderFor(['Women']), 'zeny');
  assert.equal(genderFor(['nič']), null);
  assert.deepEqual(stylesFor('Stüssy', ['casual']), ['underground']);
  assert.deepEqual(stylesFor('Neznáma', ['mestsky']), ['mestsky']);
  assert.ok(isKids('Detské lyžiarky') && !isKids('Girls Of Dust jacket'));
});

test('nemožné ceny a zľavy', () => {
  assert.equal(priceProblem({ brand: 'Stone Island', category: 'bundy', price: 49, oldPrice: null }), 'značka podozrivo lacná');
  assert.equal(priceProblem({ brand: 'Obey', category: 'mikiny', price: 5, oldPrice: 100 }), 'neuveriteľná zľava');
  assert.ok(priceProblem({ brand: 'X', category: 'mikiny', price: NaN }));
  assert.equal(priceProblem({ brand: 'Columbia', category: 'bundy', price: 90, oldPrice: 180 }), null);
  assert.ok(buildProduct(raw({ variants: [{ price: 40, old: 30, available: true }] }), shop, T).skip); // stará cena nižšia než nová nie je zľava
  const p = buildProduct(raw({ variants: [{ price: 40, old: null, available: true }] }), { ...shop, allowNoOldPrice: true }, T).product;
  assert.deepEqual([p.oldPrice, p.discount], [null, null]);
});

test('mena a cena katalógu musia sedieť so stránkou', () => {
  const page = c => `Shopify.currency = {"active":"${c}","rate":"1.0"}; <b>€86,00</b>`;
  checkShopifyPage(page('EUR'), 'EUR', '86.00');
  assert.throws(() => checkShopifyPage(page('GBP'), 'EUR', '86.00'));
  assert.throws(() => checkShopifyPage(page('EUR'), 'EUR', '60.00'));
});

test('robots.txt', async () => {
  const r = parseRobots('User-agent: Zly\nDisallow: /\n\nUser-agent: *\nDisallow: /cart\nDisallow: /*?sort=\nAllow: /cart/ok\nCrawl-delay: 2');
  assert.ok(robotsAllows(r, '/products.json') && !robotsAllows(r, '/cart') && robotsAllows(r, '/cart/ok') && !robotsAllows(r, '/a?sort=1'));
  assert.equal(r.delay, 2);
  const calls = [];
  const http = client({ pauseMs: 0, fetchFn: async u => { calls.push(u); return new Response('User-agent: *\nDisallow: /'); } });
  await assert.rejects(http.text('https://s.test/x'), /robots/);
  assert.deepEqual(calls, ['https://s.test/robots.txt']);
  await assert.rejects(client({ pauseMs: 0, fetchFn: async () => new Response('', { status: 403 }) }).text('https://s.test/x'), /robots/);
});

test('výpadok obchodu nechá staré kusy, prázdne dáta nič neprepíšu', async () => {
  const old = buildProduct(raw({ key: 'old' }), { ...shop, id: 'zly' }, '2026-12-20T00:00:00.000Z').product;
  const prev = { shops: [{ id: 'zly', checkedAt: '2026-12-20T00:00:00.000Z' }], products: [old] };
  const zly = { ...shop, id: 'zly', type: 'bad' }, dobry = { ...shop, id: 'dobry', type: 'good' };
  const readers = { bad: async () => { throw new Error('HTTP 500'); }, good: async () => [raw({ key: 'new', title: 'Beanie' })], empty: async () => [] };
  const d = await update({ shops: [zly, dobry], prev, readers, now: () => T, http: { count: 0 } });
  const kept = d.products.find(p => p.id === 'zly:old');
  assert.equal(kept.checkedAt, '2026-12-20T00:00:00.000Z');
  assert.deepEqual(d.shops.map(s => [s.id, s.status, s.checkedAt]), [['zly', 'chyba', '2026-12-20T00:00:00.000Z'], ['dobry', 'ok', T]]);
  const e = await update({ shops: [{ ...zly, type: 'empty' }], prev, readers, http: { count: 0 } });
  assert.equal(e.products.length, 1);
  await assert.rejects(update({ shops: [zly], prev: null, readers, http: { count: 0 } }), /nemením/);
});

test('cudzia mena sa prepočíta, pôvodná cena ostane', async () => {
  const d = await update({ shops: [{ ...shop, type: 'g', currency: 'GBP' }], readers: { g: async () => [raw()] }, rates: async () => ({ GBP: 1.2, date: '2026-12-24' }), http: { count: 0 } });
  assert.deepEqual([d.products[0].price, d.products[0].currency, d.products[0].priceEur, d.rate.GBP], [40, 'GBP', 48, 1.2]);
});

test('duplicity a pestrosť', () => {
  const mk = (id, price, brand = 'Obey') => ({ ...buildProduct(raw({ key: id }), shop, T).product, price, brand });
  assert.deepEqual(dedupe([mk('a', 50), mk('b', 40)]).map(p => p.id), ['s:b']);
  const many = Array.from({ length: 100 }, (_, i) => mk(`n${i}`, 40));
  assert.equal(pick(many, { perBrand: 10 }).length, 10) // Obey je známa značka;
  assert.equal(cleanSize('EU 42,5'), 'EU 42.5');
});

test('nastavenie obchodov', () => {
  assert.equal(new Set(SHOPS.map(s => s.id)).size, SHOPS.length);
  for (const s of SHOPS) assert.ok(s.trust && s.name && s.url.startsWith('https://') && s.styles.length, s.id);
});

test('agents.md: bez overenia iba tam, kde to obchod dovoľuje', () => {
  assert.equal(agentsAllow('## Read-Only Browsing (No Authentication Required)'), true);
  assert.equal(agentsAllow('Server-to-server requests must use [Web Bot Auth](https://x)'), false);
  assert.equal(agentsAllow(''), true);
});

test('výpisy: ceny v rôznom zápise', () => {
  assert.deepEqual([euro('1 249,90 €'), euro('EUR 75.00'), euro('1.249,00&nbsp;€'), euro('199,99 € (OPC)'), euro('100 Kč'), euro('90€')], [1249.9, 75, 1249, 199.99, null, 90]);
});

test('wpj: MOC nie je stará cena, najnižšia cena za 30 dní áno', () => {
  const html = `<div class="catalog-outer"><a href="/bunda-ina-farba_z9/"><img data-src="/9.jpg"></a><a href="/bunda-x_z1/" class="product-link"><img data-src="/1.jpg"></a><h3 class="title"> Bunda X </h3><p class="price"> <strong> 40,27 € </strong> <del class="strike-price">83,37 €</del> <span class="dmoc-price">MOC 161,95 €</span> </p><p class="delivery delivery-0"> skladom </p><a class="catalog-variation-item"> M </a></div>
  <div class="catalog-outer"><a href="/bunda-y_z2/"><img data-src="/2.jpg"></a><h3 class="title">Bunda Y</h3><p class="price"><strong>22,95 €</strong> <span class="dmoc-price">MOC <del>32,95 €</del></span></p></div>`;
  const [a, b] = PARSERS.wpj(html, 'https://s.test/');
  assert.deepEqual([a.variants[0].price, a.variants[0].old, a.variants[0].size, a.stockUnknown, a.url], [40.27, 83.37, 'M', false, 'https://s.test/bunda-x_z1/']);
  assert.deepEqual([b.variants[0].price, b.variants[0].old, b.stockUnknown], [22.95, null, true]);
  const p = buildProduct({ ...a, vendor: 'Horsefeathers', categoryFixed: 'bundy', skiHint: true }, shop, T).product;
  assert.deepEqual([p.category, p.ski, p.winter, p.sizes, 'stockUnknown' in p], ['bundy', true, true, ['M'], false]);
});

test('sportokay: neznámy sklad a odporúčaná cena sú priznané', () => {
  const html = '<article class="b_catalog-product-list-item x"> <img src="https://cdn-www.sportokay.com/__imgproxy/a/b"> <a href="https://www.sportokay.com/sk_sk/head.html#cats=1" data-url-type="product-view"> <span class="b_catalog-product-list-item__product-name" id="q"> Head Edge 85 Dámy Lyžiarske topánky </span></a> <p class="special-price"> <span class="price" id="p"> 199,99 €</span></p> <p class="old-price"> <span class="price"> 399,99 € (OPC) </span></p></article>';
  const [r] = PARSERS.sportokay(html, 'https://www.sportokay.com/');
  const p = buildProduct({ ...r, categoryFixed: 'lyziarky', skiHint: true }, { ...shop, oldPriceType: 'odporucana' }, T).product;
  assert.deepEqual([p.brand, p.price, p.oldPrice, p.sizes, p.stockUnknown, p.oldPriceType, p.gender, p.url], ['Head', 199.99, 399.99, [], true, 'odporucana', 'zeny', 'https://www.sportokay.com/sk_sk/head.html']);
});

test('detské veľkosti v centimetroch sa vynechajú', () => {
  assert.equal(buildProduct(raw({ variants: ['116', '128'].map(size => ({ price: 20, old: 40, available: true, size })) }), shop, T).skip, 'detské');
});

test('materiál: zloženie musí dať presne 100 %, zľavy sa nerátajú', () => {
  assert.deepEqual(composition('Zloženie: 88% bavlna, 12% polyester'), ['bavlna']);
  assert.deepEqual(composition('76% lyocel (TENCEL™), 19% vlna, 5% elastan'), ['viskóza']);
  assert.deepEqual(composition('52% linen, 47% cotton, 1% elastane'), ['ľan', 'bavlna']);
  assert.deepEqual(composition('70% cotton (Organic cotton), 30% polyester'), ['bavlna', 'polyester']);
  assert.deepEqual(composition('Materiál: 100% Recyklovaný polyester'), ['polyester']);
  assert.equal(composition('60% Linen Pants Navy 220€ 60% Dondup'), null);
  assert.equal(composition('Save 50% XMAS'), null);
});
test('materiál a farba z názvu', () => {
  assert.deepEqual(materialsFromTitle('Chillow Jeans'), ['rifľovina']);
  assert.deepEqual(materialsFromTitle('Ventest Polar Fleece Vest'), ['fleece']);
  assert.deepEqual(materialsFromTitle('Faux Leather Jacket'), []);
  assert.deepEqual(colorsFor('Jeans Black Stone Washed'), ['čierna']);
  assert.deepEqual(colorsFor('Bunda Gordie - taupe'), ['hnedá']);
});
test('stránka výrobku sa kvôli materiálu číta iba raz', async () => {
  let n = 0;
  const opts = { shops: [{ id: 'x', type: 'html' }], makeClient: () => ({ text: async () => { n++; return { body: '<p>100% Cotton</p>' }; } }) };
  const mk = () => [{ id: 'x:1', shop: 'x', url: 'https://x.sk/1', category: 'tricka', materials: [] }];
  const first = mk(), cache = await addMaterials(first, opts);
  assert.deepEqual(first[0].materials, ['bavlna']);
  const second = mk(); await addMaterials(second, { ...opts, cache });
  assert.deepEqual(second[0].materials, ['bavlna']);
  assert.equal(n, 1);
});

import {
  STYLES, CATS, COLORS, TOP_BRANDS, GENDERS, SORTS, MULTI, FLAGS, WINTER, normalize, parseFilters, filtersToUrl, matches, sortBy, countValues,
  pickVaried, isWear, fold, bySize, money, pieces, plural, when, isStale, safeUrl,
} from './data.js';

const $ = (s, r = document) => r.querySelector(s);
const main = $('#obsah'), live = $('#live'), qInput = $('#q');
const phone = matchMedia('(max-width: 899px)');
const PAGE = 48;
// Stránka môže bežať v podpriečinku (GitHub Pages: /stender). Vnútri aplikácie sú cesty vždy bez neho.
const BASE = new URL('.', import.meta.url).pathname.replace(/\/$/, '');
const inner = (path) => (path.startsWith(BASE + '/') ? path.slice(BASE.length) : path).replace(/(.)\/$/, '$1');
let DB = null, loadError = null, view = null;

// ---- DOM: všetko ide cez textContent a kontrolované atribúty, nikdy cez innerHTML ----
function h(tag, props, ...kids) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(props || {})) {
    if (v === null || v === undefined || v === false) continue;
    if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else if (k === 'href' || k === 'src') {
      const ok = /^\/(?!\/)/.test(v) ? BASE + v : v.startsWith('#') ? v : safeUrl(v);
      if (ok) el.setAttribute(k, ok);
    } else if (k === 'checked' || k === 'value') el[k] = v;
    else el.setAttribute(k, v === true ? '' : v);
  }
  el.append(...kids.flat(9).filter((x) => x !== null && x !== undefined && x !== false));
  return el;
}
function icon(name, cls = 'ico') {
  const ns = 'http://www.w3.org/2000/svg';
  const s = document.createElementNS(ns, 'svg'), u = document.createElementNS(ns, 'use');
  s.setAttribute('class', cls);
  s.setAttribute('aria-hidden', 'true');
  u.setAttribute('href', '#i-' + name);
  s.append(u);
  return s;
}
const sr = (t) => h('span', { class: 'sr' }, t);
const out = (url, cls, ...kids) => h('a', { href: url, class: cls, target: '_blank', rel: 'noopener noreferrer' }, ...kids, icon('out'), sr(' (nová karta)'));
const itemUrl = (p) => '/kus?id=' + encodeURIComponent(p.id);

// ---- pamäť v prehliadači ----
const FAV_KEY = 'stender.oblubene', ME_KEY = 'stender.ja';
function stored(key) { try { return JSON.parse(localStorage.getItem(key)); } catch { return null; } }
function store(key, v) { try { localStorage.setItem(key, JSON.stringify(v)); return true; } catch { return false; } }
function readFavs() {
  const v = stored(FAV_KEY);
  return Array.isArray(v) ? v.filter((x) => x && typeof x.id === 'string') : [];
}
let favs = readFavs();
const isFav = (id) => favs.some((f) => f.id === id);
function toggleFav(p) {
  favs = readFavs();
  const on = !isFav(p.id);
  favs = on ? [{ id: p.id, brand: p.brand, title: p.title }, ...favs] : favs.filter((f) => f.id !== p.id);
  live.textContent = !store(FAV_KEY, favs) ? 'Prehliadač nedovolil uložiť obľúbené.' : on ? 'Pridané medzi obľúbené.' : 'Odobraté z obľúbených.';
  syncFavs();
}
function syncFavs() {
  $('#favcount').textContent = favs.length || '';
  $('#favlink').setAttribute('aria-label', favs.length ? `Obľúbené, ${pieces(favs.length)}` : 'Obľúbené');
  for (const b of document.querySelectorAll('[data-fav]')) b.setAttribute('aria-pressed', String(isFav(b.dataset.fav)));
}
function favButton(p, wide) {
  return h('button', {
    class: wide ? 'btn btn-line fav-wide' : 'fav', type: 'button', 'data-fav': p.id, 'aria-pressed': String(isFav(p.id)),
    'aria-label': `Obľúbené: ${p.brand} ${p.title}`,
    onclick: () => { toggleFav(p); if (view === 'oblubene') { render(); ($('h1', main) || main).focus(); } },
  }, icon('heart'), wide && 'Obľúbené');
}

// ---- fotky ----
function sized(url, w) {
  const u = new URL(url);
  if (u.hostname !== 'cdn.shopify.com' && !u.pathname.includes('/cdn/shop/')) return null;
  u.searchParams.set('width', w);
  return u.href;
}
const noPhoto = () => h('span', { class: 'nophoto' }, icon('hanger', 'hang'), h('span', {}, 'Fotku uvidíš v obchode'));
// Oblečenie vypĺňa rám, topánky a doplnky sa ukážu celé.
const WHOLE = new Set(['topanky', 'doplnky', 'lyziarky', 'prilby', 'okuliare', 'rukavice', 'ciapky', 'ine']);
function photo(url, { alt = '', sizes = '25vw', eager = false, cat, spare = [] } = {}) {
  const box = h('span', { class: 'photo' + (WHOLE.has(cat) ? ' whole' : '') });
  if (!url) { box.append(noPhoto()); return box; }
  const img = h('img', { alt, referrerpolicy: 'no-referrer', loading: eager ? 'eager' : 'lazy', decoding: 'async', sizes });
  img.addEventListener('load', () => img.classList.add('in'));
  const show = (u) => {
    if (sized(u, 1)) img.srcset = [300, 600, 900, 1400].map((w) => `${sized(u, w)} ${w}w`).join(', ');
    else img.removeAttribute('srcset');
    img.src = sized(u, 900) || u;
  };
  const queue = spare.slice(0, 3);
  img.addEventListener('error', () => (queue.length ? show(queue.shift()) : img.replaceWith(noPhoto())));
  show(url);
  box.append(img);
  return box;
}

// ---- cena a karta ----
function priceParts(p, big) {
  const foreign = p.currency !== 'EUR' && p.eur;
  const now = foreign ? `≈ ${money(p.eur)}` : money(p.price, p.currency);
  const old = p.old && (foreign ? `≈ ${money(p.oldEur)}` : money(p.old, p.currency));
  return h('span', { class: 'price' + (big ? ' price-big' : '') },
    h('span', { class: 'now' }, sr('Cena '), now),
    old && (p.rrp ? h('span', { class: 'old' }, sr(', '), `odporúčaná ${old}`) : h('span', { class: 'old' }, sr(', pôvodná cena podľa obchodu '), h('s', {}, old))),
    p.discount && h('span', { class: 'sticker' }, sr(p.rrp ? ', oproti odporúčanej cene ' : ', zľava '), `−${p.discount} %`));
}
function card(p, eager, sizes = '(max-width: 899px) 50vw, 320px') {
  const box = photo(p.images[0], { sizes, eager, cat: p.category, spare: p.images.slice(1) });
  let second = false;
  const loadSecond = () => {
    if (second || !p.images[1]) return;
    second = true;
    const img = h('img', { class: 'second', alt: '', referrerpolicy: 'no-referrer' });
    img.addEventListener('load', () => img.classList.add('in'));
    img.addEventListener('error', () => img.remove());
    img.src = sized(p.images[1], 900) || p.images[1];
    box.append(img);
  };
  const extra = p.sizes.length - 6;
  return h('article', { class: 'card', onpointerenter: (e) => e.pointerType === 'mouse' && loadSecond(), onfocusin: loadSecond },
    h('a', { class: 'card-link', href: itemUrl(p) },
      box,
      h('span', { class: 'brand' }, p.brand),
      h('span', { class: 'title' }, p.title),
      priceParts(p),
      h('span', { class: 'sizes' }, p.sizes.length ? [sr('Veľkosti skladom: '), p.sizes.slice(0, 6).join('  '), extra > 0 && `  +${extra}`] : p.stockUnknown ? 'Veľkosti a sklad over v obchode' : 'Veľkosti pozri v obchode'),
      h('span', { class: 'shop' }, p.shopName),
      isStale(p.checkedAt) && h('span', { class: 'stale' }, `Cena overená ${when(p.checkedAt)}`)),
    favButton(p));
}
const grid = (items, cls = '') => h('ul', { class: 'grid ' + cls }, items.map((p, i) => h('li', {}, card(p, i < 4, cls === 'lead' && !i ? '(max-width: 899px) 100vw, 660px' : undefined))));
const more = (href, label) => h('a', { class: 'more', href }, label, icon('right'));
const head = (title, note, link) => h('div', { class: 'sec-head' }, h('div', {}, h('h2', {}, title), note && h('p', {}, note)), link);

const LINK_NOTE = 'Ceny týchto obchodov automaticky nečítame. Uvidíš ich až priamo u nich.';
function linkTiles(links, max = 8) {
  const tile = (l) => h('li', {}, out(l.url, 'linktile', h('span', { class: 'lt-brand' }, l.brand), h('span', { class: 'lt-label' }, l.label || 'Otvoriť obchod')));
  const first = links.length > max + 1 ? links.slice(0, max) : links, rest = links.slice(first.length);
  const ul = h('ul', { class: 'linktiles' }, first.map(tile));
  return [ul, rest.length > 0 && h('button', { type: 'button', class: 'linkbtn', onclick: (e) => {
    const added = rest.map(tile);
    ul.append(...added);
    e.currentTarget.remove();
    $('a', added[0]).focus({ preventScroll: true });
  } }, `Ďalšie obchody (${rest.length})`)];
}
const linkSection = () => DB.links.length > 0 && h('section', { class: 'wrap' }, head('Ceny iba priamo v obchode', LINK_NOTE),
  [...Object.entries(STYLES).map(([id, st]) => [st.name, DB.links.filter((l) => l.style === id)]), ['Ďalšie', DB.links.filter((l) => !Object.hasOwn(STYLES, l.style))]]
    .filter(([, ls]) => ls.length).map(([name, ls]) => h('div', { class: 'linkgroup' }, h('h3', {}, name), linkTiles(ls))));
// Keď obchod fotku nepustí, dvere skúsia kus z iného obchodu.
const spareFor = (items, pic) => pic ? pickVaried(items.filter((p) => p.shop !== pic.shop), 3).map((p) => p.images[0]) : [];
const door = (d) => h('li', {}, h('a', { href: d.href },
  photo(d.pic?.images[0], { sizes: '(max-width: 899px) 50vw, 340px', cat: d.pic?.category, spare: spareFor(d.items, d.pic) }),
  h('span', { class: 'door-name' }, d.name), d.text && h('span', { class: 'door-text' }, d.text), h('span', { class: 'door-n' }, d.n)));

// Fotka dverí: najprv značka a kus, ktoré na stránke ešte neboli.
function doorPic(items, used, prefer = () => true) {
  const brands = new Set(DB.products.filter((p) => used.has(p.id)).map((p) => p.brand));
  const good = items.filter(prefer);
  return pickVaried(good.filter((p) => !brands.has(p.brand)), 1, 1, used)[0] || pickVaried(good, 1, 1, used)[0] || items.find((p) => p.images.length);
}

// ---- úvod ----
function homeView() {
  document.title = 'Štender: značkové oblečenie za dobré ceny';
  const all = sortBy(DB.products, 'zlava');
  if (!all.length) return emptyData();
  const sale = all.filter((p) => p.discount && !p.rrp), winter = all.filter((p) => p.winter);
  const used = new Set();
  const rail = pickVaried(all.filter(isWear), 4, 1, used), ski = winter.some((p) => p.ski);
  if (rail.length < 4) rail.push(...pickVaried(all, 4 - rail.length, 2, used));
  const cats = countValues(all, 'kat');
  const styleDoors = Object.entries(STYLES).map(([id, s]) => {
    const items = all.filter((p) => p.styles.includes(id)), links = DB.links.filter((l) => l.style === id);
    return { ...s, href: `/ponuky?styl=${id}`, items, n: items.length || !links.length ? pieces(items.length) : plural(links.length, 'obchod', 'obchody', 'obchodov') };
  });
  const doors = [...styleDoors, { name: 'Zima', text: ski ? 'Do mesta aj na svah' : 'Bundy, čiapky a teplé vrstvy', href: '/zima', items: winter, n: pieces(winter.length) }]
    .map((d) => ({ ...d, pic: doorPic(d.items, used, d.href === '/zima' ? (p) => p.category === 'bundy' : isWear) }));
  const cold = pickVaried(winter, 4, 1, used);
  const brands = [...countValues(all, 'znacka')].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], 'sk')).slice(0, 16);

  return [
    h('section', { class: 'hero' },
      h('div', { class: 'hero-text' },
        h('h1', { tabindex: '-1' }, `${pieces(sale.length || all.length)} ${sale.length ? 'v zľave ' : ''}na jednom štendri`),
        h('p', {}, `Prezeráme ${plural(DB.shops.size, 'obchod', 'obchody', 'obchodov')} a vešiame sem dobré ceny. Kupuješ priamo v obchode.`),
        h('div', { class: 'btns' }, h('a', { class: 'btn', href: '/ponuky' }, 'Pozrieť ponuky'), winter.length > 0 && h('a', { class: 'btn btn-line', href: '/zima' }, ski ? 'Zima a lyže' : 'Zimné kusy'))),
      h('ul', { class: 'rail' }, rail.map((p) => h('li', {}, h('a', { href: itemUrl(p) },
        h('span', { class: 'hook' }, icon('hanger', 'hang')), photo(p.images[0], { eager: true, sizes: '(max-width: 1140px) 56vw, 300px', cat: p.category }),
        h('span', { class: 'tag' }, h('span', { class: 'brand' }, p.brand), sr(p.title), priceParts(p))))))),
    h('nav', { class: 'cats wrap', 'aria-label': 'Kategórie' }, h('ul', {}, Object.entries(CATS).filter(([id]) => cats.get(id)).map(([id, name]) =>
      h('li', {}, h('a', { href: `/ponuky?kat=${id}` }, name, ' ', h('span', {}, cats.get(id))))))),
    h('section', { class: 'wrap' }, head('Vyber si štýl'), h('ul', { class: 'doors tones' }, doors.map(door))),
    bestSection(used),
    cold.length > 0 && h('section', { class: 'cold' }, h('div', { class: 'wrap' }, head('Na zimu', null, more('/zima', 'Celá zima')), grid(cold))),
    h('section', { class: 'wrap' }, head('Značky na štendri'),
      h('ul', { class: 'brands' }, brands.map(([b, n]) => h('li', {}, h('a', { href: '/ponuky?znacka=' + encodeURIComponent(b) }, b, ' ', h('span', {}, n)))))),
    linkSection(),
  ];
}
// Najlepšie ceny s osobným nastavením: pre koho a aká veľkosť. Uložené iba v prehliadači.
function bestSection(used) {
  const box = h('section', { class: 'wrap' });
  const saved = stored(ME_KEY) || {};
  const sizeCounts = countValues(DB.products, 'velkost');
  const me = { pre: ['muzi', 'zeny'].includes(saved.pre) ? saved.pre : null, velkost: sizeCounts.has(saved.velkost) ? saved.velkost : null };
  const common = ['XS', 'S', 'M', 'L', 'XL', 'XXL'].filter((s) => sizeCounts.has(s));
  if (me.velkost && !common.includes(me.velkost)) me.velkost = null;
  const set = (k, v) => { me[k] = me[k] === v ? null : v; store(ME_KEY, me); draw(); $(`[data-me="${k}-${v}"]`, box)?.focus(); };
  const pill = (k, v, t) => h('button', { type: 'button', class: 'pill', 'aria-pressed': String(me[k] === v), 'data-me': `${k}-${v}`, onclick: () => set(k, v) }, t);
  const draw = () => {
    const f = { ...parseFilters(), pre: me.pre ? [me.pre] : [], velkost: me.velkost ? [me.velkost] : [] };
    const items = sortBy(DB.products.filter((p) => matches(p, f)), 'zlava');
    const taken = new Set(me.pre || me.velkost ? [] : used);
    // Veľká fotka patrí oblečeniu, najradšej z obchodu, ktorý ju má vo väčšom rozlíšení.
    const wear = items.filter((p) => isWear(p) && p.images.length), sharp = wear.filter((p) => sized(p.images[0], 1));
    const lead = pickVaried(sharp.length ? sharp : wear, 1, 1, taken);
    const nine = [...lead, ...pickVaried(items, 9 - lead.length, 2, taken)];
    box.replaceChildren(head('Najväčšie zľavy', 'Počítané z pôvodnej alebo odporúčanej ceny, ktorú uvádza obchod.', more(filtersToUrl(f), 'Všetky ponuky')),
      h('div', { class: 'me', role: 'group', 'aria-label': 'Ukáž mi iba moje' }, h('span', {}, 'Ukáž mi'), pill('pre', 'muzi', 'Muži'), pill('pre', 'zeny', 'Ženy'),
        common.length > 0 && [h('span', {}, 'veľkosť'), common.map((s) => pill('velkost', s, s))]),
      nine.length ? grid(nine, nine.length >= 5 ? 'lead' : '') : h('p', {}, 'V tejto veľkosti teraz nič nevisí.'));
  };
  draw();
  return box;
}

// ---- zima ----
function winterView() {
  document.title = 'Zima | Štender';
  const all = sortBy(DB.products.filter((p) => p.winter), 'zlava');
  const entries = WINTER.map((w) => ({ ...w, items: sortBy(DB.products.filter((p) => matches(p, w.filter)), 'zlava') })).filter((w) => w.items.length);
  if (!all.length && !entries.length) return message('Zima ešte nedorazila', 'V ponukách teraz nie je nič zimné.', h('a', { class: 'btn', href: '/ponuky' }, 'Pozrieť ponuky'));
  const winterLinks = DB.links.filter((l) => /lyz|snowboard|zimn/.test(fold(`${l.brand} ${l.label}`)));
  const ski = all.filter((p) => p.ski), city = all.filter((p) => !p.ski), used = new Set();
  const lead = [...pickVaried(ski, 1, 1, used), ...pickVaried(city, 1, 1, used)];
  if (lead.length < 2) lead.push(...pickVaried(all, 2 - lead.length, 1, used));
  const doors = entries.map((e) => ({ name: e.name, items: e.items, href: filtersToUrl(e.filter), n: pieces(e.items.length), pic: doorPic(e.items, used) }));
  const row = (title, items, href, total) => { const r = pickVaried(items, 8, 2, used); return r.length > 0 && h('section', { class: 'wrap' }, head(title, null, more(href, `Všetko, ${pieces(total)}`)), grid(r)); };
  return [
    h('section', { class: 'winter-hero' }, h('div', { class: 'wrap' },
      h('div', { class: 'winter-text' }, h('h1', { tabindex: '-1' }, ski.length ? 'Zima do mesta aj na svah' : 'Zima'),
        h('p', {}, `${pieces(all.length)}${ski.length ? `, z toho ${ski.length.toLocaleString('sk-SK')} na lyže` : ''}.`),
        h('div', { class: 'btns' }, h('a', { class: 'btn', href: '/ponuky?zima=1' }, 'Všetko zimné'), ski.length > 0 && h('a', { class: 'btn btn-line', href: '/ponuky?lyze=1' }, 'Iba na lyže'))),
      lead.map((p) => h('a', { class: 'winter-pic', href: itemUrl(p) }, photo(p.images[0], { eager: true, sizes: '(max-width: 899px) 50vw, 420px', cat: p.category }), h('span', { class: 'tag' }, h('span', { class: 'brand' }, p.brand), sr(p.title), priceParts(p)))))),
    doors.length > 0 && h('section', { class: 'wrap' }, head('Čo potrebuješ?'), h('ul', { class: 'doors' }, doors.map(door))),
    row('Na svah', ski, '/ponuky?lyze=1', ski.length),
    row(ski.length ? 'Do mesta' : 'Zimné zľavy', city, '/ponuky?zima=1', all.length),
    winterLinks.length > 0 && h('section', { class: 'wrap' }, head('Ďalšie zimné obchody', LINK_NOTE), linkTiles(winterLinks)),
  ];
}

// ---- výpis ----
const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);
const label = (k, v) => ({ styl: STYLES[v]?.name, pre: GENDERS[v], kat: CATS[v], obchod: DB.shops.get(v)?.name, farba: cap(v), material: cap(v) }[k] || v);
const current = () => parseFilters(new URLSearchParams(location.search));
const openGroups = new Set(['pre', 'znacka', 'velkost', 'farba', 'material', 'kat', 'max']);
const facetQuery = { znacka: '', obchod: '' };
let sheetOpen = false, sheetPushed = false;

function listView() {
  const panel = h('aside', { class: 'filters', 'aria-label': 'Filtre' });
  const results = h('div', { class: 'results' });
  facetQuery.znacka = facetQuery.obchod = '';
  fillList(panel, results);
  return h('div', { class: 'wrap listing' }, panel, results);
}
function setFilters(patch, { replace, refocus } = {}) {
  const rep = replace || (sheetOpen && sheetPushed);
  if (sheetOpen) sheetPushed = true;
  saveScroll();
  history[rep ? 'replaceState' : 'pushState']({ y: scrollY, app: true }, '', BASE + filtersToUrl({ ...current(), ...patch }));
  fillList($('.filters'), $('.results'));
  if (!sheetOpen && $('.results').getBoundingClientRect().top < 0) scrollTo(0, 0);
  markNav();
  if (refocus) $('h1', main).focus({ preventScroll: true });
}
const flip = (f, k, v) => setFilters({ [k]: f[k].includes(v) ? f[k].filter((x) => x !== v) : [...f[k], v] });
const cleared = (f) => ({ ...parseFilters(), zorad: f.zorad });

function fillList(panel, results) {
  const f = current();
  const found = sortBy(DB.products.filter((p) => matches(p, f)), f.zorad);
  const active = document.activeElement?.dataset?.key, top = $('.f-body', panel)?.scrollTop;
  const scrolls = [...panel.querySelectorAll('.scroll')].map((e) => e.scrollTop);
  const chips = [
    ...Object.keys(MULTI).flatMap((k) => f[k].map((v) => [label(k, v), { [k]: f[k].filter((x) => x !== v) }])),
    f.max && [`do ${f.max} €`, { max: null }], f.zlava && [`zľava aspoň ${f.zlava} %`, { zlava: null }],
    ...Object.keys(FLAGS).map((k) => f[k] && [FLAGS[k][0], { [k]: false }]), f.q && [`„${f.q}“`, { q: '' }],
  ].filter(Boolean);
  const preset = WINTER.find((w) => filtersToUrl({ ...f, zorad: 'zlava' }) === filtersToUrl(w.filter));
  const title = f.q ? `Hľadanie: ${f.q}` : preset ? (preset.name === 'Bundy' ? 'Zimné bundy' : preset.name)
    : chips.length === 1 && !f.max && !f.zlava ? (f.velkost.length ? `Veľkosť ${chips[0][0]}` : f.zima ? 'Všetko zimné' : chips[0][0])
    : chips.length ? 'Vybrané ponuky' : 'Všetky ponuky';
  document.title = `${title} | Štender`;
  if (document.activeElement !== qInput) qInput.value = f.q;

  // Obchody bez cien, ktoré sa hodia k štýlu alebo k hľadanej značke.
  const q = fold(f.q);
  const links = DB.links.filter((l) => { const b = fold(l.brand); return q ? b && (b.includes(q) || q.includes(b)) : f.styl.length === 1 && f.styl[0] === l.style; });

  let shown = Math.min(history.state?.n || PAGE, found.length);
  const listEl = grid(found.slice(0, shown));
  const moreBox = h('div', { class: 'loadmore' });
  const drawMore = () => moreBox.replaceChildren(...(shown < found.length ? [
    h('p', {}, `Zobrazené ${shown} z ${found.length}`),
    h('button', { class: 'btn btn-line', type: 'button', onclick: () => {
      const next = found.slice(shown, shown + PAGE).map((p) => h('li', {}, card(p)));
      listEl.append(...next);
      shown += next.length;
      history.replaceState({ ...history.state, n: shown }, '');
      drawMore();
      $('a', next[0]).focus({ preventScroll: true });
    } }, 'Zobraziť ďalšie')] : []));
  drawMore();

  results.replaceChildren(
    h('div', { class: 'list-head' }, h('h1', { tabindex: '-1' }, title), h('p', { class: 'count' }, pieces(found.length))),
    h('div', { class: 'tools' },
      h('button', { class: 'btn btn-line only-phone', type: 'button', 'data-key': 'openfilters', onclick: openSheet }, icon('filter'), 'Filtre', chips.length > 0 && h('span', { class: 'badge' }, chips.length)),
      h('label', { class: 'sort' }, h('span', {}, 'Zoradiť'), h('select', { 'data-key': 'sort', onchange: (e) => setFilters({ zorad: e.target.value }) },
        Object.entries(SORTS).map(([v, n]) => h('option', { value: v, selected: v === f.zorad }, n))))),
    chips.length ? h('ul', { class: 'chips' }, chips.map(([t, patch]) => h('li', {}, h('button', { type: 'button', class: 'chip', 'aria-label': `Zrušiť filter ${t}`, onclick: () => setFilters(patch, { refocus: true }) }, t, icon('x')))),
      h('li', {}, h('button', { type: 'button', class: 'linkbtn', onclick: () => setFilters(cleared(f), { refocus: true }) }, 'Zrušiť všetko'))) : '',
    links.length ? h('div', { class: 'inlinks' }, h('p', {}, LINK_NOTE), linkTiles(links, 4)) : '',
    found.length ? listEl : emptyList(f, chips, links),
    moreBox);

  fillPanel(panel, f, found.length, chips.length);
  if (top) $('.f-body', panel).scrollTop = top;
  panel.querySelectorAll('.scroll').forEach((e, i) => { e.scrollTop = scrolls[i] || 0; });
  if (active) document.querySelector(`[data-key="${CSS.escape(active)}"]`)?.focus({ preventScroll: true });
  live.textContent = `Nájdené: ${pieces(found.length)}`;
}

function emptyList(f, chips, links) {
  // Ktorý jeden filter treba uvoľniť, aby sa niečo našlo?
  const tries = [
    ...Object.keys(MULTI).map((k) => f[k].length && [MULTI[k], { [k]: [] }]), f.max && ['Najvyššia cena', { max: null }], f.zlava && ['Zľava', { zlava: null }],
    ...Object.keys(FLAGS).map((k) => f[k] && [FLAGS[k][0], { [k]: false }]), f.q && ['Hľadanie', { q: '' }],
  ].filter(Boolean).map(([n, patch]) => [n, patch, DB.products.filter((p) => matches(p, { ...f, ...patch })).length]).filter((t) => t[2]);
  return h('div', { class: 'empty' }, icon('hanger', 'hang'),
    h('h2', {}, links.length ? 'Ceny tu nemáme, pozri priamo v obchode' : 'Na štendri nič také nevisí'),
    chips.length > 1 && tries.length ? [h('p', {}, 'Skús uvoľniť jeden filter:'), h('div', { class: 'btns' }, tries.slice(0, 4).map(([n, patch, c]) =>
      h('button', { type: 'button', class: 'btn btn-line', onclick: () => setFilters(patch, { refocus: true }) }, `Bez „${n}“: ${pieces(c)}`)))]
      : h('p', {}, f.q ? 'Skús kratšie slovo alebo iba názov značky.' : 'Skús menej filtrov.'),
    h('button', { type: 'button', class: 'linkbtn', onclick: () => setFilters(cleared(f), { refocus: true }) }, 'Ukázať všetky ponuky'));
}

function fillPanel(panel, f, n, active) {
  const without = (k) => DB.products.filter((p) => matches(p, f, k));
  const present = (k) => { const s = new Set(countValues(DB.products, k).keys()); f[k].forEach((v) => s.add(v)); return s; };
  const group = (id, name, sel, ...body) => h('details', { class: 'fg', open: openGroups.has(id) || Boolean(sel), ontoggle: (e) => openGroups[e.target.open ? 'add' : 'delete'](id) },
    h('summary', { 'data-key': 'g-' + id }, name, sel ? h('span', { class: 'badge' }, sel) : null), ...body);
  const check = (key, text, c, on, change, cls = '') => h('label', { class: `check ${cls}` + (c || on ? '' : ' none') },
    h('input', { type: 'checkbox', checked: on, disabled: !c && !on, 'data-key': key, onchange: change }), h('span', {}, text), h('small', {}, c));
  const checks = (k, vals, cls = '') => {
    const counts = countValues(without(k), k);
    return h('div', { class: 'checks ' + cls }, vals.map((v) => check(`${k}=${v}`, label(k, v), counts.get(v) || 0, f[k].includes(v), () => flip(f, k, v))));
  };
  // Viac hodnôt naraz ako tlačidlá (farba, materiál).
  const choices = (k, vals, key = k) => {
    const counts = countValues(without(k), k);
    return h('div', { class: 'pills' }, vals.map((v) => { const c = counts.get(v) || 0, on = f[k].includes(v); return h('button', { type: 'button', class: 'pill', 'aria-pressed': String(on), 'data-key': `${key}=${v}`, disabled: !c && !on, onclick: () => flip(f, k, v) },
      k === 'farba' && h('i', { class: 'dot dot-' + (COLORS[v] || 'viac'), 'aria-hidden': 'true' }), label(k, v), h('small', {}, c)); }));
  };
  const pills = (k, vals, test) => h('div', { class: 'pills' }, vals.map(([v, t]) =>
    h('button', { type: 'button', class: 'pill', 'aria-pressed': String(f[k] === v), 'data-key': `${k}=${v}`, disabled: !test(v) && f[k] !== v, onclick: () => setFilters({ [k]: f[k] === v ? null : v }) }, t)));
  const flag = (k, text) => { const c = without(k).filter(FLAGS[k][1]).length; return check(k, text, c, f[k], () => setFilters({ [k]: !f[k] }), 'winter'); };

  const brands = [...present('znacka')].sort((a, b) => f.znacka.includes(b) - f.znacka.includes(a) || a.localeCompare(b, 'sk', { sensitivity: 'base' }));
  const cS = countValues(without('velkost'), 'velkost');
  const sizes = [...present('velkost')].filter((s) => cS.get(s) || f.velkost.includes(s)).sort(bySize);
  const searchable = (k, vals, name) => {
    const box = checks(k, vals, 'scroll');
    if (vals.length <= 10) return box;
    const narrow = () => { for (const l of box.children) l.hidden = !fold(l.children[1].textContent).includes(fold(facetQuery[k])); };
    narrow();
    return [h('input', { type: 'search', class: 'mini', placeholder: name, 'aria-label': `${name} vo filtri`, value: facetQuery[k], oninput: (e) => { facetQuery[k] = e.target.value; narrow(); } }), box];
  };
  const priced = without('max'), disc = without('zlava');

  panel.replaceChildren(
    h('div', { class: 'f-head only-phone' }, h('h2', {}, 'Filtre'), h('button', { type: 'button', class: 'iconbtn', 'data-key': 'close', 'aria-label': 'Zavrieť filtre', onclick: closeSheet }, icon('x'))),
    h('div', { class: 'f-body' },
      h('div', { class: 'winters' }, flag('zima', 'Iba zimné'), flag('lyze', 'Iba na lyže')),
      group('pre', 'Pre koho', f.pre.length, checks('pre', Object.keys(GENDERS).filter((g) => present('pre').has(g))), h('p', { class: 'hint' }, 'Unisex kusy sú v Mužoch aj v Ženách.')),
      group('znacka', 'Značka', f.znacka.length, h('div', { class: 'topbrands' }, choices('znacka', TOP_BRANDS.filter((b) => present('znacka').has(b)), 'top')), searchable('znacka', brands, 'Nájsť inú značku')),
      group('velkost', 'Veľkosť skladom', f.velkost.length, h('div', { class: 'pills scroll' }, sizes.map((s) =>
        h('button', { type: 'button', class: 'pill', 'aria-pressed': String(f.velkost.includes(s)), 'data-key': 'velkost=' + s, onclick: () => flip(f, 'velkost', s) }, s))),
        DB.products.some((p) => !p.sizes.length) && h('p', { class: 'hint' }, 'Kusy, pri ktorých veľkosti nepoznáme, sa pri výbere veľkosti skryjú.')),
      group('farba', 'Farba', f.farba.length, choices('farba', [...present('farba')].sort((a, b) => Object.keys(COLORS).indexOf(a) - Object.keys(COLORS).indexOf(b)))),
      group('material', 'Materiál', f.material.length, choices('material', [...present('material')].sort((a, b) => a.localeCompare(b, 'sk'))),
        h('p', { class: 'hint' }, 'Pri niektorých kusoch obchod materiál neuvádza, tie sa pri výbere skryjú.')),
      group('kat', 'Kategória', f.kat.length, checks('kat', Object.keys(CATS).filter((c) => present('kat').has(c)))),
      group('max', 'Najvyššia cena', f.max && 1, pills('max', [30, 50, 100, 200].map((v) => [v, `do ${v} €`]), (v) => priced.some((p) => p.eur !== null && p.eur <= v)),
        h('label', { class: 'own' }, 'Vlastná', h('input', { type: 'number', min: 1, max: 100000, inputmode: 'numeric', value: f.max || '', 'data-key': 'own', onchange: (e) => setFilters({ max: Number(e.target.value) > 0 ? Math.ceil(Number(e.target.value)) : null }) }), '€')),
      group('zlava', 'Zľava', f.zlava && 1, pills('zlava', [20, 30, 50, 70].map((v) => [v, `aspoň ${v} %`]), (v) => disc.some((p) => p.discount >= v))),
      group('styl', 'Štýl', f.styl.length, checks('styl', Object.keys(STYLES))),
      group('obchod', 'Obchod', f.obchod.length, searchable('obchod', [...present('obchod')].sort((a, b) => f.obchod.includes(b) - f.obchod.includes(a) || label('obchod', a).localeCompare(label('obchod', b), 'sk')), 'Nájsť obchod'))),
    h('div', { class: 'f-foot' }, active > 0 && h('button', { type: 'button', class: 'btn btn-line', onclick: () => { const inSheet = sheetOpen; setFilters(cleared(f), { refocus: !inSheet }); if (inSheet) $('[data-key=close]').focus(); } }, 'Zrušiť filtre'),
      h('button', { type: 'button', class: 'btn only-phone', onclick: closeSheet }, n ? `Zobraziť ${pieces(n)}` : 'Nič sa nenašlo')));
}
const outside = () => [$('#top'), $('#foot'), $('.results'), $('.skip')].filter(Boolean);
function openSheet() {
  sheetOpen = true; sheetPushed = false;
  const s = $('.filters');
  s.classList.add('open');
  s.setAttribute('role', 'dialog');
  s.setAttribute('aria-modal', 'true');
  outside().forEach((e) => { e.inert = true; });
  document.body.classList.add('locked');
  $('[data-key=close]').focus();
}
function closeSheet() {
  if (!sheetOpen) return;
  sheetOpen = false;
  const s = $('.filters');
  s?.classList.remove('open');
  s?.removeAttribute('role');
  s?.removeAttribute('aria-modal');
  outside().forEach((e) => { e.inert = false; });
  document.body.classList.remove('locked');
  $('[data-key=openfilters]')?.focus({ preventScroll: true });
}
phone.addEventListener('change', closeSheet);
addEventListener('keydown', (e) => {
  if (e.key === 'Escape') closeSheet();
  if (e.key === '/' && !e.ctrlKey && !e.metaKey && !e.altKey && !sheetOpen && !e.target.closest?.('input,select,textarea')) { e.preventDefault(); qInput.focus(); }
});

// ---- detail ----
function gallery(p) {
  const n = p.images.length;
  const slides = (n ? p.images : [null]).map((u, i) => h('li', {}, photo(u, { alt: `${p.brand} ${p.title}` + (n > 1 ? `, fotka ${i + 1} z ${n}` : ''), eager: i === 0, sizes: '(max-width: 899px) 100vw, 680px' })));
  const track = h('ul', { class: 'track', tabindex: n > 1 ? '0' : null, 'aria-label': 'Fotky kusu' }, slides);
  if (n < 2) return h('div', { class: 'gallery solo' }, track);
  let at = 0;
  const counter = h('span', { class: 'counter', 'aria-hidden': 'true' }, `1 / ${n}`);
  const show = (i) => track.scrollTo({ left: slides[Math.max(0, Math.min(n - 1, i))].offsetLeft, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
  const thumbs = p.images.map((u, i) => h('button', { type: 'button', class: 'thumb', 'aria-label': `Fotka ${i + 1} z ${n}`, 'aria-current': i ? null : 'true', onclick: () => show(i) }, photo(u, { sizes: '80px' })));
  const prev = h('button', { type: 'button', class: 'arrow prev', 'aria-label': 'Predchádzajúca fotka', 'aria-disabled': 'true', onclick: () => show(at - 1) }, icon('left'));
  const next = h('button', { type: 'button', class: 'arrow next', 'aria-label': 'Ďalšia fotka', onclick: () => show(at + 1) }, icon('right'));
  track.addEventListener('scroll', () => {
    const i = Math.round(track.scrollLeft / track.clientWidth);
    if (i === at || !thumbs[i]) return;
    thumbs[at].removeAttribute('aria-current');
    at = i;
    thumbs[at].setAttribute('aria-current', 'true');
    prev.setAttribute('aria-disabled', String(at === 0));
    next.setAttribute('aria-disabled', String(at === n - 1));
    counter.textContent = `${at + 1} / ${n}`;
  }, { passive: true });
  track.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') { e.preventDefault(); show(at + (e.key === 'ArrowRight' ? 1 : -1)); }
  });
  return h('div', { class: 'gallery' }, h('div', { class: 'thumbs' }, thumbs), h('div', { class: 'stage' }, track, counter, prev, next));
}
function itemView(params) {
  const p = DB.products.find((x) => x.id === params.get('id'));
  if (!p) {
    document.title = 'Kus už nevisí | Štender';
    return message('Tento kus už na štendri nevisí', 'V posledných ponukách ho nemáme. Obchod ho mohol predať alebo stiahnuť.', h('a', { class: 'btn', href: '/ponuky' }, 'Pozrieť ponuky'));
  }
  document.title = `${p.brand} ${p.title} | Štender`;
  const shop = DB.shops.get(p.shop), stale = isStale(p.checkedAt), foreign = p.currency !== 'EUR', inApp = history.state?.app;
  const forSame = (x) => !p.gender || !x.gender || x.gender === p.gender || x.gender === 'unisex' || p.gender === 'unisex';
  const similar = pickVaried(sortBy(DB.products.filter((x) => x.id !== p.id && x.category === p.category && x.ski === p.ski && forSame(x)), 'zlava'), 4, 2);
  const shipping = shop?.shippingNote ? shop.shippingNote.replace(/[.\s]*$/, '. ') : '';
  return [
    h('div', { class: 'wrap' },
      h('a', { class: 'back', href: `/ponuky?kat=${p.category}`, onclick: (e) => { if (inApp && !e.ctrlKey && !e.metaKey && !e.shiftKey) { e.preventDefault(); history.back(); } } }, icon('left'), inApp ? 'Späť' : CATS[p.category]),
      h('div', { class: 'detail' }, gallery(p),
        h('div', { class: 'info' },
          h('h1', { tabindex: '-1' }, h('a', { class: 'brand', href: '/ponuky?znacka=' + encodeURIComponent(p.brand) }, p.brand), ' ', p.title),
          priceParts(p, true),
          foreign && h('p', { class: 'small' }, `V obchode zaplatíš ${money(p.price, p.currency)}. `, p.eur ? `Suma v eurách je iba prepočet${DB.rateDate ? ` kurzom z ${new Date(DB.rateDate).toLocaleDateString('sk-SK')}` : ''}.` : 'Prepočet na eurá nemáme.'),
          p.old && h('p', { class: 'small' }, p.rrp ? `${money(p.old, p.currency)} je odporúčaná cena, ktorú uvádza obchod. Nie je to jeho predošlá cena.` : `Pôvodnú cenu ${money(p.old, p.currency)} uvádza obchod. Neoverujeme, či sa za ňu naozaj predávalo.`),
          h('h2', { class: 'label' }, p.sizes.length ? 'Veľkosti skladom' : 'Veľkosti'),
          p.sizes.length ? h('ul', { class: 'sizelist' }, p.sizes.map((s) => h('li', {}, s))) : h('p', { class: 'small' }, p.stockUnknown ? 'Veľkosti a sklad over v obchode.' : 'Veľkosti nepoznáme, pozri ich priamo v obchode.'),
          h('div', { class: 'buybar' }, out(p.url, 'btn buy', `Kúpiť v obchode ${p.shopName}`), favButton(p, true)),
          h('dl', { class: 'facts' },
            h('dt', {}, 'Cena overená'), h('dd', { class: stale ? 'warn' : null }, when(p.checkedAt), stale ? '. Overené pred viac ako 48 hodinami, cena sa mohla zmeniť.' : '', shop?.failed && ' Pri poslednej kontrole obchod neodpovedal.'),
            h('dt', {}, 'Doručenie'), h('dd', {}, shop?.shipsToSk === false && h('span', { class: 'warn' }, 'Podľa našich údajov obchod neposiela na Slovensko. '), shipping, 'K cene sa môže pripočítať doprava.'),
            p.colors.length > 0 && [h('dt', {}, 'Farba'), h('dd', {}, p.colors.join(', '))],
            p.materials.length > 0 && [h('dt', {}, 'Materiál'), h('dd', {}, p.materials.join(', '))],
            h('dt', {}, 'Zaradenie'), h('dd', {}, [CATS[p.category], ...p.styles.map((s) => STYLES[s].name), p.gender && (GENDERS[p.gender] || 'Unisex'), p.ski ? 'Na lyže' : p.winter && 'Zima'].filter(Boolean).join(', ')))))),
    similar.length > 0 && h('section', { class: 'wrap' }, head('Podobné kusy', null, more(`/ponuky?kat=${p.category}`, CATS[p.category])), grid(similar)),
  ];
}

// ---- obľúbené a obchody ----
function favView() {
  document.title = 'Obľúbené | Štender';
  if (!favs.length) return message('Zatiaľ nič obľúbené', 'Klikni na srdiečko pri kuse a nájdeš ho tu. Zoznam ostáva iba v tomto prehliadači.', h('a', { class: 'btn', href: '/ponuky' }, 'Pozrieť ponuky'));
  const byId = new Map(DB.products.map((p) => [p.id, p]));
  const items = favs.map((f) => byId.get(f.id)).filter(Boolean), gone = favs.filter((f) => !byId.has(f.id));
  return h('div', { class: 'wrap page' }, h('div', { class: 'list-head' }, h('h1', { tabindex: '-1' }, 'Obľúbené'), h('p', { class: 'count' }, pieces(favs.length))),
    items.length > 0 && grid(items),
    gone.length > 0 && h('section', { class: 'gone' }, h('h2', {}, 'Už nie sú v ponuke'), h('ul', {}, gone.map((g) => h('li', {}, h('span', {}, h('b', {}, String(g.brand || '')), ' ', String(g.title || g.id)),
      h('button', { type: 'button', class: 'linkbtn', onclick: () => { toggleFav(g); render(); ($('h1', main) || main).focus(); } }, 'Odstrániť'))))));
}
function shopsView() {
  document.title = 'Obchody | Štender';
  const n = countValues(DB.products, 'obchod');
  return [h('div', { class: 'wrap page' }, h('div', { class: 'list-head' }, h('h1', { tabindex: '-1' }, 'Obchody')),
    h('ul', { class: 'shops' }, [...DB.shops.values()].sort((a, b) => (n.get(b.id) || 0) - (n.get(a.id) || 0)).map((s) => h('li', {},
      h('h2', {}, s.name),
      s.about && h('p', { class: 'about' }, s.about),
      h('p', { class: s.failed ? 'warn' : null }, s.failed ? `Pri poslednej kontrole (${when(s.checkedAt)}) sa ho nepodarilo načítať.` : `Overený ${when(s.checkedAt)}.`),
      h('p', {}, s.shippingNote || (s.shipsToSk === true ? 'Posiela na Slovensko.' : s.shipsToSk === false ? 'Neposiela na Slovensko.' : 'Doručenie na Slovensko si over v obchode.')),
      h('p', { class: 'shop-links' }, n.get(s.id) ? h('a', { href: '/ponuky?obchod=' + encodeURIComponent(s.id) }, pieces(n.get(s.id))) : h('span', {}, 'Teraz bez ponúk'), s.url && out(s.url, null, 'Web obchodu')))))),
  linkSection()];
}

// ---- stavy ----
const message = (title, note, ...actions) => h('div', { class: 'wrap empty' }, icon('hanger', 'hang'), h('h1', { tabindex: '-1' }, title), h('p', {}, note), h('div', { class: 'btns' }, actions));
const retry = () => h('button', { class: 'btn', type: 'button', onclick: load }, 'Skúsiť znova');
const emptyData = () => [message('Štender je zatiaľ prázdny', 'V súbore s ponukami nie je ani jeden kus. Spusti znova zber ponúk.', retry()), linkSection()];
const loading = () => h('div', { class: 'wrap page', 'aria-busy': 'true' }, h('p', { class: 'count' }, 'Vešiam ponuky…'), h('ul', { class: 'grid', 'aria-hidden': 'true' }, Array.from({ length: 8 }, () => h('li', { class: 'skel' }, h('span', { class: 'photo' }), h('i'), h('i')))));

// ---- router ----
const VIEWS = { '/': ['home', homeView], '/ponuky': ['ponuky', listView], '/zima': ['zima', winterView], '/kus': ['kus', itemView], '/oblubene': ['oblubene', favView], '/obchody': ['obchody', shopsView] };
function render() {
  closeSheet();
  const [name, fn] = VIEWS[inner(location.pathname)] || VIEWS['/'];
  view = name;
  if (name !== 'ponuky') qInput.value = '';
  const content = loadError ? message(...loadError, retry()) : DB ? fn(new URLSearchParams(location.search)) : loading();
  main.replaceChildren(...[content].flat().filter(Boolean));
  markNav();
  syncFavs();
}
function markNav() {
  for (const a of document.querySelectorAll('#nav a')) {
    if (location.pathname + location.search === a.getAttribute('href')) a.setAttribute('aria-current', 'page');
    else a.removeAttribute('aria-current');
  }
}
let scrollTimer, typing;
function saveScroll() {
  clearTimeout(scrollTimer);
  history.replaceState({ ...history.state, y: scrollY }, '');
}
function go(url) {
  clearTimeout(typing);
  saveScroll();
  history.pushState({ app: true }, '', BASE + url);
  render();
  scrollTo(0, 0);
  ($('h1', main) || main).focus({ preventScroll: true });
}
history.scrollRestoration = 'manual';
$('.logo').setAttribute('href', BASE + '/');
$('#favlink').setAttribute('href', BASE + '/oblubene');
addEventListener('scroll', () => { clearTimeout(scrollTimer); if (DB) scrollTimer = setTimeout(saveScroll, 150); }, { passive: true });
addEventListener('popstate', () => { clearTimeout(scrollTimer); clearTimeout(typing); const y = history.state?.y || 0; render(); scrollTo(0, y); });
document.addEventListener('click', (e) => {
  const a = e.target.closest?.('a');
  if (!a || e.defaultPrevented || e.button || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey || a.target) return;
  const href = a.getAttribute('href') || '';
  if (href === '#obsah') { e.preventDefault(); main.focus(); return; }
  if (!href.startsWith('/')) return;
  e.preventDefault();
  go(inner(href));
});
const applyQuery = () => {
  const q = qInput.value.trim(), had = current().q;
  if (q !== had) setFilters({ q }, { replace: Boolean(had && q) });
};
$('#search').addEventListener('submit', (e) => {
  e.preventDefault();
  clearTimeout(typing);
  const q = qInput.value.trim();
  if (view === 'ponuky' && DB) applyQuery();
  else if (q) go('/ponuky?q=' + encodeURIComponent(q));
  if (phone.matches) qInput.blur();
});
qInput.addEventListener('input', () => {
  clearTimeout(typing);
  if (view === 'ponuky' && DB) typing = setTimeout(applyQuery, 250);
});
addEventListener('storage', (e) => { if (e.key === FAV_KEY) { favs = readFavs(); if (view === 'oblubene' && DB) render(); else syncFavs(); } });

function frame() {
  $('#nav').replaceChildren(...[['Muži', '/ponuky?pre=muzi'], ['Ženy', '/ponuky?pre=zeny'], ['Zima', '/zima'], ['Casual', '/ponuky?styl=casual'], ['Mestský', '/ponuky?styl=mestsky'], ['Underground', '/ponuky?styl=underground']]
    .map(([t, href]) => h('a', { href }, t)));
  const failed = DB ? [...DB.shops.values()].filter((s) => s.failed) : [];
  $('#foot').replaceChildren(h('div', { class: 'wrap foot-in' },
    h('p', { class: 'foot-logo' }, 'Štender'),
    h('div', {}, h('p', {}, 'Nič tu nepredávame. Tlačidlo ťa zavedie do obchodu, kde platí jeho cena, doprava aj vrátenie. Pôvodné aj odporúčané ceny uvádzajú obchody.'),
      DB && h('p', {}, `Ponuky zozbierané ${when(DB.updatedAt)}.`, failed.length > 0 && ` Nepodarilo sa načítať: ${failed.map((s) => s.name).join(', ')}.`)),
    h('nav', { 'aria-label': 'Pätička' }, h('a', { href: '/ponuky' }, 'Všetky ponuky'), h('a', { href: '/obchody' }, 'Obchody'), h('a', { href: '/oblubene' }, 'Obľúbené'))));
}
async function load() {
  const y = history.state?.y;
  loadError = null; DB = null;
  render();
  try {
    const r = await fetch(BASE + '/data/ponuky.json', { cache: 'no-cache' });
    if (r.status === 404) loadError = ['Ponuky ešte nie sú zozbierané', 'Chýba súbor data/ponuky.json. Najprv spusti zber ponúk, potom to skús znova.'];
    else if (!r.ok) throw new Error('HTTP ' + r.status);
    else DB = normalize(await r.json());
  } catch (e) {
    console.warn(e);
    loadError = ['Ponuky sa nepodarilo načítať', 'Skontroluj pripojenie a skús to znova o chvíľu.'];
  }
  frame();
  render();
  if (y) scrollTo(0, y);
}
frame();
load();

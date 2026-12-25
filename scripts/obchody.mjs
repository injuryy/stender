// Pridanie obchodu = jeden záznam. Pred pridaním treba prečítať robots.txt, podmienky a pri Shopify aj /agents.md.
// type 'shopify': base + collections (kolekcia alebo {handle, pages, gender}).
// type 'html':    parser z lib/html.mjs + lists (adresa alebo {url, gender, category, ski, brand}); category platí pre celý výpis.
// type 'jsonld':  lists + linkRe (1. skupina = odkaz na výrobok), údaje zo schema.org na stránke výrobku.
// styles = štýl pre značky, ktoré triedenie nepozná. trust = prečo obchodu veríme.
// noDetail = stránky výrobkov sa nedajú čítať, materiál berieme iba z názvu.
// ibaDoma = obchod obmedzuje zverejnenie svojho obsahu: na verejnej stránke je iba odkaz.
// oldPriceType 'odporucana' = obchod uvádza odporúčanú cenu (OPC), nie svoju predošlú cenu.
const uk = 'Posiela z Británie.';
const RYSY = 'https://www.sportrysy.sk', OKAY = 'https://www.sportokay.com/sk_sk', SD = 'https://www.skatedeluxe.com/en/c/sale', FS = 'https://www.footshop.sk/sk', HF = 'https://www.horsefeathers.sk/vypredaj', MF = 'https://www.meatfly.sk/vypredaj/f', COC = 'https://www.careofcarl.com/en';
const all = 'zlavy-vsetky_zlavy';

export const SHOPS = [
  { ibaDoma: true, id: 'asphaltgold', name: 'Asphaltgold', type: 'shopify', url: 'https://www.asphaltgold.com', base: 'https://www.asphaltgold.com', styles: ['underground'],
    collections: ['c-p-company', 'carhartt-wip-sale', 'jacken-sale', { handle: 'end-of-season-sale-apparel', pages: 2 }, { handle: 'apparel-sale', pages: 3 }, 'apparel-accessoires-sale', 'sale-ab-50'],
    shippingNote: 'Na Slovensko 6,95 €, od 140 € zadarmo.', trust: 'Asphaltgold GmbH, Darmstadt, od roku 2008, dve kamenné predajne. Podľa vlastných údajov autorizovaný predajca.' },
  { ibaDoma: true, id: 'sportinglodge', name: 'The Sporting Lodge', type: 'shopify', url: 'https://www.thesportinglodge.com', base: 'https://www.thesportinglodge.com', styles: ['casual'],
    collections: ['patagonia-sale', 'barbour-sale', { handle: 'clothing-sale', pages: 8 }],
    shippingNote: 'Na Slovensko 10,95 €, od 100 € zadarmo. Posiela z Británie, clo a daň sú podľa obchodu v cene.', trust: 'The Sporting Lodge Ltd, Northwich, č. 06983995, DIČ 973827377, od roku 2009.' },
  { id: 'cultizm', name: 'Cultizm', type: 'shopify', url: 'https://cultizm.com', base: 'https://cultizm.com', styles: ['casual'], gender: 'muzi',
    collections: ['sale', 'carhartt-wip'], shippingNote: 'Ceny sú pre Slovensko, poštovné ukáže košík.', trust: 'Nemecký obchod z Münsteru, špecialista na denim.' },
  { id: 'uskees', name: 'Uskees', type: 'shopify', url: 'https://uskees.com', base: 'https://uskees.com', brand: 'Uskees', ownBrand: true, styles: ['underground'], gender: 'unisex',
    collections: ['sale'], shippingNote: `${uk} Clo je podľa obchodu zaplatené, poštovné ukáže košík.`, trust: 'Vlastný obchod značky pracovného oblečenia. Číslo firmy sme nenašli, over si ho pred nákupom.' },
  { id: 'careofcarl', name: 'Care of Carl', type: 'html', parser: 'careofcarl', url: `${COC}/sale`, styles: ['casual'], gender: 'muzi',
    lists: ['fred-perry', 'lacoste', 'belstaff'].map(b => `${COC}/${b}/sale`).concat(['sale-clothing', 'sale-50-off', 'sale-60-off', 'sale-70-off', 'sale-accessories', 'sale-shoes'].map(s => `${COC}/sale/${s}`)),
    shippingNote: 'Doručuje do celej EÚ, poštovné ukáže košík.', trust: 'Care of Carl AB, Borås, Švédsko, č. 556800-5739, vrátenie 14 dní.' },
  { id: 'footshop', name: 'Footshop', type: 'html', parser: 'footshop', noDetail: true, url: `${FS}/872-zlavy`, styles: ['underground'],
    lists: [`${FS}/872-zlavy/znacka-carhartt_wip`, ...['619-panske-oblecenie', '495-bundy', '1392-mikiny', '1396-tricka', '33-dzinsy-a-nohavice', '1118-svetre', '1112-kosele', '1107-kabaty', '1990-vesty', '61-doplnky', '620-damske-oblecenie'].map(c => `${FS}/${c}/${all}`)],
    shippingNote: 'Zásielkovňa 3,99 €, od 200 € zadarmo.', trust: 'Footshop a.s., Praha, IČO 14027348, slovenský obchod, predajňa v Bratislave.' },
  { id: 'skatedeluxe', name: 'skatedeluxe', type: 'html', parser: 'skatedeluxe', url: SD, styles: ['underground'],
    lists: ['clothing', 'clothing/jackets', 'clothing/pants', 'clothing/hoodies', 'clothing/sweatshirts', 'clothing/t-shirts'].map(c => `${SD}/${c}`),
    shippingNote: 'Slovensko je v zozname krajín, poštovné ukáže košík.', trust: 'skatedeluxe GmbH, HRB 514731 Jena, DIČ DE319570125, vrátenie 30 dní.' },
  { id: 'edwin', name: 'Edwin', type: 'html', parser: 'edwin', url: 'https://edwin-europe.com/sk-en/sale', brand: 'Edwin', ownBrand: true, styles: ['underground'],
    lists: ['https://edwin-europe.com/sk-en/sale'], shippingNote: 'Slovenská verzia obchodu, poštovné ukáže košík.', trust: 'Vlastný obchod značky: EDWIN Europe GmbH, HRB 705371 Freiburg.' },
  { id: 'horsefeathers', name: 'Horsefeathers', type: 'html', parser: 'wpj', url: `${HF}/`, brand: 'Horsefeathers', ownBrand: true, styles: ['underground'],
    allowNoOldPrice: true, maxNoOldPrice: 20, minDiscount: 10,
    lists: [{ url: `${HF}/panske/zimne-oblecenie/bundy/`, gender: 'muzi', ski: true }, { url: `${HF}/panske/zimne-oblecenie/nohavice/`, gender: 'muzi', category: 'lyziarske-nohavice', ski: true }, { url: `${HF}/panske/zimne-oblecenie/termopradlo/`, gender: 'muzi', category: 'termo' }, { url: `${HF}/panske/zimne-oblecenie/ciapky/`, gender: 'muzi', category: 'ciapky' }, { url: `${HF}/panske/streetwear/`, gender: 'muzi' }, { url: `${HF}/damske/zimne-oblecenie/`, gender: 'zeny' }],
    shippingNote: 'Packeta 3,99 €, od 40 € zadarmo.', trust: 'Vlastný obchod českej značky: STIGMA DISTRIBUTION, s.r.o., Plzeň, IČO 25206338, vrátenie 30 dní.' },
  { id: 'meatfly', name: 'Meatfly', type: 'html', parser: 'wpj', url: 'https://www.meatfly.sk/vypredaj/', brand: 'Meatfly', styles: ['underground'],
    lists: [{ url: `${MF}/bundy-snb-ski/`, category: 'bundy', ski: true }, { url: `${MF}/okuliare-snb-ski/`, category: 'okuliare', ski: true }, `${MF}/bundy-street-zimne/`, `${MF}/ciapky/`, `${MF}/meatfly/`],
    shippingNote: 'Slovenský obchod v EUR, poštovné ukáže košík.', trust: 'Vlastný obchod českej značky, IČO 27719278.' },
  { id: 'bushman', name: 'Bushman', type: 'html', parser: 'bushman', url: 'https://bushman.sk/vypredaj/', brand: 'Bushman', ownBrand: true, styles: ['mestsky', 'casual'],
    lists: ['', '?page=2', '?page=3', '?page=4', '?page=5', '?page=6'].map(q => `https://bushman.sk/vypredaj/${q}`), shippingNote: 'Slovenský obchod, poštovné ukáže košík.', trust: 'Vlastný obchod značky, Bratislava, IČO 51704501.' },
  { id: 'sportrysy', name: 'Sport Rysy', type: 'html', parser: 'sportrysy', url: `${RYSY}/outlet`, styles: ['casual'], minDiscount: 10,
    lists: [...['panske', 'damske', 'lyziarky-na-zjazdovku', 'lyziarky-na-skialp', 'lyziarky-do-volneho-terenu'].map(c => ({ url: `${RYSY}/lyzovanie/zjazdove-lyziarky/${c}`, category: 'lyziarky', ski: true, gender: { panske: 'muzi', damske: 'zeny' }[c] })),
      { url: `${RYSY}/lyzovanie/lyziarske-prilby`, category: 'prilby', ski: true }, { url: `${RYSY}/lyzovanie/lyziarske-okuliare`, category: 'okuliare', ski: true },
      { url: `${RYSY}/sportove-oblecenie/lyziarske-oblecenie/lyziarske-bundy`, category: 'bundy', ski: true }, { url: `${RYSY}/sportove-oblecenie/lyziarske-oblecenie/lyziarske-nohavice`, category: 'lyziarske-nohavice', ski: true },
      { url: `${RYSY}/sportove-oblecenie/lyziarske-oblecenie/lyziarske-stredne-vrstvy`, category: 'mikiny', ski: true }, { url: `${RYSY}/sportove-oblecenie/lyziarske-oblecenie/lyziarske-termopradlo`, category: 'termo', ski: true },
      { url: `${RYSY}/sportove-oblecenie/volnocasove-oblecenie/bundy-na-volny-cas`, category: 'bundy' }],
    shippingNote: 'Slovenský obchod, poštovné ukáže košík.', trust: 'RYSY GROUP s.r.o., Poprad, IČO 36458074, kamenné predajne.' },
  { ibaDoma: true, id: 'sportokay', name: 'SportOkay', type: 'html', parser: 'sportokay', url: OKAY, styles: ['casual'], oldPriceType: 'odporucana',
    lists: [`${OKAY}/alle/ski-alpin-freeride/skischuhe/alpinskischuhe.html`, `${OKAY}/alle/ski-alpin-freeride/skischuhe/alpinskischuhe.html?p=2`].map(url => ({ url, category: 'lyziarky', ski: true })),
    shippingNote: 'Na Slovensko 6,95 €.', trust: 'Rakúsky obchod so slovenskou verziou, vrátenie zo Slovenska zadarmo podľa obchodu.' },
];

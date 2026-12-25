// Štýl, kategória, pohlavie, zima a lyže. Všetko sú čisté funkcie bez siete.
export const CATEGORIES = ['bundy', 'mikiny', 'tricka', 'kosele', 'nohavice', 'svetre', 'topanky', 'doplnky', 'ine',
  'lyziarky', 'lyziarske-nohavice', 'okuliare', 'prilby', 'rukavice', 'ciapky', 'termo'];

export const plain = s => String(s ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[øæßł]/g, c => ({ ø: 'o', æ: 'ae', ß: 'ss', ł: 'l' })[c]);

const CASUAL = `stone island|c.p. company|cp company|columbia|the north face|patagonia|lacoste|fred perry|polo ralph lauren|ralph lauren|rrl|barbour|baracuta|napapijri|helly hansen|fjallraven|mammut|arc'teryx|arcteryx|salomon|marmot|berghaus|jack wolfskin|tommy hilfiger|tommy jeans|calvin klein|calvin klein jeans|levi's|levis|timberland|belstaff|paul & shark|ma.strum|peak performance|haglofs|didriksons|penfield|new balance|hugo|boss|j.lindeberg|gant|superdry|nautica|autry|birkenstock|under armour|snow peak|goldwin|montbell|houston|merz b. schwanen|66 north|adidas originals|adidas|nike|puma|reebok|asics|converse|vans|g.h. bass|diemme|sebago|dr. martens|clarks originals|paraboot`.split('|');
const UNDERGROUND = `carhartt wip|carhartt|dickies|stussy|obey|huf|thrasher|santa cruz|dime|by parra|parra|patta|gramicci|butter goods|polar skate co.|polar|pop trading company|brain dead|no problemo|aries|heresy|thisisneverthat|cleptomanicx|iriedaily|wemoto|alpha industries|arte antwerp|arte|daily paper|metalwood|new amsterdam surf association|stockholm surfboard club|our legacy|homeboy|reell|karl kani|volcom|dc|dc shoes|element|rvca|neighborhood|wtaps|beams|market|awake ny|real bad man|online ceramics|mitchell & ness|new era|vans|umbro|oakley|asphaltgold|goodhood worldwide|purple mountain observatory|nudie jeans|pica pica|champion|satisfy|roa|jordan|air jordan|burton|horsefeathers|meatfly|funstorm|nugget|686|dope|montec|quiksilver|billabong|picture|picture organic clothing|uskees|stan ray|taikan|edwin|wax london|lazy oaf|represent`.split('|');
const CITY = `bushman|pompeii|knowledgecotton apparel|thinking mu|ecoalf|colorful standard|calvin klein|calvin klein jeans|sunflower|samsoe samsoe|selected|jack & jones|only|only & sons|zara|pull&bear|bershka|h&m|mango|reserved|cropp|house|sinsay|jeanerica|damson madder|amomento|girls of dust|lemaire|auralee|margaret howell|hanover|s.n.s. herning|nn07|wood wood|les deux|norse projects|tommy hilfiger|tommy jeans|levi's|ami paris|sporty & rich|filippa k|minimum|rains|berner kuhl|samsoe & samsoe|gant|tiger of sweden|boss|hugo|j.lindeberg|sunspel|paul smith|stenstroms|a day's march|morris|jack & jones|pockies|herschel`.split('|');
const sets = { casual: new Set(CASUAL), mestsky: new Set(CITY), underground: new Set(UNDERGROUND) };

export function stylesFor(brand, fallback) {
  const b = plain(brand);
  const hit = Object.keys(sets).filter(k => sets[k].has(b));
  return hit.length ? hit : [...fallback];
}
// Značky, ktoré používateľ výslovne chce.
const WANTED = new Set(['stone island', 'c.p. company', 'columbia', 'the north face', 'patagonia', 'lacoste', 'fred perry', 'carhartt wip', 'dickies', 'stussy', 'nike', 'adidas', 'jordan']);
// Málo dostupné, preto do výberu ide každý zľavnený kus.
export const isRare = brand => ['stone island', 'c.p. company'].includes(plain(brand));
export const isWanted = brand => WANTED.has(plain(brand));
export const isKnownBrand = brand => Object.values(sets).some(s => s.has(plain(brand)));

// Poradie je dôležité: prvé pravidlo, ktoré sedí, vyhráva.
const RULES = [
  ['lyziarky', /\bski[- ]?boots?\b|\bskischuh|\blyziarky\b|\blyzaky\b|\blyziarsk\w+ (?:topank|obuv)|\blyzarsk\w+ bot|\bsnowboard[- ]?boots?\b|\bsnowboardschuh|\bsnowboardov\w+ (?:topank|obuv|bot)/],
  ['lyziarske-nohavice', /\b(?:ski|snowboard|snow)[- ]?(?:pants?|trousers?|bibs?|hose)\b|\blyziarsk\w* (?:\w+ )?nohavice|\blyzarsk\w* (?:\w+ )?kalhoty|\bsnowboardov\w* (?:\w+ )?(?:nohavice|kalhoty)|\bskihose/],
  ['prilby', /\bhelmets?\b(?! bag)|\bprilb\w*|\bhelm[ay]?\b|\bskihelm/],
  ['okuliare', /\b(?:ski|snow|snowboard)[- ]?goggles?\b|\bgoggles\b(?! (?:jacket|hood|zip))|\bgoggle$|\blyziarske okuliare|\blyzarske bryle|\bskibrille/],
  ['rukavice', /\bgloves?\b|\bmittens?\b|\bmitts?\b|\brukavic\w*|\b\w*handschuh\w*|\bguantes?\b|\bpalcaky\b/],
  ['ciapky', /\bbeanies?\b|\bbobble hats?\b|\b\w*mutzen?\b|\bgorros?\b|\bciapk\w*|\bkulich\w*|\bbalaclavas?\b|\bkukl[ay]\b|\bdocker cap\b|\bknit(?:ted)? (?:hat|cap)s?\b|\bwool hats?\b/],
  ['termo', /\bbase[- ]?layers?\b|\bthermal (?:underwear|top|tights|leggings|pants|shirt|set|long)\b|\bthermo ?(?:underwear|wasche)\b|\btermo ?(?:pradlo|bielizen|tricko|spodky|legin\w*)|\bfunkcn\w+ (?:pradlo|bielizen)|\blong johns?\b/],
  ['doplnky', /\bcaps?\b|\bhats?\b|\bscar(?:f|ves|fs)\b|\bsal(?:y)?\b(?=.*(?:pleten|vln))|\bschal\b|\bbufandas?\b|\bsocks?\b|\bsocken\b|\bponozk\w*|\bbelts?\b|\bopask\w*|\bcalcetin\w*|\bbags?\b|\bbackpacks?\b|\brucksack\b|\bbatoh\w*|\bhipbags?\b|\btote\b|\bduffle bag\b|\bwallets?\b|\bpenazenk\w*|\bsunglasses\b|\bglasses\b|\bokuliare\b|\bneck ?(?:warmer|gaiter)s?\b|\bnakrcnik\w*|\bheadband\b|\bcelenk\w*|\bgorra\b|\bsiltovk\w*|\bboxers?\w*|\btrunks\b|\bunderwears?\b|\bbriefs\b|\bbandana\b|\bcubrecuello\b|\b(?:59|9)(?:fifty|forty|twenty)\b|\bgaiters?\b/],
  ['topanky', /\bsneakers?\b|\bshoes?\b|\bboots?\b|\btrainers?\b|\bloafers?\b|\bsandals?\b|\bslides?\b|\bclogs?\b|\bmules?\b|\bfootwear\b|\btopank\w*|\bobuv\b|\bbot(?:y|as)\b|\btenisk\w*|\bzapatillas?\b|\bschuhe?\b|\bstiefel\b|\bslippers?\b|\bchelsea\b/],
  ['kosele', /\bovershirts?\b|\bshirt jackets?\b/],
  ['ine', /\bdress(?:es)?\b|\bskirts?\b|\bsaty\b|\bsukn\w*|\bvestidos?\b|\bfaldas?\b|\bjumpsuits?\b|\bbikinis?\b|\bswim\w*|\bplavk\w*|\bbathrobe\b|\bpyjamas?\b|\btracksuit\b|\bsuprav\w*/],
  ['svetre', /\b(?:knit(?:ted)?|sweater) vests?\b/],
  ['nohavice', /\bsweat ?-?pants?\b|\b(?:pants?|trousers?|joggers?|jeans|leggings?|shorts?(?! ?-?(?:sleeve|jacket|coat|zip)))\b/],
  ['tricka', /\bt-? ?shirts?\b|\btees?\b/],
  ['mikiny', /\bhood(?:ie|ies|ed sweat\w*|y)\b|\bsweat\s?-?shirts?\b|\bcrew ?-?necks?\b|\bsweats?\b|\bmikin\w*|\bfleeces?\b|\bhooded\b(?!.*\b(?:jacket|coat|parka|vest)\b)|\bsudaderas?\b|\bhalf[- ]zip\b|\btrack ?tops?\b|\bzip ?hood\b|\bkapuzen\w*|\bpile\b/],
  ['bundy', /\bjackets?\b|\b\w*jacken?\b|\bcoats?\b|\bparkas?\b|\banoraks?\b|\bpuffers?\b|\bwindbreakers?\b|\bouterwear\b|\bbund[ay]\b|\bkabat\w*|\bvests?\b|\bgilets?\b|\bvesta\b|\bvesty\b|\bchaquetas?\b|\babrigos?\b|\bblazers?\b|\bbombers?\b|\bwinterjacket\b|\bshell\b|\bchaleco\b|\bponcho\b|\braincoat\b|\bwesten?\b/],
  ['svetre', /\bknits?\b|\bknitwear\b|\bsweaters?\b|\bjumpers?\b|\bcardigans?\b|\bpullovers?\b|\bsveter\w*|\bsvetr\w*|\bjersey de punto\b|\bstrick\w*/],
  ['nohavice', /\bpants?\b|\btrousers?\b|\bjeans?\b|\bdenim(?!\s+(?:shirt|jacket))\b|\bshorts?(?! ?-?sleeve)\b|\bchinos?\b|\bjoggers?\b|\bleggings?\b|\bcargos?\b|\bnohavic\w*|\bkalhot\w*|\bkratasy\b|\bteplak\w*|\brifl\w*|\bhosen?\b|\bpantalon\w*|\bvaqueros?\b|\btights\b|\bdungarees?\b|\boveralls?\b|\bbermudas?\b/],
  ['tricka', /\bt-?\s?shirts?\b|\btees?\b|\blong ?sleeves?\b|\bl\/s\b|\btank\b|\bpolos?\b|\bpolo ?shirts?\b|\bjerseys?\b|\btrick\w*|\bcamisetas?\b|\btops?\b|\btrikot\b|\bpolokosel\w*/],
  ['kosele', /\bshirts?\b|\bkosel\w*|\bkosil\w*|\bcamisas?\b|\bhemd\w*|\bblouses?\b|\bbluz\w*|\bflannel\b|\boxford\b|\bblusas?\b/],
];

const SKI_ONLY = new Set(['lyziarky', 'lyziarske-nohavice', 'prilby', 'okuliare']);
const SHOE_TYPE = /^(?:.*> ?)?(?:shoes?|sneakers?|footwear|boots?|zapatillas|trainers?|schuhe|obuv|topanky)\b/;
export function categoryFor(...texts) {
  // Typ „shoes“ je jasný aj vtedy, keď názov znie ako bunda alebo nohavice (Puffer Boot, Jogger OX).
  if (SHOE_TYPE.test(plain(texts[1])) && !/^(?:lyziarky|doplnky)$/.test(categoryFor(texts[0]))) return 'topanky';
  // Názov výrobku je spoľahlivejší než typ a ten zas než štítky.
  for (const [i, t] of texts.entries()) {
    const s = plain(t);
    if (!s) continue;
    // Štítky (tretí text) sú príliš voľné na to, aby z nich vznikla prilba či lyžiarky.
    for (const [cat, re] of RULES) if (re.test(s) && !(i === 2 && SKI_ONLY.has(cat))) return cat;
  }
  return 'ine';
}

const NOT_CLOTHES = /\b(?:books?|magazine|mugs?|candles?|incense|tents?|plush|toys?|puzzle|posters?|stickers?|gift ?cards?|geschenkgutschein|darcekov\w+ pouka\w+|skateboards?(?! (?:tee|t-shirt|hoodie))|decks?|wheels|trucks|homeware|home ?& ?living|home|kitchen|stationery|notebooks?|headphones|cushions?|blankets?|towels?|ashtrays?|keyrings?|keychains?|lanyards?|vases?|glassware|lamps?|speakers?|chairs?|cookware|bowls?|tumblers?|flasks?|bottles?|skincare|fragrances?|perfumes?|parfum\w*|jewellery|necklaces?|bracelets?|earrings?|rings?|watch(?:es)?|susic\w*|vlozky|boot ?dryer|insoles?|thongs?|bras?|bralettes?|bandeau|lingerie|laces|shoe ?care|cosmetics|ear ?plugs?|suitcases?|luggage|ski ?poles?|bindings?|skis|snowboards?(?! (?:boots?|jacket|pants?))|lyziarske palice|viazani\w*|vosk\w*|servis\w*|boot ?bag)\b/;
export const isNotClothes = (title, type = '') => NOT_CLOTHES.test(plain(type)) || NOT_CLOTHES.test(plain(title)) ;
export const isKids = text => /\b(?:kids?|kinder|junior|juniors|youth|toddlers?|infants?|baby|boys|girls(?! of dust)|enfant|ninos?|ninas?|detsk\w*|dievcen\w*|chlapcen\w*|child(?:ren)?s?|deti|grade school|jr)\b/.test(plain(text));

const MEN = /(?:^|[^a-z])(?:men|mens|men's|man|male|hombre|herren|herr|pani|pansk\w*|muzi|muz|muzske|homme|mand)(?:[^a-z]|$)/;
const WOMEN = /(?:^|[^a-z])(?:women|womens|women's|woman|wmn|wmns|female|mujer|damen|dam|damy|damsk\w*|zeny|zena|zenske|femme|kvinde|w)(?:[^a-z]|$)/;
const UNI = /(?:^|[^a-z])(?:unisex|uni)(?:[^a-z]|$)/;
export function genderFor(texts, fallback = null) {
  const s = texts.map(plain).join(' ; ');
  if (UNI.test(s)) return 'unisex';
  const m = MEN.test(s), w = WOMEN.test(s);
  if (m && w) return 'unisex';
  return m ? 'muzi' : w ? 'zeny' : fallback;
}

const SKI = /\bski(?:ing|wear)?\b|\bskischuh\w*|\bskihose\w*|\bskijacke\w*|\bsnowboard(?:ing|ov\w*)?\b|\blyziar\w*|\blyzar\w*|\blyzaky\b|\bsnow ?pants?\b|\bfreeride\b/;
const WINTER = /\bwinter\w*|\bzimn\w*|\bpuffers?\b|\bpuff\b|\bpuffy\b|\bpresivan\w*|\bdown (?:jacket|parka|vest|coat|fill\w*|insulat\w*)|\bdaunen\w*|\bpaper\w* bunda|\bpadded\b|\binsulated\b|\bquilted\b|\bparkas?\b|\bsherpa\b|\bfleece\b|\bpile\b|\bshearling\b|\bwool(?:len|en)?\b|\blana\b|\bwolle?\b|\bvln\w*|\bmerino\b|\bcashmere\b|\balpaca\b|\blambswool\b|\bmohair\b|\bacolchad\w*|\bborreguito\b|\bthermal\b|\bthermoball\b|\bprimaloft\b|\bteddy\b|\bscar(?:f|ves)\b|\bbufandas?\b|\bsnow ?boots?\b|\bgefuttert\w*|\bwattiert\w*|\bzateplen\w*|\bomni-heat\b|\bnuptse\b|\bneck ?warmer/;
const INSULATED_BODY = /\bdown[- ]fill\w*|\bdown insulation|\binsulated\b|\binsulation\b|\bpadded\b|\bpadding\b|\bprimaloft\b|\bfleece[- ]lined\b|\bquilted lining\b|\bwattiert\w*|\bgefuttert\w*|\bacolchad\w*|\bzateplen\w*/;
const WINTER_CATS = new Set(['rukavice', 'ciapky', 'termo', 'lyziarky', 'lyziarske-nohavice', 'prilby', 'okuliare']);
const SKI_CATS = new Set(['lyziarky', 'lyziarske-nohavice', 'prilby', 'okuliare']);

export function skiFor(category, title, type = '') {
  return SKI_CATS.has(category) || SKI.test(plain(`${title} ${type}`));
}
export function winterFor(category, title, type = '', body = '') {
  if (WINTER_CATS.has(category) || skiFor(category, title, type)) return true;
  if (['tricka', 'ine'].includes(category) || /\bshorts?\b|\bcaps?\b/.test(plain(title))) return false;
  if (WINTER.test(plain(`${title} ${type}`))) return true;
  return category === 'bundy' && INSULATED_BODY.test(plain(body));
}

const COLORS = [
  ['čierna', /\b(?:black|schwarz|negr[oa]|ciern\w*|cern[ay]\w*|noir|jet|carbon)\b/],
  ['biela', /\b(?:white|weiss|blanc[oa]|biel[ay]|bil[ay]|off-?white|ecru|egret|crudo|ivory|snowstorm)\b/],
  ['sivá', /\b(?:gr[ea]y(?:melange)?|grau|gris|siv[ay]|sed[ay]|charcoal|anthracite|silver|heather(?:ed)?|ash|graphite)\b/],
  ['modrá', /\b(?:blue|navy|blau|azul|marino?e?|modr[ay]|indigo|cobalt|cyan|azure|aqua|petrol|royal|teal|blueberry|curacao|hydro|sky|total eclipse|sea spray|moonbeam)\b/],
  ['zelená', /\b(?:green|olive|khaki|grun|verde|zelen[ay]|oliva|sage|forest|moss\w*|lime|mint|coriander|mallard|dark army|cypress)\b/],
  ['hnedá', /\b(?:brown|braun|marron|hned[ay]|tobacco|chocolate|hamilton|camel|rust|auburn|terra ?cotta|clay|caramel|caribou|taupe|raisin|brindle|malaga)\b/],
  ['béžová', /\b(?:beige|greige|sandy?|cream|bezov[ay]|tan|stone(?! (?:island|wash))|oat(?:meal)?|bone|wheat|natural|fossil)\b/],
  ['červená', /\b(?:red|rot|roj[oa]|cerven[ay]|burgundy|bordeaux|maroon|wine|claret)\b/],
  ['oranžová', /\b(?:orange|naranja|oranzov[ay]|coral|peach|apricot)\b/],
  ['žltá', /\b(?:yellow|gelb|amarill[oa]|zlt[ay]|zlut[ay]|mustard|golden|buckthorn)\b/],
  ['ružová', /\b(?:pink|rosa|ruzov[ay]|rose|magnolia)\b/],
  ['fialová', /\b(?:purple|violet|lila|lilac|fialov[ay]|lavender|morado|berry|plum)\b/],
  ['viacfarebná', /\b(?:multi\w*|viacfareb\w*|camo\w*|mosaic|color dots)\b/],
];
export const colorsFor = text => { const s = plain(text); return COLORS.filter(([, re]) => re.test(s)).map(([n]) => n).slice(0, 3); };

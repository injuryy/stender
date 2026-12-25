# Dohoda medzi dátami a stránkou

`data/ponuky.json`:
```json
{
  "updatedAt": "ISO čas",
  "shops": [{ "id": "slug", "name": "Názov", "url": "https://…", "shipsToSk": true, "shippingNote": "text alebo null", "checkedAt": "ISO", "status": "ok | chyba", "error": null }],
  "products": [{
    "id": "shop:handle", "shop": "slug", "brand": "Stone Island", "title": "…",
    "styles": ["casual"], "category": "bundy", "gender": "muzi | zeny | unisex | null",
    "materials": ["bavlna"], "winter": true, "price": 89.9, "oldPrice": 179.9, "currency": "EUR",
    "discount": 50, "sizes": ["M","L"], "colors": ["čierna"],
    "images": ["https://…"], "url": "https://…", "checkedAt": "ISO"
  }],
  "links": [{ "brand": "Zara", "style": "mestsky", "label": "Výpredaj", "url": "https://…", "note": "bez cien: obchod nedovoľuje automatické čítanie" }]
}
```
- `styles`: casual (Stone Island, Columbia…), mestsky (Zara, Pull&Bear…), underground (streetwear, menšie značky). Jeden kus môže mať viac štýlov.
- `category`: bundy, mikiny, tricka, kosele, nohavice, svetre, topanky, doplnky, ine.
- `price`/`oldPrice` sú presne z obchodu. `oldPrice` null, ak ju obchod neuvádza; vtedy aj `discount` null.
- `sizes` iba skladom. `links` nemajú ceny.
- Iná mena ako EUR: `currency` pôvodná, `priceEur` prepočet s poznámkou v `rate: {"GBP": 1.0, "date": "…"}` na najvyššej úrovni.

## Doplnok: zima a lyže
- Produkt má navyše `ski: true | false`. `ski: true` vždy znamená aj `winter: true`.
- Ďalšie hodnoty `category`: lyziarky (lyžiarska obuv, aj snowboardová), lyziarske-nohavice, okuliare (lyžiarske), prilby, rukavice, ciapky, termo (termoprádlo).
- Lyžiarska bunda ostáva `bundy` + `ski: true`. Pri lyžiarkach sú `sizes` v mondopoint (napr. "27.5"), ak ich obchod tak uvádza.

## Doplnok: ďalšie polia
- `stockUnknown: true`: výpis neukazuje sklad, `sizes` je prázdne.
- `oldPriceType: "odporucana"`: stará cena je iba odporúčaná cena, nie predošlá cena obchodu.
- `shops[].trust`: prečo obchodu veríme (zobrazuje sa používateľovi).

import { LINKS } from './odkazy.mjs';
import { client } from './lib/siet.mjs';
for (const l of LINKS) {
  try { const r = await client().text(l.url); console.log('OK ', l.brand, r.url, '|', r.body.match(/<title[^>]*>([^<]*)/i)?.[1]?.trim()); }
  catch (e) { console.log('ZLE', l.brand, l.url, e.message); }
}

// Postaví statickú stránku do site/ (GitHub Pages). Každá podstránka je kópia index.html, cesty rieši app.js.
import { createHash } from 'node:crypto';
import { cp, mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SITE = path.join(ROOT, 'site');
const data = JSON.parse(await readFile(path.join(ROOT, 'data/ponuky.json'), 'utf8'));
if (!data.products?.length) throw new Error('Žiadne ponuky, stránku nestaviam.');
await rm(SITE, { recursive: true, force: true });
await mkdir(path.join(SITE, 'data'), { recursive: true });
await cp(path.join(ROOT, 'web'), SITE, { recursive: true });
await writeFile(path.join(SITE, 'data/ponuky.json'), JSON.stringify(data));
const csp = "default-src 'none'; script-src 'self'; style-src 'self'; connect-src 'self'; img-src 'self' https:; base-uri 'none'; form-action 'self'";
const meta = '<meta charset="utf-8">\n<meta http-equiv="Content-Security-Policy" content="' + csp + '">\n<meta name="robots" content="noindex">\n<meta name="description" content="Zľavnené oblečenie z viacerých obchodov na jednom mieste.">';
// Verzia v adrese: po zmene si prehliadač nestiahne nový app.js so starým data.js.
const files = ['app.js', 'data.js', 'style.css'];
const hash = createHash('sha256');
for (const f of files) hash.update(await readFile(path.join(ROOT, 'web', f)));
const v = '?v=' + hash.digest('hex').slice(0, 10);
const swap = (s, from, to) => { if (!s.includes(from)) throw new Error('Chýba ' + from); return s.replace(from, to); };
await writeFile(path.join(SITE, 'app.js'), swap(await readFile(path.join(ROOT, 'web/app.js'), 'utf8'), "'./data.js'", `'./data.js${v}'`));
let html = (await readFile(path.join(ROOT, 'web/index.html'), 'utf8')).replace('<meta charset="utf-8">', meta);
html = swap(swap(html, 'href="style.css"', `href="style.css${v}"`), 'src="app.js"', `src="app.js${v}"`);
if (!html.includes('noindex')) throw new Error('Hlavička sa nedoplnila.');
for (const p of ['index', 'ponuky', 'zima', 'kus', 'oblubene', 'obchody', '404']) await writeFile(path.join(SITE, p + '.html'), html);
await writeFile(path.join(SITE, '.nojekyll'), '');
console.log(`Stránka postavená: ${data.products.length} kusov, ${data.links.length} odkazov.`);

import fs from 'node:fs';const d=JSON.parse(fs.readFileSync(new URL('../data/ponuky.json',import.meta.url)));
const c=k=>Object.entries(d.products.reduce((a,p)=>{for(const v of [p[k]].flat())a[v]=(a[v]||0)+1;return a},{})).sort((a,b)=>b[1]-a[1]).map(x=>x.join(' ')).join(', ');
for(const k of ['shop','brand','styles','category','gender','winter','ski'])console.log(k+':',c(k));

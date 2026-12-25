// Slušné sťahovanie: priznaný User-Agent, robots.txt pre každý host, najviac 1 požiadavka za sekundu na obchod.
export const UA = 'Stender/1.0';

export function parseRobots(text) {
  const groups = [];
  let cur = null, prev = '';
  for (const raw of text.split(/\r?\n/)) {
    const m = raw.replace(/#.*/, '').match(/^\s*([\w-]+)\s*:\s*(.*?)\s*$/);
    if (!m) continue;
    const key = m[1].toLowerCase(), val = m[2];
    if (key === 'user-agent') {
      if (prev !== 'user-agent') groups.push(cur = { agents: [], rules: [], delay: 0 });
      cur.agents.push(val.toLowerCase());
    } else if (cur && (key === 'allow' || key === 'disallow')) {
      if (val) cur.rules.push({ allow: key === 'allow', path: val });
    } else if (cur && key === 'crawl-delay') cur.delay = Number(val) || 0;
    if (['user-agent', 'allow', 'disallow', 'crawl-delay'].includes(key)) prev = key;
  }
  const mine = groups.filter(g => g.agents.some(a => a !== '*' && 'oblecenielocal'.includes(a)));
  const use = mine.length ? mine : groups.filter(g => g.agents.includes('*'));
  return { rules: use.flatMap(g => g.rules), delay: Math.max(0, ...use.map(g => g.delay)) };
}

const toRe = p => new RegExp('^' + p.replace(/[.+?^{}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*').replace(/\$(?!$)/g, '\\$'));

export function robotsAllows(robots, path) {
  let best = null;
  for (const r of robots.rules) {
    if (!toRe(r.path).test(path)) continue;
    if (!best || r.path.length > best.path.length || (r.path.length === best.path.length && r.allow)) best = r;
  }
  return best ? best.allow : true;
}

// Jeden klient na obchod. `fetchFn` a `pauseMs` sa dajú vymeniť v testoch.
export function client({ fetchFn = fetch, pauseMs = 1100, timeoutMs = 25000 } = {}) {
  const robots = new Map();
  let last = 0, count = 0, delay = pauseMs;

  async function raw(url) {
    const wait = last + delay - Date.now();
    if (wait > 0) await new Promise(r => setTimeout(r, wait));
    last = Date.now(); count++;
    try {
      // Presmerovania idú ručne, aby sa robots.txt overil aj na cieľovom hoste.
      return await fetchFn(url, { headers: { 'user-agent': UA }, redirect: 'manual', signal: AbortSignal.timeout(timeoutMs) });
    } finally { last = Date.now(); }
  }

  async function robotsFor(origin) {
    if (robots.has(origin)) return robots.get(origin);
    let url = origin + '/robots.txt', res;
    for (let i = 0; i < 4; i++) {
      res = await raw(url);
      if (res.status < 300 || res.status >= 400) break;
      url = new URL(res.headers.get('location'), url).href;
    }
    let parsed;
    if (res.status === 200) parsed = parseRobots(await res.text());
    else if (res.status === 404 || res.status === 410) parsed = { rules: [], delay: 0 };
    else throw new Error(`robots.txt sa nedá prečítať (HTTP ${res.status})`);
    if (parsed.delay) delay = Math.max(delay, parsed.delay * 1000);
    robots.set(origin, parsed);
    return parsed;
  }

  async function text(url) {
    for (let i = 0; i < 5; i++) {
      const u = new URL(url);
      if (!robotsAllows(await robotsFor(u.origin), u.pathname + u.search)) throw new Error(`robots.txt nedovoľuje ${u.pathname}`);
      const res = await raw(url);
      if (res.status >= 300 && res.status < 400) { url = new URL(res.headers.get('location'), url).href; continue; }
      if (res.status !== 200) throw Object.assign(new Error(`HTTP ${res.status}: ${u.pathname}`), { status: res.status });
      return { url, body: await res.text() };
    }
    throw new Error('Priveľa presmerovaní');
  }

  return {
    text,
    async json(url) {
      const r = await text(url);
      try { return { url: r.url, data: JSON.parse(r.body) }; } catch { throw new Error(`Obchod nevrátil JSON: ${new URL(url).pathname}`); }
    },
    get count() { return count; },
  };
}

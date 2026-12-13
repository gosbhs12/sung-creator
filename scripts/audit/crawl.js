// Crawl same-origin links from a start URL. Usage: node crawl.js https://lazyowen.com out.json
const { chromium } = require('playwright');
const fs = require('fs');
(async () => {
  const start = process.argv[2];
  const out = process.argv[3];
  const origin = new URL(start).origin;
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  const seen = new Map();
  const queue = [start];
  while (queue.length && seen.size < 200) {
    const url = queue.shift();
    if (seen.has(url)) continue;
    let status = 0, title = '';
    try {
      const res = await page.goto(url, { waitUntil: 'load', timeout: 45000 }); await page.waitForTimeout(1200);
      status = res ? res.status() : 0;
      title = await page.title();
    } catch (e) { status = -1; title = String(e.message).slice(0, 80); }
    const links = status === 200 ? await page.$$eval('a[href]', as => as.map(a => a.href)) : [];
    const external = [];
    for (const l of links) {
      let u; try { u = new URL(l); } catch { continue; }
      if (u.origin !== origin) { external.push(u.origin + u.pathname); continue; }
      u.hash = ''; u.search = '';
      const s = u.toString();
      if (!seen.has(s) && !queue.includes(s)) queue.push(s);
    }
    seen.set(url, { status, title, external: [...new Set(external)] });
    console.log(status, url, '|', title);
  }
  fs.writeFileSync(out, JSON.stringify(Object.fromEntries(seen), null, 2));
  await browser.close();
})();

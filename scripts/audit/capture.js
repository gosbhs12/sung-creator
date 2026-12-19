// Capture screenshots + computed-style outline for given pages.
// Usage: node capture.js <outDir> <name>=<url> ...
const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');

async function outline(page) {
  return page.evaluate(() => {
    const keep = ['display','position','font-family','font-size','font-weight','line-height','letter-spacing',
      'color','background-color','background-image','border','border-radius','box-shadow','padding','margin','gap',
      'max-width','width','height','grid-template-columns','flex-direction','justify-content','align-items',
      'text-transform','transition','aspect-ratio','object-fit','opacity','backdrop-filter','text-decoration-line'];
    const defaults = {};
    const probe = document.createElement('div'); document.body.appendChild(probe);
    const ds = getComputedStyle(probe); keep.forEach(k => defaults[k] = ds.getPropertyValue(k)); probe.remove();
    function walk(el, depth) {
      if (depth > 14) return null;
      const cs = getComputedStyle(el);
      if (cs.display === 'none' || ['SCRIPT','STYLE','NOSCRIPT','PATH','DEFS','LINK','META'].includes(el.tagName)) return null;
      const r = el.getBoundingClientRect();
      const st = {};
      keep.forEach(k => { const v = cs.getPropertyValue(k); if (v && v !== defaults[k] && v !== 'normal' && v !== 'none' && v !== '0px' && v !== 'auto') st[k] = v; });
      const own = [...el.childNodes].filter(n => n.nodeType === 3).map(n => n.textContent.trim()).join(' ').trim();
      const node = { tag: el.tagName.toLowerCase(), cls: (el.getAttribute('class') || '').slice(0, 120), box: [Math.round(r.x), Math.round(r.y), Math.round(r.width), Math.round(r.height)], st };
      if (own) node.text = own.slice(0, 60);
      if (el.tagName === 'A') node.href = el.getAttribute('href');
      if (el.tagName === 'IMG') node.img = { alt: el.alt, nat: [el.naturalWidth, el.naturalHeight] };
      const kids = [...el.children].map(c => walk(c, depth + 1)).filter(Boolean);
      if (kids.length) node.kids = kids;
      return node;
    }
    return walk(document.body, 0);
  });
}

async function globals(page) {
  return page.evaluate(() => {
    const vars = {}; const media = new Set(); const fonts = []; const keyframes = [];
    for (const sh of document.styleSheets) {
      let rules; try { rules = sh.cssRules; } catch { continue; }
      const visit = (rs) => { for (const r of rs) {
        if (r.type === 4) { media.add(r.conditionText || r.media.mediaText); visit(r.cssRules); }
        else if (r.type === 5) fonts.push(r.cssText.slice(0, 300));
        else if (r.type === 7) keyframes.push(r.name);
        else if (r.selectorText && /^(:root|html|body|\.dark|\[data-theme)/.test(r.selectorText)) {
          for (const p of r.style) if (p.startsWith('--')) vars[r.selectorText + ' ' + p] = r.style.getPropertyValue(p).trim();
        } else if (r.cssRules) visit(r.cssRules);
      } };
      visit(rules);
    }
    return { vars, media: [...media], fonts, keyframes, htmlClass: document.documentElement.className, lang: document.documentElement.lang,
      metas: [...document.querySelectorAll('meta[name],meta[property],link[rel=canonical],link[rel=alternate]')].map(m => m.outerHTML.slice(0, 200)),
      jsonld: [...document.querySelectorAll('script[type="application/ld+json"]')].map(s => s.textContent.slice(0, 600)) };
  });
}

(async () => {
  const [outDir, ...pairs] = process.argv.slice(2);
  fs.mkdirSync(outDir, { recursive: true });
  const browser = await chromium.launch();
  for (const pair of pairs) {
    const [name, url] = pair.split('=');
    for (const [vp, w, h] of [['desktop', 1440, 900], ['mobile', 390, 844]]) {
      const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 1, isMobile: vp === 'mobile', hasTouch: vp === 'mobile' });
      const page = await ctx.newPage();
      await page.goto(url, { waitUntil: 'load', timeout: 60000 });
      await page.waitForTimeout(1500);
      // scroll through to trigger lazy/scroll animations
      await page.evaluate(async () => { for (let y = 0; y < document.body.scrollHeight; y += 600) { window.scrollTo(0, y); await new Promise(r => setTimeout(r, 120)); } window.scrollTo(0, 0); });
      await page.waitForTimeout(800);
      await page.screenshot({ path: path.join(outDir, `${name}-${vp}.png`), fullPage: true });
      fs.writeFileSync(path.join(outDir, `${name}-${vp}.outline.json`), JSON.stringify(await outline(page)));
      if (vp === 'desktop') fs.writeFileSync(path.join(outDir, `${name}.globals.json`), JSON.stringify(await globals(page), null, 2));
      console.log('captured', name, vp);
      await ctx.close();
    }
  }
  await browser.close();
})();

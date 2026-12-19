// Probe computed styles of key elements by selector on a page. Usage: node probe.js url width "label|selector" ...
const { chromium } = require('playwright');
(async () => {
  const [url, width, ...pairs] = process.argv.slice(2);
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: +width, height: 900 } });
  await page.goto(url, { waitUntil: 'load' }); await page.waitForTimeout(1200);
  const props = ['font-family','font-size','font-weight','line-height','letter-spacing','color','background-color','border','border-bottom','border-radius','box-shadow','padding','margin','gap','max-width','width','height','grid-template-columns','transition','text-transform','text-decoration'];
  for (const pair of pairs) {
    const [label, sel] = pair.split('|');
    const res = await page.evaluate(({ sel, props }) => {
      const el = document.querySelector(sel); if (!el) return null;
      const cs = getComputedStyle(el); const o = {};
      props.forEach(p => { const v = cs.getPropertyValue(p); if (v && !['none','normal','0px','auto','rgba(0, 0, 0, 0)','0px none rgb(47, 45, 45)'].includes(v)) o[p] = v; });
      const r = el.getBoundingClientRect(); o.box = [Math.round(r.x), Math.round(r.y), Math.round(r.width), Math.round(r.height)];
      o.text = (el.innerText || '').slice(0, 30).replace(/\n/g, ' '); o.cls = String(el.className).slice(0, 80);
      return o;
    }, { sel, props });
    console.log('##', label, sel, '\n', res ? JSON.stringify(res) : 'NOT FOUND');
  }
  await browser.close();
})();

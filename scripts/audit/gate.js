// Inspect the email gate on a guide detail page WITHOUT submitting.
const { chromium } = require('playwright');
(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  const scripts = [];
  page.on('response', async r => { if (r.request().resourceType() === 'script') scripts.push(r.url()); });
  await page.goto(process.argv[2], { waitUntil: 'load' });
  await page.waitForTimeout(1500);
  const info = await page.evaluate(() => {
    const forms = [...document.querySelectorAll('form')].map(f => ({ action: f.getAttribute('action'), method: f.method, html: f.outerHTML.slice(0, 1500) }));
    const sections = [...document.querySelectorAll('h2')].map(h => h.textContent.trim().slice(0, 40));
    const bodyText = document.body.innerText;
    const blurred = [...document.querySelectorAll('*')].filter(e => /blur/.test(getComputedStyle(e).filter)).map(e => ({ tag: e.tagName, cls: e.className.toString().slice(0, 100), textLen: e.innerText.length, sample: e.innerText.slice(0, 120) })).slice(0, 5);
    const pdfLinks = [...document.querySelectorAll('a[href*=".pdf"]')].map(a => ({ href: a.getAttribute('href'), text: a.innerText.trim(), download: a.getAttribute('download') }));
    return { forms, sections, bodyLen: bodyText.length, blurred, pdfLinks, ls: Object.keys(localStorage), cookies: document.cookie };
  });
  console.log(JSON.stringify(info, null, 2));
  console.log('SCRIPTS', scripts.filter(s => s.includes('lazyowen')));
  // search scripts for endpoints
  for (const s of scripts.filter(s => s.includes('lazyowen'))) {
    const txt = await (await fetch(s)).text();
    const hits = [...new Set((txt.match(/["'`](\/api\/[a-zA-Z0-9_\-/]+|https:\/\/[a-z0-9.\-]*(supabase|formspree|googleapis|script\.google|stibee|mailchimp|resend|beehiiv|convertkit|airtable|workers\.dev)[^"'`]*)["'`]/g) || []))];
    const store = [...new Set((txt.match(/(localStorage|sessionStorage)\.(get|set)Item\(["'`][^"'`]+/g) || []))];
    const cookie = [...new Set((txt.match(/document\.cookie[^;]{0,80}/g) || []))];
    if (hits.length || store.length || cookie.length) console.log('\n', s, '\n endpoints', hits, '\n storage', store, '\n cookie', cookie);
  }
  await browser.close();
})();

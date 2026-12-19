/** Tiny static file server for a built site (used by scripts that drive a browser over `dist/`). */
import { createServer } from 'node:http';
import { existsSync, readFileSync, statSync } from 'node:fs';
import { extname, join, normalize } from 'node:path';

const MIME: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css',
  '.js': 'text/javascript',
  '.json': 'application/json',
  '.woff2': 'font/woff2',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
  '.xml': 'application/xml',
  '.pdf': 'application/pdf',
};

/** Serves `dir`; with `base` (e.g. '/sung-creator/') the site is reachable under that sub-path. */
export async function serveDir(dir: string, base = '/'): Promise<{ url: string; close: () => void }> {
  const server = createServer((req, res) => {
    let raw = decodeURIComponent((req.url ?? '/').split('?')[0]);
    if (base !== '/' && raw.startsWith(base)) raw = '/' + raw.slice(base.length);
    const path = normalize(raw).replace(/^(\.\.[/\\])+/, '');
    let file = join(dir, path);
    if (existsSync(file) && statSync(file).isDirectory()) file = join(file, 'index.html');
    if (!existsSync(file)) {
      res.writeHead(404);
      res.end();
      return;
    }
    res.writeHead(200, { 'content-type': MIME[extname(file)] ?? 'application/octet-stream' });
    res.end(readFileSync(file));
  });
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address() as { port: number };
  return { url: `http://127.0.0.1:${port}`, close: () => server.close() };
}

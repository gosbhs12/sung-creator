/**
 * Tiny static server that mimics GitHub Pages for tests:
 *   tsx scripts/serve-static.ts <dir> <port> [basePath]
 * Serves <dir> under basePath (e.g. /sung-creator/), directory → index.html,
 * unknown paths → <dir>/404.html with status 404.
 */
import { createServer } from 'node:http';
import { createReadStream, existsSync, statSync } from 'node:fs';
import { extname, join, normalize, resolve } from 'node:path';

const TYPES: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css',
  '.js': 'text/javascript',
  '.json': 'application/json',
  '.xml': 'application/xml',
  '.txt': 'text/plain; charset=utf-8',
  '.pdf': 'application/pdf',
  '.png': 'image/png',
  '.webp': 'image/webp',
  '.svg': 'image/svg+xml',
  '.woff2': 'font/woff2',
  '.ico': 'image/x-icon',
};

export function serve(dirArg: string, port: number, baseArg = '/') {
  const root = resolve(dirArg);
  const base = `/${baseArg.replace(/^\/+|\/+$/g, '')}/`.replace('//', '/');
  return createServer((req, res) => {
    const url = new URL(req.url ?? '/', 'http://x');
    let file: string | null = null;
    if (url.pathname.startsWith(base)) {
      const rel = decodeURIComponent(url.pathname.slice(base.length));
      const candidate = normalize(join(root, rel));
      if (candidate.startsWith(root)) {
        if (existsSync(candidate) && statSync(candidate).isFile()) file = candidate;
        else if (existsSync(join(candidate, 'index.html'))) {
          if (!url.pathname.endsWith('/')) {
            res.writeHead(301, { Location: `${url.pathname}/` }).end();
            return;
          }
          file = join(candidate, 'index.html');
        }
      }
    }
    const status = file ? 200 : 404;
    file ??= join(root, '404.html');
    res.writeHead(status, { 'Content-Type': TYPES[extname(file)] ?? 'application/octet-stream' });
    createReadStream(file).pipe(res);
  }).listen(port, () => console.log(`serving ${root} at http://localhost:${port}${base}`));
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const [dir = 'dist', port = '4400', base = '/'] = process.argv.slice(2);
  serve(dir, Number(port), base);
}

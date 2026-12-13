import { handle, type Env } from './handler.ts';

export default {
  async fetch(request: Request, env: Env, ctx: { waitUntil(p: Promise<unknown>): void }): Promise<Response> {
    return handle(request, env, {
      fetch: (url, init) => fetch(url, init),
      waitUntil: (p) => ctx.waitUntil(p),
      now: () => new Date(),
    });
  },
};

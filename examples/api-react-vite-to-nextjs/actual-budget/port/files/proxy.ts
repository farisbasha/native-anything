// The content security policy the sync-server sends with the client (packages/sync-server/src/app.ts), with one change: the
// App Router puts its page data in inline scripts, which that policy's script-src ('self' 'unsafe-eval' blob:) blocks. Each
// response gets a fresh nonce instead of 'unsafe-inline'; Next.js adds it to its own scripts.
import { type NextRequest, NextResponse } from 'next/server';

export function proxy(request: NextRequest) {
  const nonce = Buffer.from(crypto.randomUUID()).toString('base64');
  const csp = [
    "default-src 'self' blob:",
    "img-src 'self' blob: data:",
    `script-src 'self' 'nonce-${nonce}' 'unsafe-eval' blob:`,
    "style-src 'self' 'unsafe-inline'",
    "font-src 'self' data:",
    'connect-src http: https:',
  ].join('; ');
  const headers = new Headers(request.headers);
  headers.set('x-nonce', nonce);
  headers.set('Content-Security-Policy', csp);
  const response = NextResponse.next({ request: { headers } });
  response.headers.set('Content-Security-Policy', csp);
  return response;
}

export const config = {
  // pages only: the static files and the server's own paths keep their headers
  matcher: [{ source: '/((?!_next/static|_next/image|kcab|data|favicon|sql-wasm).*)', missing: [{ type: 'header', key: 'next-router-prefetch' }] }],
};

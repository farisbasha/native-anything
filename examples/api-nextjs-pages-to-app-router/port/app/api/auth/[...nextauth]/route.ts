import NextAuth from 'next-auth';

import { getAuthOptions } from '@/lib/nextAuth';
import { withJsonCharset } from '@/lib/route';

type Context = { params: Promise<{ nextauth: string[] }> };

// NextAuth 4 under a route handler: `NextAuth(req, ctx, options)`. The original exported one handler for every method,
// so every method goes to NextAuth here too (the App Router would otherwise answer the others with its own 405).
const auth = async (req: Request, ctx: Context) => {
  const { nextauth } = await ctx.params;
  const authOptions = getAuthOptions({ method: req.method, nextauth });

  const response: Response = await NextAuth(req as any, ctx as any, authOptions);

  // Under the Pages Router NextAuth wrote a plain-text error ("This action with HTTP DELETE is not supported") with no
  // Content-Type; a Response built from a string gets `text/plain;charset=UTF-8` added. Send such a body as bytes instead.
  if (response.headers.get('content-type') === 'text/plain;charset=UTF-8') {
    const headers = new Headers(response.headers);
    headers.delete('content-type');

    return new Response(await response.arrayBuffer(), {
      status: response.status,
      statusText: response.statusText,
      headers,
    });
  }

  // NextAuth's JSON answers too (pack rule api.11)
  return withJsonCharset(response);
};

export {
  auth as GET,
  auth as POST,
  auth as PUT,
  auth as PATCH,
  auth as DELETE,
  auth as HEAD,
  auth as OPTIONS,
};

/**
 * `revalidatePath()` in the Next.js app refreshed cached server-rendered pages after a write. Express has no page
 * cache. When a Next.js frontend still runs next to this API, set REVALIDATE_URL to an endpoint of that frontend
 * (it should call revalidatePath/revalidateTag after checking REVALIDATE_SECRET); otherwise this does nothing.
 */
export function revalidate(...paths: string[]): void {
  const url = process.env.REVALIDATE_URL;
  if (!url) return;
  void fetch(url, {
    method: 'POST',
    headers: { 'content-type': 'application/json', authorization: `Bearer ${process.env.REVALIDATE_SECRET ?? ''}` },
    body: JSON.stringify({ paths }),
  }).catch(() => undefined);
}

import { router } from '@inertiajs/react';

/**
 * The client half of a server action. The original's components call an action as a function (`useActionState`, `<form
 * action={fn}>`); here the function posts the form to the page's own path with `X-Action: <name>` and returns what the
 * Laravel controller answered. A redirect the action asked for (303 + `x-action-redirect: <target>;push`, as in Next.js) is
 * followed and the call never settles, like a Next.js action that redirects.
 */
export async function callAction<T>(name: string, form?: FormData): Promise<T> {
  const res = await fetch(window.location.pathname + window.location.search, {
    method: 'POST',
    headers: { 'X-Action': name, Accept: 'application/json' },
    body: form ?? new FormData(),
    credentials: 'same-origin',
  });
  const redirect = res.headers.get('x-action-redirect');
  if (redirect) {
    const target = redirect.split(';')[0];
    if (/^https?:\/\//.test(target)) window.location.assign(target);
    else router.visit(target);
    return new Promise<T>(() => {});
  }
  if (!res.ok) throw new Error(`action ${name} failed with ${res.status}`);
  return (await res.json()) as T;
}

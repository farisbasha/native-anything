import { router, usePage } from '@inertiajs/react';

/** The `next/navigation` hooks the components use, on top of Inertia's router and page. */
export function useRouter() {
  return {
    push: (href: string) => router.visit(href),
    replace: (href: string) => router.visit(href, { replace: true }),
    refresh: () => router.reload(),
    back: () => window.history.back(),
  };
}

export function usePathname(): string {
  return usePage().url.split('?')[0];
}

export function useSearchParams(): URLSearchParams {
  const url = usePage().url;
  const i = url.indexOf('?');
  return new URLSearchParams(i < 0 ? '' : url.slice(i + 1));
}

'use client';
// The react-router API that Actual's components call, served by the Next.js App Router.
//
// The address bar, history and navigation belong to Next.js (`next/navigation`): `useNavigate` pushes through Next's router, the
// top-level routes are App Router folders (`app/`), and their pages hand the matched params and the route's base to the components
// through `RouteScope`. What stays here is what react-router did INSIDE components: the descendant `<Routes>` tables (the title bar,
// the reports dashboard, the signed-out screens, the phone tab bar), `<Outlet>`, `<NavLink>`, `<Navigate>` and the hooks.
// The bundler maps every `import ... from 'react-router'` of the client to this file (next.config.mjs), so no component changes.
//
// Behaviour follows react-router 8 (the version the original pins): route ranking, relative paths in descendant `<Routes>`,
// `NavLink`'s `active` class and `aria-current`, `Link`'s replace-on-same-address. Not ported: data routers, loaders, blockers.
import {
  Children,
  createContext,
  Fragment,
  isValidElement,
  useCallback,
  useContext,
  useEffect,
  useMemo,
} from 'react';
import type { CSSProperties, MouseEvent, ReactElement, ReactNode } from 'react';
import {
  usePathname,
  useParams as useNextParams,
  useRouter,
  useSearchParams as useNextSearchParams,
} from 'next/navigation';

type Params = Record<string, string | undefined>;
export type To = string | { pathname?: string; search?: string; hash?: string };
export type NavigateOptions = { replace?: boolean; state?: unknown; preventScrollReset?: boolean; flushSync?: boolean };
export type Location = { pathname: string; search: string; hash: string; state: unknown; key: string };
export type NavigateFunction = (to: To | number, options?: NavigateOptions) => Promise<void> | void;

type Scope = { base: string; params: Params; outlet: ReactNode };
const ScopeContext = createContext<Scope>({ base: '/', params: {}, outlet: null });

/** Used by the App Router pages and layouts: the base path, params and outlet of the route that matched. */
export function RouteScope({
  base,
  params,
  outlet,
  children,
}: { base?: string; params?: Params; outlet?: ReactNode; children: ReactNode }) {
  const parent = useContext(ScopeContext);
  const value = useMemo(
    () => ({ base: base ?? parent.base, params: { ...parent.params, ...params }, outlet: outlet ?? null }),
    [base, params, outlet, parent],
  );
  return <ScopeContext.Provider value={value}>{children}</ScopeContext.Provider>;
}

// ---------------------------------------------------------------------------------------------------------------- location state
// react-router keeps `state` in the history entry. Next's App Router owns `history.state`, so the state of each address is kept
// here, written when navigating and read by `useLocation` while that address is shown.
const stateByHref = new Map<string, unknown>();
const keyByHref = new Map<string, string>();
let keyCounter = 0;

function joinTo(to: To): string {
  if (typeof to === 'string') return to;
  return `${to.pathname ?? ''}${to.search ? (to.search.startsWith('?') ? to.search : `?${to.search}`) : ''}${
    to.hash ? (to.hash.startsWith('#') ? to.hash : `#${to.hash}`) : ''
  }`;
}

function resolvePath(to: string, from: string): string {
  if (to === '' || to.startsWith('?') || to.startsWith('#')) return from.replace(/[?#].*$/, '') + to;
  if (to.startsWith('/')) return to;
  const segments = from.replace(/[?#].*$/, '').split('/').filter(Boolean);
  for (const part of to.split('/')) {
    if (part === '..') segments.pop();
    else if (part !== '.' && part !== '') segments.push(part);
  }
  const tail = to.match(/[?#].*$/)?.[0] ?? '';
  return `/${segments.join('/')}${to.endsWith('/') && !tail ? '/' : ''}${tail.startsWith('/') ? '' : tail}`;
}

// ---------------------------------------------------------------------------------------------------------------- matching
type PathPattern = string | { path: string; end?: boolean; caseSensitive?: boolean };
export type PathMatch = { params: Params; pathname: string; pathnameBase: string; pattern: PathPattern };

export function matchPath(pattern: PathPattern, pathname: string): PathMatch | null {
  const p = typeof pattern === 'string' ? { path: pattern, end: true, caseSensitive: false } : pattern;
  const end = p.end ?? true;
  const names: string[] = [];
  let source = `^${p.path
    .replace(/\/*\*?$/, '')
    .replace(/^\/*/, '/')
    .replace(/[\\.*+^${}|()[\]]/g, '\\$&')
    .replace(/\/:([\w-]+)(\?)?/g, (_m, name: string, optional?: string) => {
      names.push(name);
      return optional ? '(?:/([^\\/]+))?' : '/([^\\/]+)';
    })}`;
  if (p.path.endsWith('*')) {
    names.push('*');
    source += p.path === '*' || p.path === '/*' ? '(.*)$' : '(?:\\/(.+)|\\/*)$';
  } else if (end) {
    source += '\\/*$';
  } else if (p.path !== '' && p.path !== '/') {
    source += '(?:(?=\\/|$))';
  }
  const match = new RegExp(source, p.caseSensitive ? undefined : 'i').exec(pathname);
  if (!match) return null;
  const matched = match[0];
  let pathnameBase = matched.replace(/(.)\/+$/, '$1');
  const params: Params = {};
  names.forEach((name, i) => {
    const value = match[i + 1];
    if (name === '*') {
      const splat = value ?? '';
      pathnameBase = matched.slice(0, matched.length - splat.length).replace(/(.)\/+$/, '$1');
    }
    params[name] = value === undefined ? undefined : decodeURIComponent(value);
  });
  return { params, pathname: matched, pathnameBase, pattern };
}

type RouteProps = { path?: string; index?: boolean; element?: ReactNode; children?: ReactNode; caseSensitive?: boolean };
type Branch = { routes: { path: string; element: ReactNode }[]; path: string; score: number; caseSensitive?: boolean };

/** `<Route>` is only read by `<Routes>`, as in react-router. */
export function Route(_props: RouteProps): ReactElement | null {
  return null;
}

function joinPaths(a: string, b: string) {
  return `${a}/${b}`.replace(/\/\/+/g, '/');
}

function collect(children: ReactNode, parentPath: string, parents: Branch['routes'], out: Branch[]) {
  Children.forEach(children, (child) => {
    if (!isValidElement(child)) return;
    if (child.type === Fragment) {
      collect((child.props as { children?: ReactNode }).children, parentPath, parents, out);
      return;
    }
    const props = child.props as RouteProps;
    const path = props.index ? parentPath : joinPaths(parentPath, props.path ?? '');
    const routes = [...parents, { path, element: props.element ?? null }];
    out.push({ routes, path, score: score(path, Boolean(props.index)), caseSensitive: props.caseSensitive });
    if (props.children) collect(props.children, path, routes, out);
  });
}

// react-router's ranking: static segments 10, dynamic 3, empty 1, index +2, a splat -2
function score(path: string, index: boolean) {
  const segments = path.split('/');
  let s = segments.length;
  if (segments.includes('*')) s -= 2;
  if (index) s += 2;
  for (const seg of segments.filter((x) => x !== '*')) s += /^:[\w-]+/.test(seg) ? 3 : seg === '' ? 1 : 10;
  return s;
}

function leafHasChildren(branch: Branch, all: Branch[]) {
  return all.some((b) => b !== branch && b.routes.length > branch.routes.length && b.routes[branch.routes.length - 1] === branch.routes[branch.routes.length - 1]);
}

export function Routes({ children, location }: { children: ReactNode; location?: Partial<Location> | string }) {
  const scope = useContext(ScopeContext);
  const current = useLocation();
  const pathname = typeof location === 'string' ? location : (location?.pathname ?? current.pathname);
  const branches = useMemo(() => {
    const out: Branch[] = [];
    collect(children, '/', [], out);
    return out;
  }, [children]);
  // descendant <Routes> match the part of the address below the route that rendered them
  const base = scope.base === '/' ? '' : scope.base;
  if (base && !pathname.toLowerCase().startsWith(base.toLowerCase())) return null;
  const remaining = pathname.slice(base.length) || '/';
  let best: { branch: Branch; match: PathMatch } | null = null;
  for (const branch of branches) {
    // a layout route matches only through one of its children, or by itself when it has none
    const isLayoutOnly = leafHasChildren(branch, branches) && !branch.path.endsWith('*');
    if (isLayoutOnly) continue;
    const match = matchPath({ path: branch.path, end: true, caseSensitive: branch.caseSensitive }, remaining);
    if (match && (!best || branch.score > best.branch.score)) best = { branch, match };
  }
  if (!best) return null;
  const { branch, match } = best;
  const params = { ...scope.params, ...match.params };
  const nextBase = joinPaths(base || '/', match.pathnameBase);
  let element: ReactNode = null;
  for (let i = branch.routes.length - 1; i >= 0; i--) {
    element = (
      <ScopeContext.Provider value={{ base: nextBase, params, outlet: element }}>{branch.routes[i].element}</ScopeContext.Provider>
    );
  }
  return <>{element}</>;
}

export function Outlet(): ReactElement | null {
  return <>{useContext(ScopeContext).outlet}</>;
}

// ---------------------------------------------------------------------------------------------------------------- hooks
export function useLocation(): Location {
  const pathname = usePathname() ?? '/';
  const searchParams = useNextSearchParams();
  const query = searchParams?.toString() ?? '';
  const search = query ? `?${query}` : '';
  const hash = typeof window === 'undefined' ? '' : window.location.hash;
  const href = pathname + search + hash;
  return useMemo(() => {
    if (!keyByHref.has(href)) keyByHref.set(href, keyCounter === 0 ? 'default' : (++keyCounter).toString(36));
    if (keyCounter === 0) keyCounter = 1;
    return { pathname, search, hash, state: stateByHref.get(href) ?? null, key: keyByHref.get(href) ?? 'default' };
  }, [pathname, search, hash, href]);
}

export function useParams<T extends Params = Params>(): T {
  const scope = useContext(ScopeContext);
  const nextParams = useNextParams() as Record<string, string | string[]> | null;
  return useMemo(() => {
    const fromFolder: Params = {};
    for (const [k, v] of Object.entries(nextParams ?? {})) fromFolder[k] = Array.isArray(v) ? v.join('/') : decodeURIComponent(v);
    return { ...fromFolder, ...scope.params } as T;
  }, [nextParams, scope.params]);
}

export function useNavigate(): NavigateFunction {
  const router = useRouter();
  const scope = useContext(ScopeContext);
  const location = useLocation();
  return useCallback(
    (to: To | number, options: NavigateOptions = {}) => {
      if (typeof to === 'number') {
        if (to === -1) router.back();
        else if (to === 1) router.forward();
        else window.history.go(to);
        return Promise.resolve();
      }
      const raw = joinTo(to);
      const from = raw.startsWith('?') || raw.startsWith('#') || raw === '' ? location.pathname : scope.base;
      const href = resolvePath(raw, from);
      if (options.state !== undefined) stateByHref.set(href, options.state);
      else stateByHref.delete(href);
      keyByHref.delete(href);
      if (options.replace) router.replace(href, { scroll: false });
      else router.push(href, { scroll: false });
      return Promise.resolve();
    },
    [router, scope.base, location.pathname],
  );
}

export function useHref(to: To): string {
  const scope = useContext(ScopeContext);
  const raw = joinTo(to);
  return raw.startsWith('/') ? raw : resolvePath(raw, scope.base);
}

export function useMatch(pattern: PathPattern): PathMatch | null {
  const { pathname } = useLocation();
  return useMemo(() => matchPath(pattern, pathname), [pattern, pathname]);
}

type SetSearchParams = (
  next: URLSearchParams | Record<string, string> | string | ((prev: URLSearchParams) => URLSearchParams),
  options?: NavigateOptions,
) => void;

export function useSearchParams(): [URLSearchParams, SetSearchParams] {
  const location = useLocation();
  const navigate = useNavigate();
  const params = useMemo(() => new URLSearchParams(location.search), [location.search]);
  const set = useCallback<SetSearchParams>(
    (next, options) => {
      const value = typeof next === 'function' ? next(new URLSearchParams(location.search)) : new URLSearchParams(next as string);
      const query = value.toString();
      void navigate(`${location.pathname}${query ? `?${query}` : ''}`, options);
    },
    [location.pathname, location.search, navigate],
  );
  return [params, set];
}

// ---------------------------------------------------------------------------------------------------------------- components
export function Navigate({ to, replace, state }: { to: To; replace?: boolean; state?: unknown }) {
  const navigate = useNavigate();
  const target = joinTo(to);
  // biome-ignore lint/correctness/useExhaustiveDependencies: navigate once per target, as react-router does
  useEffect(() => {
    void navigate(target, { replace, state });
  }, [target]);
  return null;
}

type LinkProps = Omit<React.AnchorHTMLAttributes<HTMLAnchorElement>, 'href'> & {
  to: To;
  replace?: boolean;
  state?: unknown;
};

function useLinkClick(to: To, replace: boolean | undefined, state: unknown, onClick?: (e: MouseEvent<HTMLAnchorElement>) => void, target?: string) {
  const navigate = useNavigate();
  const location = useLocation();
  const href = useHref(to);
  return (e: MouseEvent<HTMLAnchorElement>) => {
    onClick?.(e);
    if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.altKey || e.ctrlKey || e.shiftKey) return;
    if (target && target !== '_self') return;
    e.preventDefault();
    const same = location.pathname + location.search + location.hash === href;
    void navigate(href, { replace: replace ?? same, state });
  };
}

export function Link({ to, replace, state, onClick, target, ...rest }: LinkProps) {
  const href = useHref(to);
  const handle = useLinkClick(to, replace, state, onClick, target);
  return <a {...rest} href={href} target={target} onClick={handle} />;
}

type RenderState = { isActive: boolean; isPending: boolean; isTransitioning: boolean };
type NavLinkProps = Omit<LinkProps, 'className' | 'style' | 'children'> & {
  end?: boolean;
  caseSensitive?: boolean;
  className?: string | ((s: RenderState) => string | undefined);
  style?: CSSProperties | ((s: RenderState) => CSSProperties | undefined);
  children?: ReactNode | ((s: RenderState) => ReactNode);
};

export function NavLink({ to, end = false, caseSensitive = false, className, style, children, replace, state, onClick, target, ...rest }: NavLinkProps) {
  const { pathname } = useLocation();
  const href = useHref(to);
  const handle = useLinkClick(to, replace, state, onClick, target);
  const toPath = href.replace(/[?#].*$/, '');
  const a = caseSensitive ? pathname : pathname.toLowerCase();
  const b = caseSensitive ? toPath : toPath.toLowerCase();
  const isActive = a === b || (!end && b !== '/' && a.startsWith(b) && a.charAt(b.length) === '/');
  const s: RenderState = { isActive, isPending: false, isTransitioning: false };
  const cls = typeof className === 'function' ? className(s) : [className, isActive ? 'active' : null].filter(Boolean).join(' ');
  return (
    <a
      {...rest}
      href={href}
      target={target}
      aria-current={isActive ? 'page' : undefined}
      className={cls || undefined}
      style={typeof style === 'function' ? style(s) : style}
      onClick={handle}
    >
      {typeof children === 'function' ? children(s) : children}
    </a>
  );
}

/** The router itself is Next.js: the old router components only pass their children through. */
export function BrowserRouter({ children }: { children?: ReactNode }) {
  return <>{children}</>;
}
export const MemoryRouter = BrowserRouter;

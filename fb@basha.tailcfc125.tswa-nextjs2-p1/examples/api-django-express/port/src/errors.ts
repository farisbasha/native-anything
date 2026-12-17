/**
 * What a handler answers. Django: the four exception handlers of `config/urls.py` (Ninja envelope) and, for everything
 * they do not catch, Django's own HTML pages.
 */
export type Kind = 'json' | 'html' | 'text';

export class Reply {
  constructor(
    public status: number,
    public body: unknown,
    public kind: Kind = 'json',
    public headers: Record<string, string> = {},
    /** a 403 names the resource after the URL, not after the call site (see `resourceFromPath`) */
    public forbiddenFromPath = false,
  ) {}
}

export const ok = (body: unknown, status = 200): Reply => new Reply(status, body);
/** `HttpResponse(status=204)`: empty, `text/html; charset=utf-8` */
export const noContent = (): Reply => new Reply(204, '', 'html');

export const errors = (status: number, errs: Record<string, string[]>): Reply => new Reply(status, { errors: errs });
/** `ResourceNotFound(resource)` -> 404 */
export const notFound = (resource: string): Reply => errors(404, { [resource]: ['not found'] });
/** `AuthorizationError` -> 403 */
export const forbidden = (_resource: string): Reply => new Reply(403, null, 'json', {}, true);
/** `HttpError(401)` -> `{"errors": {"token": ["is missing"]}}` */
export const unauthorized = (): Reply => errors(401, { token: ['is missing'] });

/** Django `page_not_found` (DEBUG off, no 404.html) */
export const NOT_FOUND_PAGE =
  '\n<!doctype html>\n<html lang="en">\n<head>\n  <title>Not Found</title>\n</head>\n<body>\n  <h1>Not Found</h1><p>The requested resource was not found on this server.</p>\n</body>\n</html>\n';
/** Django `server_error` (DEBUG off, no 500.html) */
export const SERVER_ERROR_PAGE =
  '\n<!doctype html>\n<html lang="en">\n<head>\n  <title>Server Error (500)</title>\n</head>\n<body>\n  <h1>Server Error (500)</h1><p></p>\n</body>\n</html>\n';

export const htmlNotFound = (): Reply => new Reply(404, NOT_FOUND_PAGE, 'html');
export const htmlServerError = (): Reply => new Reply(500, SERVER_ERROR_PAGE, 'html');
/** Ninja answers `HttpResponseNotAllowed`: plain text, `Allow` header */
export const methodNotAllowed = (methods: string[]): Reply =>
  new Reply(405, 'Method not allowed', 'html', { Allow: [...methods].sort().join(', ') });

/** `_resource_from_path` in `config/urls.py` */
export function resourceFromPath(path: string): string {
  if (path.includes('/comments/')) return 'comment';
  if (path.includes('/profiles/')) return 'profile';
  if (path.includes('/articles/')) return 'article';
  return 'resource';
}

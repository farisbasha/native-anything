import { HttpErrorResponse, type HttpInterceptorFn, HttpParams } from '@angular/common/http';
import { inject } from '@angular/core';
import { catchError, throwError } from 'rxjs';
import { AppConstants } from '../constants';
import { JwtService } from './jwt.service';

/**
 * `authInterceptor` of the original (config/auth.interceptor.js): the token header on every call to the API, and a 401 clears
 * the token and reloads the page.
 */
export const authInterceptor: HttpInterceptorFn = (req, next) => {
  const jwt = inject(JwtService);
  const token = jwt.get();
  const out = req.url.indexOf(AppConstants.api) === 0 && token ? req.clone({ setHeaders: { Authorization: `Token ${token}` } }) : req;
  return next(out).pipe(
    catchError((err: unknown) => {
      if (err instanceof HttpErrorResponse && err.status === 401) {
        jwt.destroy();
        window.location.reload();
      }
      return throwError(() => err);
    }),
  );
};

/**
 * `$http({ params })` serialises the keys in sorted order and leaves out null and undefined ($httpParamSerializer);
 * HttpParams keeps the order they were added in.
 */
export function sortedParams(filters: Record<string, unknown> | null | undefined): HttpParams {
  let p = new HttpParams();
  for (const k of Object.keys(filters ?? {}).sort()) {
    const v = filters?.[k];
    if (v !== null && v !== undefined) p = p.append(k, String(v));
  }
  return p;
}

/** The `err.data.errors` of a rejected `$http` call. */
export const errorsOf = (err: unknown) => (err instanceof HttpErrorResponse ? err.error?.errors : undefined);

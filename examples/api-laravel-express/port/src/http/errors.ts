import type { Errors } from '../validation.js';

/** Throwable HTTP outcomes. Laravel: abort(), AuthenticationException, AuthorizationException, ModelNotFound. */
export class HttpError extends Error {
  constructor(
    public status: number,
    message = '',
    public headers: Record<string, string> = {},
  ) {
    super(message);
  }
}

export class ValidationError extends Error {
  constructor(public errors: Errors) {
    super('The given data was invalid.');
  }
}

/** Laravel: ModelNotFoundException rendered by app/Exceptions/Handler.php. */
export const notFound = () => new HttpError(404, 'Resource not found.');
export const unauthenticated = () => new HttpError(401, 'Unauthenticated.');
export const forbidden = () => new HttpError(403, 'This action is unauthorized.');

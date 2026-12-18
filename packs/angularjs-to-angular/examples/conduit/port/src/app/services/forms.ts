import { marked } from 'marked';

// The e-mail check of AngularJS 1.5's `input[type=email]` (EMAIL_REGEXP, angular.js 1.5.11 line 23212).
const EMAIL =
  /^(?=.{1,254}$)(?=.{1,64}@)[-!#$%&'*+/0-9=?A-Z^_`a-z{|}~]+(\.[-!#$%&'*+/0-9=?A-Z^_`a-z{|}~]+)*@[A-Za-z0-9]([A-Za-z0-9-]{0,61}[A-Za-z0-9])?(\.[A-Za-z0-9]([A-Za-z0-9-]{0,61}[A-Za-z0-9])?)*$/;

/**
 * What `ng-model` writes into the model for what was typed. `ngModel` writes the raw text; AngularJS trims text, e-mail and
 * textareas (`ng-trim`), keeps a password as typed, and writes `undefined` for an e-mail that fails its check.
 */
export function ngModelValue(type: 'text' | 'email' | 'password', raw: string): string | undefined {
  if (type === 'password') return raw;
  const v = raw.trim();
  if (type === 'email' && v !== '' && !EMAIL.test(v)) return undefined;
  return v;
}

/**
 * `ng-model` creates the object on the first keystroke: a form nobody typed in sends `{ user: undefined }`, and only the
 * fields typed in are keys. `model` is that object, or undefined before the first keystroke.
 */
export function setModel<T extends Record<string, unknown>>(model: T | undefined, key: string, value: unknown): T {
  return { ...(model ?? ({} as T)), [key]: value };
}

/**
 * `marked(body, { sanitize: true })` of marked 0.3: raw HTML in the markdown is shown as text. The result is bound with
 * `[innerHTML]`, so Angular's own sanitizer runs on it as well (`$sce.trustAsHtml` skipped AngularJS's).
 */
export function markdown(src: string): string {
  const escape = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  return marked.parse(src, {
    async: false,
    renderer: Object.assign(new marked.Renderer(), { html: ({ text }: { text: string }) => escape(text) }),
  }) as string;
}

import DOMPurify from 'dompurify';
import { marked } from 'marked';

/** `{{ d | date:'longDate' }}` in the en-US locale of AngularJS: "November 1, 2020" (components.11). */
export const longDate = (iso: string) =>
  new Date(iso).toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' });

/** `{{ d | date:'yyyy' }}` */
export const year = (d: Date) => String(d.getFullYear());

// The e-mail check of AngularJS 1.5's `input[type=email]` (EMAIL_REGEXP in angular.js).
const EMAIL =
  /^(?=.{1,254}$)(?=.{1,64}@)[-!#$%&'*+/0-9=?A-Z^_`a-z{|}~]+(\.[-!#$%&'*+/0-9=?A-Z^_`a-z{|}~]+)*@[A-Za-z0-9]([A-Za-z0-9-]{0,61}[A-Za-z0-9])?(\.[A-Za-z0-9]([A-Za-z0-9-]{0,61}[A-Za-z0-9])?)*$/;

/**
 * The value `ng-model` writes for what was typed (forms.01): text and e-mail are trimmed (`ng-trim`), a password is not, and an
 * e-mail that fails the check is written as `undefined`, so it is missing from the request.
 */
export function modelValue(type: 'text' | 'email' | 'password', raw: string): string | undefined {
  if (type === 'password') return raw;
  const v = raw.trim();
  if (type === 'email' && v !== '' && !EMAIL.test(v)) return undefined;
  return v;
}

/** `marked(body, { sanitize: true })` of marked 0.3: raw HTML in the markdown is shown as text, links are kept safe. */
export function markdown(src: string): string {
  const escape = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  const html = marked.parse(src, {
    async: false,
    renderer: Object.assign(new marked.Renderer(), {
      html: ({ text }: { text: string }) => escape(text),
    }),
  }) as string;
  return DOMPurify.sanitize(html);
}

import { domainToASCII } from 'node:url';

/**
 * pydantic `validate_email` (email-validator 2.1.1, check_deliverability=False) for the addresses this API sees.
 * Returns the normalised address (domain lower-cased) or null. Not ported: quoted local parts, domain literals.
 */
const ATEXT = "a-zA-Z0-9!#$%&'*+/=?^_`{|}~-";
const ATEXT_INTL = `${ATEXT}\\u00a0-\\ud7ff\\ue000-\\uffff\\u{10000}-\\u{10ffff}`;
const DOT_ATOM = new RegExp(`^[${ATEXT_INTL}]+(?:\\.[${ATEXT_INTL}]+)*$`, 'u');
const LABEL = /^[a-zA-Z0-9](?:[a-zA-Z0-9-]*[a-zA-Z0-9])?$/;
const SPECIAL_USE = ['arpa', 'invalid', 'local', 'localhost', 'onion', 'test'];
const PRETTY = /^([\p{L}\p{N}_ ]*?) *<(.*)> *$/su;
// Python str.strip()
const STRIP = /^[\s\x1c-\x1f\x85]+|[\s\x1c-\x1f\x85]+$/gu;

export function validEmail(value: string): string | null {
  if ([...value].length > 2048) return null;
  const m = PRETTY.exec(value);
  const email = (m ? (m[2] as string) : value).replace(STRIP, '');
  const at = email.lastIndexOf('@');
  if (at < 0) return null;
  const local = email.slice(0, at).normalize('NFC');
  let domain = email.slice(at + 1);
  if (local === '' || Buffer.byteLength(local) > 64 || !DOT_ATOM.test(local)) return null;
  // a control character or space inside the local part is rejected by the character class above
  if (domain === '' || domain.endsWith('.')) return null;
  if (/[^\x00-\x7f]/.test(domain)) {
    domain = domainToASCII(domain.normalize('NFC'));
    if (domain === '') return null;
  }
  domain = domain.toLowerCase();
  if (domain.length > 253 || !domain.includes('.')) return null;
  const labels = domain.split('.');
  if (!labels.every((l) => l.length >= 1 && l.length <= 63 && LABEL.test(l))) return null;
  if (/^[0-9]+$/.test(labels[labels.length - 1] as string)) return null;
  if (SPECIAL_USE.some((d) => domain === d || domain.endsWith(`.${d}`))) return null;
  return `${local}@${domain}`;
}

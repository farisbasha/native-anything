import { randomBytes } from 'node:crypto';

/** django.utils.text.slugify(value): NFKD to ASCII, drop what is not a word character, space or hyphen, then collapse. */
export function slugify(value: string): string {
  return value
    .normalize('NFKD')
    .replace(/[^\x00-\x7f]/g, '')
    .replace(/[^\w\s-]/g, '')
    .trim()
    .toLowerCase()
    .replace(/[-\s]+/g, '-')
    .replace(/^[-_]+|[-_]+$/g, '');
}

/** `uuid.uuid4().hex[:8]` */
export const suffix = (): string => randomBytes(4).toString('hex');

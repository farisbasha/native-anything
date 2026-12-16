const color = process.stdout.isTTY && !process.env.NO_COLOR;
const wrap = (code: string) => (s: string) => (color ? `\x1b[${code}m${s}\x1b[0m` : s);

export const c = {
  red: wrap('31'),
  green: wrap('32'),
  yellow: wrap('33'),
  cyan: wrap('36'),
  dim: wrap('2'),
  bold: wrap('1'),
};

let quiet = false;
export const setQuiet = (q: boolean) => {
  quiet = q;
};

export function info(msg: string): void {
  if (!quiet) console.error(msg);
}

export function step(msg: string): void {
  if (!quiet) console.error(c.dim(`· ${msg}`));
}

export function warn(msg: string): void {
  console.error(c.yellow(`! ${msg}`));
}

/** Debug-level note on stderr, shown only with `RWA_DEBUG=1`. */
export function debug(msg: string): void {
  if (process.env.RWA_DEBUG === '1') console.error(c.dim(`debug: ${msg}`));
}

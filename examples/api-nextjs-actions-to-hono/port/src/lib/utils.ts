// Copied from vas3k/TaxHacker at 97f8a59af4361b8e772752204617098e17f299e2 (MIT, see ../LICENSE-original and NOTICE.md).
// Changes: only the helpers the port needs (the original file also holds UI helpers: cn, formatCurrency, ...).
import slugify from "slugify"
import { violet, tomato, red, crimson, pink, plum, purple, indigo, blue, sky, cyan, teal, mint, grass, lime, yellow, amber, orange, brown } from "@radix-ui/colors"

export function codeFromName(name: string, maxLength: number = 16) {
  const code = slugify(name, {
    replacement: "_",
    lower: true,
    strict: true,
    trim: true,
  })
  return code.slice(0, maxLength)
}

export function randomHexColor() {
  const palette = [
    violet.violet9,
    indigo.indigo9,
    blue.blue9,
    cyan.cyan9,
    teal.teal9,
    grass.grass9,
    lime.lime9,
    yellow.yellow9,
    amber.amber9,
    orange.orange9,
    red.red9,
    crimson.crimson9,
    pink.pink9,
    purple.purple9,
    plum.plum9,
    mint.mint9,
    brown.brown9,
    sky.sky9,
    tomato.tomato9,
  ]
  return palette[Math.floor(Math.random() * palette.length)]
}

export function encodeFilename(filename: string): string {
  const encoded = encodeURIComponent(filename)
  return `UTF-8''${encoded}`
}

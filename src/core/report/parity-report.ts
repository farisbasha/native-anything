import type { RwaConfig } from '../config.js';
import { PARITY_REPORT_SCHEMA_ID } from '../schema/validate.js';
import { TEXT_BOX_REASON, TEXT_BOX_RULE } from '../waivers/builtin.js';

/** The legacy `board.json` written by `rwa report` (what the Streakly example committed). */
export interface BoardJson {
  title: string;
  thresholds: Record<string, number>;
  /** The config's flat surface colours, or 'auto' when the config names none (detected per screen). */
  flats: string[] | 'auto';
  generated: string;
  screens: {
    screen: string;
    route: string;
    status: string;
    iterations: number;
    firstInk?: number;
    ink: number;
    content?: number;
    raw?: number;
    largestClusterPx?: number;
    frames: Record<string, number> | null;
    referenceDay?: string;
    at?: string;
    note?: string;
  }[];
}

export interface ConvertOptions {
  toolVersion: string;
  config?: Pick<RwaConfig, 'device' | 'appearance' | 'screens'> & {
    textBoxRule?: boolean;
    platform?: RwaConfig['platform'];
  };
  environment?: Record<string, string>;
  direction?: { from: string; to: string };
  /** `noiseFloor` block of a measured floor (see noiseFloorForReport); default: not measured. */
  noiseFloor?: Record<string, unknown>;
}

const TEXT_BOX_WAIVER = 'text-box-rule';

/**
 * Adapter: board.json (pre-schema) to proof report v0. It cannot invent what the board never
 * recorded, so the noise floor is reported as not measured and waivers are only those the
 * comparator itself applies (the text-box rule) plus per-screen masks when a config is given.
 */
export function boardToParityReport(board: BoardJson, o: ConvertOptions): Record<string, unknown> {
  const android = o.config?.platform === 'android';
  const counts = { pass: 0, candidate: 0, close: 0, fail: 0 } as Record<string, number>;
  // The text-box rule is listed only when the run applied it (a config with `textBoxRule: false` turns it off).
  const textBoxRule = o.config?.textBoxRule !== false;
  const waivers: { id: string; scope: string; rule: string; reason: string }[] = textBoxRule
    ? [{ id: TEXT_BOX_WAIVER, scope: 'all', rule: TEXT_BOX_RULE, reason: TEXT_BOX_REASON }]
    : [];
  const results = board.screens.map((s) => {
    counts[s.status] = (counts[s.status] ?? 0) + 1;
    const applied: string[] = [];
    if (textBoxRule && (s.frames?.textBox ?? 0) > 0) applied.push(TEXT_BOX_WAIVER);
    const cfgScreen = o.config?.screens.find((x) => x.name === s.screen);
    if (cfgScreen?.masks?.length) {
      const id = `mask-${s.screen}`;
      waivers.push({
        id,
        scope: s.screen,
        rule: `ignore ${cfgScreen.masks.length} region(s), in ${android ? 'dp' : 'pt'}: ${JSON.stringify(cfgScreen.masks)}`,
        reason: 'Content that differs by nature (for example a clock).',
      });
      applied.push(id);
    }
    return {
      id: s.screen,
      status: s.status,
      iterations: s.iterations,
      metrics: {
        inkMatch: s.ink,
        ...(s.firstInk !== undefined ? { firstInkMatch: s.firstInk } : {}),
        ...(s.content !== undefined ? { contentMatch: s.content } : {}),
        ...(s.raw !== undefined ? { rawMatch: s.raw } : {}),
        ...(s.largestClusterPx !== undefined ? { largestClusterPx: s.largestClusterPx } : {}),
        frames: s.frames,
      },
      ...(applied.length ? { waivers: applied } : {}),
      ...(s.at ? { at: s.at } : {}),
    };
  });
  const total = results.length;
  return {
    schema: PARITY_REPORT_SCHEMA_ID,
    generated: board.generated,
    tool: { name: 'rewrite-anything', version: o.toolVersion },
    title: board.title,
    mode: 'app',
    ...(o.direction
      ? { direction: { from: { framework: o.direction.from }, to: { framework: o.direction.to } } }
      : {}),
    boundary: {
      unit: 'screen, first viewport, still frame',
      covers: [
        `Pixel "ink" match: pixels that are not a flat surface colour, status bar and ${android ? 'navigation bar' : 'home indicator'} masked`,
        'Solid diff clusters (missing or moved elements)',
        'Labelled element frames (x, y, height) from the accessibility tree',
      ],
      excludes: [
        'Anything below the first viewport (scrolling content)',
        'Dark mode, Dynamic Type, RTL, other locales and other device sizes',
        'Animations, gestures and any behaviour (still frames only)',
        'Network, storage and side effects',
      ],
    },
    corpus: {
      kind: 'routes',
      count: total,
      items: board.screens.map((s) => ({
        id: s.screen,
        locator: s.route,
        ...(s.note ? { note: s.note } : {}),
      })),
    },
    noiseFloor: o.noiseFloor ?? {
      status: 'not-measured',
      note: 'The original was not captured repeatedly to measure its own run-to-run difference (run `rwa prove --noise-floor`).',
    },
    comparator: {
      id: 'replica',
      description: `Pixel ink match + solid diff clusters + element frames; the script decides PASS, no model is involved.${
        Array.isArray(board.flats)
          ? ''
          : ' Flat surfaces were detected per screen (no flat colours in the config).'
      }`,
      thresholds: board.thresholds,
      // the schema lists colours; "auto" (no colours configured) is an empty list, and the description says so
      flats: Array.isArray(board.flats) ? board.flats : [],
    },
    results,
    summary: {
      total,
      pass: counts.pass,
      candidate: counts.candidate,
      close: counts.close,
      fail: counts.fail,
      verdict: total > 0 && counts.pass === total ? 'pass' : 'fail',
    },
    waivers,
    environment: {
      ...(o.config ? { device: o.config.device, appearance: o.config.appearance } : {}),
      tools: o.environment ?? {},
    },
  };
}

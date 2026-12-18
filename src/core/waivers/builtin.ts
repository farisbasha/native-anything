/**
 * Allowances the judge itself makes, in code, whether or not a config asks for them. Each one is
 * named, justified and states what it can hide, so a reader of a proof report can audit them.
 * `rwa waivers audit` lists them next to the project's own waivers.
 */
export interface BuiltinWaiver {
  id: string;
  kind: 'rule' | 'tolerance' | 'mask' | 'exclusion';
  scope: string;
  rule: string;
  justification: string;
  /** What this allowance can hide: the honest cost. */
  risk: string;
}

/** Shared with the proof report adapter, so the report and the audit say the same thing. */
export const TEXT_BOX_RULE =
  'An element passes when its origin (or centre or trailing edge) and height match.';
export const TEXT_BOX_REASON =
  'React Native reports a stretched text box, SwiftUI, Compose and Flutter the glyph box, so widths differ by design; counted separately as textBox. Off (`textBoxRule: false`) when both sides are React Native.';

export const BUILTIN_WAIVERS: BuiltinWaiver[] = [
  {
    id: 'text-box-rule',
    kind: 'rule',
    scope: 'all labelled elements',
    rule: TEXT_BOX_RULE,
    justification: TEXT_BOX_REASON,
    risk: 'A card or field that is narrower than the original but starts at the same place and has the same height passes the frame check (selftest: narrower-4pt). Pixels must catch it.',
  },
  {
    id: 'flat-colour-exclusion',
    kind: 'exclusion',
    scope: 'ink score, all screens',
    rule: 'Pixels that are a declared flat surface colour in both captures are left out of the ink score.',
    justification:
      'A white page inflates a raw match (a naive first port already scores 99.3 % raw), so the ink score only counts pixels that carry content.',
    risk: 'A surface in the wrong colour does not lower the ink score; the separate flat-surface check (surfaceClusterPx) covers differences above the flat tolerance.',
  },
  {
    id: 'flat-tolerance',
    kind: 'tolerance',
    scope: 'flat-surface check',
    rule: 'A flat colour may differ by up to 6 levels per channel before it counts as a different colour.',
    justification:
      'Differences of a few levels are invisible and come from colour management, not from the port.',
    risk: 'A background 5 levels darker passes (selftest: surface-colour-subtle).',
  },
  {
    id: 'pixelmatch-threshold',
    kind: 'tolerance',
    scope: 'pixel diff',
    rule: 'pixelmatch threshold 0.1 (perceptual colour distance): smaller colour differences are not counted.',
    justification: 'Standard setting for visual diffs; anti-aliasing noise sits below it.',
    risk: 'Subtle colour shifts (about 14 levels on one channel of text) pass (selftest: text-colour-subtle), and a port whose pixels sit just under the threshold is fragile to +-2 level noise (selftest: benign-dither).',
  },
  {
    id: 'antialiasing-excluded',
    kind: 'exclusion',
    scope: 'pixel diff',
    rule: 'pixelmatch does not count pixels it classifies as anti-aliasing.',
    justification: 'Sub-pixel glyph rendering differs between engines without any visible difference.',
    risk: 'Very thin features (1 px borders) can be classified as anti-aliasing and ignored (selftest: border-removed).',
  },
  {
    id: 'solid-diff-erosion',
    kind: 'rule',
    scope: 'diff clusters',
    rule: 'Diff clusters are built only from counted pixels whose whole 3x3 neighbourhood is counted: 1-2 px slivers do not count.',
    justification:
      'A sub-point shift of an edge leaves a sliver; a missing or moved element leaves a solid blob.',
    risk: 'A defect confined to thin strokes (heavier font weight, a rounded corner) produces no cluster and is only visible through the ink score (selftest: font-weight-bold, corner-radius-plus-8pt).',
  },
  {
    id: 'system-chrome-mask',
    kind: 'mask',
    scope: 'all screens',
    rule: 'The status bar (statusBarPt, default 62 pt) and home indicator (homeIndicatorPt, default 34 pt) are masked from the pixel diff and the frame check.',
    justification: 'iOS draws them (clock, battery, indicator), not the app.',
    risk: 'Nothing the app draws inside those bands is compared.',
  },
  {
    id: 'system-labels',
    kind: 'exclusion',
    scope: 'frame check',
    rule: 'Scroll-bar elements and "NN%" elements are ignored.',
    justification: 'They are system overlays that appear at random during capture.',
    risk: 'A real label that is exactly "NN%" would be ignored.',
  },
  {
    id: 'extra-native-elements',
    kind: 'rule',
    scope: 'frame check',
    rule: 'Labelled elements that exist only in the native tree are listed but never fail a screen.',
    justification:
      'A SwiftUI tree legitimately has more nodes than the React Native tree (Streakly Settings: 20 native vs 14 original).',
    risk: 'A stray or duplicated element passes the frame check unless it also changes pixels (selftest: stray-element).',
  },
  {
    id: 'first-viewport-only',
    kind: 'rule',
    scope: 'all screens',
    rule: 'Only the first viewport of each screen is captured and compared.',
    justification: 'Scrolling capture is not implemented yet.',
    risk: 'Everything below the fold is unverified.',
  },
];

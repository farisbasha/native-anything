/** One entry of a project's waiver ledger (config key `waivers`). */
export interface WaiverEntry {
  /**
   * `flats`, `mask:<screen>`, `ignore-labels:<screen>`, `threshold:<name>` for what the config declares,
   * or any id for an offset or other deliberate deviation.
   */
  id: string;
  kind: 'flats' | 'mask' | 'ignore-labels' | 'threshold' | 'offset' | 'other';
  /** Where it applies: `all`, a screen name or a short description. */
  scope: string;
  /** What exactly is waived or offset, with the values. */
  what: string;
  /** Why this is acceptable. Must say something: placeholders fail the audit. */
  justification: string;
  /** What it could hide. */
  risk?: string;
  /** Offsets: where in the port the offset lives. The audit checks the pattern is still there. */
  source?: { file: string; pattern: string };
  /** Numbers from recorded runs (`<screen>/<nnnn>`) that show the waiver was needed; the audit re-reads them. */
  evidence?: { run: string; status?: string; inkMatch?: number; largestClusterPx?: number }[];
}

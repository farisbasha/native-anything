import { sleep } from '../../../core/util/exec.js';
import type { LifecycleEnv } from '../replay/lifecycle.js';
import type { RunHooks } from '../replay/run.js';
import type { ApiConfig, SinkEvent } from '../types.js';
import { SINK_TYPES, type Sink } from './registry.js';

/** Every configured sink plus the run hooks that attribute captured events to the request that caused them. */
export class SinkHub {
  private sinks: Sink[] = [];
  private host = '127.0.0.1';
  constructor(private cfg: ApiConfig) {}

  async start(): Promise<void> {
    if (!this.cfg.sinks) return;
    this.host = this.cfg.sinks.smtp?.host ?? this.host;
    this.sinks = SINK_TYPES.list().flatMap((t) => t.create(this.cfg));
    const started: Sink[] = [];
    try {
      for (const s of this.sinks) {
        await s.start(this.host);
        started.push(s);
      }
    } catch (e) {
      await Promise.all(started.map((s) => s.stop()));
      this.sinks = [];
      throw e;
    }
  }

  async stop(): Promise<void> {
    await Promise.all(this.sinks.map((s) => s.stop()));
  }

  /** Addresses for the application under test (passed as RWA_SMTP_HOST/PORT, RWA_HTTP_SINK_URL, ... to reset/start). */
  env(): LifecycleEnv {
    const vars: Record<string, string> = {};
    for (const s of this.sinks) Object.assign(vars, s.env());
    return {
      smtpHost: vars.RWA_SMTP_HOST,
      smtpPort: vars.RWA_SMTP_PORT ? Number(vars.RWA_SMTP_PORT) : undefined,
      httpSinkUrl: vars.RWA_HTTP_SINK_URL,
      vars,
    };
  }

  /** Returns and forgets everything captured since the last call. */
  async drain(): Promise<SinkEvent[]> {
    return (await Promise.all(this.sinks.map((s) => s.drain()))).flat();
  }

  hooks(): Pick<RunHooks, 'afterReset' | 'beforeStep' | 'afterStep'> {
    return {
      afterReset: async () => {
        // effects of role setup and other preparation belong to no request
        await this.drain();
      },
      beforeStep: async () => {
        // effects of extra requests sent before a step (access matrix) belong to no step
        const settle = this.cfg.sinks?.settleMs ?? 0;
        if (settle) await sleep(settle);
        await this.drain();
      },
      afterStep: async (_ctx, ex) => {
        const settle = this.cfg.sinks?.settleMs ?? 0;
        if (settle) await sleep(settle);
        const e = await this.drain();
        if (e.length) ex.effects = e;
      },
    };
  }
}

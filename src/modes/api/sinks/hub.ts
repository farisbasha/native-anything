import { sleep } from '../../../core/util/exec.js';
import type { LifecycleEnv } from '../replay/lifecycle.js';
import type { RunHooks } from '../replay/run.js';
import type { ApiConfig, SinkEvent } from '../types.js';
import { HttpSink } from './http.js';
import { SmtpSink } from './smtp.js';

/** Both sinks plus the run hooks that attribute captured events to the request that caused them. */
export class SinkHub {
  private smtp?: SmtpSink;
  private web?: HttpSink;
  private host = '127.0.0.1';
  constructor(private cfg: ApiConfig) {}

  async start(): Promise<void> {
    const s = this.cfg.sinks;
    if (!s) return;
    if (s.smtp) {
      this.host = s.smtp.host ?? this.host;
      this.smtp = new SmtpSink();
      await this.smtp.start(this.host, s.smtp.port ?? 0);
    }
    if (s.http) {
      this.web = new HttpSink();
      await this.web.start(s.http.host ?? this.host, s.http.port ?? 0);
    }
  }

  async stop(): Promise<void> {
    await Promise.all([this.smtp?.stop(), this.web?.stop()]);
  }

  /** Addresses for the application under test (passed as RWA_SMTP_HOST/PORT, RWA_HTTP_SINK_URL to reset/start). */
  env(): LifecycleEnv {
    return {
      smtpHost: this.smtp ? this.host : undefined,
      smtpPort: this.smtp?.port,
      httpSinkUrl: this.web
        ? `http://${this.cfg.sinks?.http?.host ?? this.host}:${this.web.port}`
        : undefined,
    };
  }

  /** Returns and forgets everything captured since the last call. */
  drain(): SinkEvent[] {
    const out = [...(this.smtp?.events ?? []), ...(this.web?.events ?? [])];
    if (this.smtp) this.smtp.events = [];
    if (this.web) this.web.events = [];
    return out;
  }

  hooks(): Pick<RunHooks, 'afterReset' | 'beforeStep' | 'afterStep'> {
    return {
      afterReset: async () => {
        // effects of role setup and other preparation belong to no request
        this.drain();
      },
      beforeStep: async () => {
        // effects of extra requests sent before a step (access matrix) belong to no step
        const settle = this.cfg.sinks?.settleMs ?? 0;
        if (settle) await sleep(settle);
        this.drain();
      },
      afterStep: async (_ctx, ex) => {
        const settle = this.cfg.sinks?.settleMs ?? 0;
        if (settle) await sleep(settle);
        const e = this.drain();
        if (e.length) ex.effects = e;
      },
    };
  }
}

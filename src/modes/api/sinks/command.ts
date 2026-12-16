import { VERSION } from '../../../cli-help.js';
import { AdapterError, AdapterSession } from '../../../core/adapters/command.js';
import { validateDef } from '../../../core/adapters/schema.js';
import type { ApiConfig, CommandSpec, SinkEvent } from '../types.js';
import type { Sink } from './registry.js';

type Spec = { id: string; host?: string } & CommandSpec;

/** A sink written in any language: started once per run, drained after every request (command-adapter protocol). */
export class CommandSink implements Sink {
  label: string;
  private session?: AdapterSession;
  private vars: Record<string, string> = {};

  constructor(
    private spec: Spec,
    private cfg: ApiConfig,
  ) {
    this.label = spec.id;
  }

  private wrap<T>(f: () => Promise<T>): Promise<T> {
    return f().catch((e) => {
      if (e instanceof AdapterError)
        throw new Error(`sink "${this.spec.id}" (\`${this.spec.command}\`): ${e.message}`);
      throw e;
    });
  }

  start(host: string): Promise<void> {
    return this.wrap(async () => {
      this.session = await AdapterSession.open({
        command: this.spec.command,
        kind: 'sink',
        cwd: this.cfg.root,
        timeoutMs: this.spec.timeoutMs,
        clientVersion: VERSION,
      });
      const r = await this.session.call('start', {
        host: this.spec.host ?? host,
        options: this.spec.options ?? {},
      });
      const errs = validateDef(r, 'SinkStartResult');
      if (errs.length) throw new Error(`invalid start result: ${errs[0]}`);
      const env = (r as { env: Record<string, string> }).env;
      for (const k of Object.keys(env))
        if (!k.startsWith('RWA_')) throw new Error(`start result env name "${k}" must start with RWA_`);
      this.vars = env;
    });
  }

  async stop(): Promise<void> {
    const s = this.session;
    this.session = undefined;
    if (!s) return;
    try {
      await s.call('stop', {}, 5_000);
    } catch {
      /* stopping must never hide the run's own result */
    }
    await s.close();
  }

  env(): Record<string, string> {
    return this.vars;
  }

  drain(): Promise<SinkEvent[]> {
    return this.wrap(async () => {
      if (!this.session) return [];
      const r = await this.session.call('drain');
      const errs = validateDef(r, 'SinkDrainResult');
      if (errs.length) throw new Error(`invalid drain result: ${errs[0]}`);
      return (r as { events: SinkEvent[] }).events;
    });
  }
}

import type { SinkEvent } from '../types.js';
import type { Sink, SinkType } from './registry.js';

/**
 * {{title}} sink. TODO(adapter): what side effect it catches. Guide: docs/contributing/adapters.md
 * Register it with one line in `sinks/registry.ts`:   SINK_TYPES.register({{camel}}SinkType);
 * Settings come from `sinks.{{id}}` in the API config. It must bind loopback only unless the config says otherwise.
 */
class {{pascal}}Sink implements Sink {
  label = '{{id}}';
  private events: SinkEvent[] = [];

  async start(_host: string): Promise<void> {
    // TODO(adapter): start listening / watching
  }

  async stop(): Promise<void> {
    // TODO(adapter): release everything
  }

  env(): Record<string, string> {
    return {}; // TODO(adapter): e.g. RWA_{{upper}}_URL
  }

  drain(): SinkEvent[] {
    return this.events.splice(0);
  }
}

export const {{camel}}SinkType: SinkType = {
  id: '{{id}}',
  describe: 'TODO(adapter): one line',
  create: (cfg) => (cfg.sinks?.extra?.['{{id}}'] ? [new {{pascal}}Sink()] : []),
};

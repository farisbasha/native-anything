import { Registry } from '../../../core/registry.js';
import type { ApiConfig, SinkEvent } from '../types.js';
import { CommandSink } from './command.js';
import { HttpSink } from './http.js';
import { SmtpSink } from './smtp.js';

/** One running sink: catches the side effects of the application under test and hands them over per request. */
export interface Sink {
  /** Shown in messages. */
  label: string;
  start(host: string): Promise<void>;
  stop(): Promise<void>;
  /** Environment variables for the application's start/reset commands (where to send emails, webhooks, ...). */
  env(): Record<string, string>;
  /** Returns and forgets everything captured since the last call. */
  drain(): SinkEvent[] | Promise<SinkEvent[]>;
}

/**
 * A sink type: how to build the sinks the config asks for. To add one that lives in this repository, add one
 * `SINK_TYPES.register({...})` call below (`rwa new sink <id>` scaffolds the file); a type reads its settings from
 * `sinks.<id>` in the config. Sinks in any other language use `sinks.commands` (command-adapter protocol).
 */
export interface SinkType {
  id: string;
  describe: string;
  /** The sinks this type contributes for this config (none when it is not configured). */
  create(cfg: ApiConfig): Sink[];
}

export const SINK_TYPES = new Registry<SinkType>('sink');

SINK_TYPES.register({
  id: 'smtp',
  describe: 'a tiny SMTP server that records every email (RWA_SMTP_HOST, RWA_SMTP_PORT)',
  create(cfg) {
    const s = cfg.sinks?.smtp;
    if (!s) return [];
    const sink = new SmtpSink();
    let bound = '127.0.0.1';
    return [
      {
        label: 'smtp',
        start: async (host) => {
          bound = s.host ?? host;
          await sink.start(bound, s.port ?? 0);
        },
        stop: () => sink.stop(),
        env: () => ({ RWA_SMTP_HOST: bound, RWA_SMTP_PORT: String(sink.port) }),
        drain: () => sink.events.splice(0),
      },
    ];
  },
});

SINK_TYPES.register({
  id: 'http',
  describe: 'a local HTTP server that records webhooks and outbound calls (RWA_HTTP_SINK_URL)',
  create(cfg) {
    const s = cfg.sinks?.http;
    if (!s) return [];
    const sink = new HttpSink();
    let bound = '127.0.0.1';
    return [
      {
        label: 'http',
        start: async (host) => {
          bound = s.host ?? host;
          await sink.start(bound, s.port ?? 0);
        },
        stop: () => sink.stop(),
        env: () => ({ RWA_HTTP_SINK_URL: `http://${bound}:${sink.port}` }),
        drain: () => sink.events.splice(0),
      },
    ];
  },
});

SINK_TYPES.register({
  id: 'command',
  describe: 'sinks written in any language, run as commands (command-adapter protocol, `sinks.commands`)',
  create: (cfg) => (cfg.sinks?.commands ?? []).map((c) => new CommandSink(c, cfg)),
});

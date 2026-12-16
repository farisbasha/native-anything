import readline from 'node:readline';

// A small MCP server core: JSON-RPC 2.0 over newline-delimited messages (the stdio transport).
// Zero dependencies. Supports initialize, ping, tools, resources, progress notifications and cancellation.

export type Json = null | boolean | number | string | Json[] | { [k: string]: Json };
export type Msg = {
  jsonrpc: '2.0';
  id?: number | string;
  method?: string;
  params?: any;
  result?: any;
  error?: any;
};

export interface Transport {
  send(msg: Msg): void;
  onMessage(cb: (msg: Msg) => void): void;
  onClose(cb: () => void): void;
  close(): void;
}

/** Newline-delimited JSON on stdin/stdout. Nothing else may write to stdout while the server runs. */
export function stdioTransport(
  input: NodeJS.ReadableStream = process.stdin,
  output: NodeJS.WritableStream = process.stdout,
): Transport {
  const rl = readline.createInterface({ input });
  return {
    send: (m) => {
      output.write(`${JSON.stringify(m)}\n`);
    },
    onMessage: (cb) => {
      rl.on('line', (line) => {
        if (!line.trim()) return;
        try {
          cb(JSON.parse(line) as Msg);
        } catch {
          output.write(
            `${JSON.stringify({ jsonrpc: '2.0', id: null, error: { code: -32700, message: 'Parse error' } })}\n`,
          );
        }
      });
    },
    onClose: (cb) => {
      rl.on('close', cb);
    },
    close: () => rl.close(),
  };
}

/** Two connected in-memory transports, for tests. */
export function memoryPair(): { client: Transport; server: Transport } {
  const mk = () => {
    let handler: (m: Msg) => void = () => {};
    let closer: () => void = () => {};
    return {
      set: (h: (m: Msg) => void) => (handler = h),
      fire: (m: Msg) => queueMicrotask(() => handler(m)),
      setClose: (c: () => void) => (closer = c),
      close: () => closer(),
    };
  };
  const a = mk();
  const b = mk();
  const client: Transport = {
    send: (m) => b.fire(m),
    onMessage: a.set,
    onClose: a.setClose,
    close: () => {
      a.close();
      b.close();
    },
  };
  const server: Transport = {
    send: (m) => a.fire(m),
    onMessage: b.set,
    onClose: b.setClose,
    close: () => {
      a.close();
      b.close();
    },
  };
  return { client, server };
}

/** Tool names used before 0.3.0-alpha.3; still callable, never listed. */
const LEGACY_TOOL_NAMES: Record<string, string> = { parity_app: 'prove_app', parity_api: 'prove_api' };

export const SUPPORTED_PROTOCOLS = ['2025-11-25', '2025-06-18', '2025-03-26', '2024-11-05'];

export interface ToolContext {
  signal: AbortSignal;
  /** Sends notifications/progress when the client asked for it (progressToken); otherwise a no-op. */
  progress(progress: number, total?: number, message?: string): void;
}

export interface ToolResult {
  content: { type: 'text'; text: string }[];
  structuredContent?: Record<string, unknown>;
  isError?: boolean;
}

export interface ToolDef {
  name: string;
  title: string;
  description: string;
  inputSchema: {
    type: 'object';
    properties: Record<string, any>;
    required?: string[];
    additionalProperties?: boolean;
  };
  annotations?: {
    readOnlyHint?: boolean;
    destructiveHint?: boolean;
    idempotentHint?: boolean;
    openWorldHint?: boolean;
  };
  handler(args: Record<string, any>, ctx: ToolContext): Promise<ToolResult>;
}

export interface ResourceDef {
  uri: string;
  name: string;
  description: string;
  mimeType: string;
  read(): Promise<string> | string;
}

/** A family of resources addressed by an RFC 6570 level-1 template, e.g. `rwa://rules/{id}`. */
export interface ResourceTemplateDef {
  uriTemplate: string;
  name: string;
  description: string;
  mimeType: string;
  /** Reads one resource; `vars` holds the template variables. Throw for an unknown one. */
  read(vars: Record<string, string>): Promise<string> | string;
}

/** A prompt the client can offer the user (`prompts/list`, `prompts/get`). */
export interface PromptDef {
  name: string;
  title?: string;
  description: string;
  arguments?: { name: string; description: string; required?: boolean }[];
  /** The first user message. */
  text(args: Record<string, string>): string;
}

/** Matches a level-1 URI template; returns its variables or undefined. */
export function matchTemplate(template: string, uri: string): Record<string, string> | undefined {
  const names: string[] = [];
  const re = new RegExp(
    `^${template.replace(/[.*+?^$()|[\]\\]/g, '\\$&').replace(/\{(\w+)\}/g, (_m, n: string) => {
      names.push(n);
      // ids may hold a slash (express/run.01): a variable takes the rest it can
      return '(.+?)';
    })}$`,
  );
  const m = re.exec(uri);
  return m ? Object.fromEntries(names.map((n, i) => [n, decodeURIComponent(m[i + 1])])) : undefined;
}

export class RpcError extends Error {
  constructor(
    public code: number,
    message: string,
  ) {
    super(message);
  }
}

/** Minimal JSON-schema check for tool arguments: required, type, enum, array items. Returns problems. */
export function checkArgs(schema: ToolDef['inputSchema'], args: Record<string, unknown>): string[] {
  const problems: string[] = [];
  for (const r of schema.required ?? [])
    if (args[r] === undefined) problems.push(`missing required argument "${r}"`);
  for (const [k, v] of Object.entries(args)) {
    const p = schema.properties[k];
    if (!p) {
      if (schema.additionalProperties === false) problems.push(`unknown argument "${k}"`);
      continue;
    }
    const t = p.type as string | undefined;
    const ok =
      !t ||
      (t === 'array'
        ? Array.isArray(v)
        : t === 'integer'
          ? Number.isInteger(v)
          : t === 'number'
            ? typeof v === 'number'
            : typeof v === t);
    if (!ok) problems.push(`argument "${k}" must be ${t}`);
    else if (p.enum && !p.enum.includes(v))
      problems.push(`argument "${k}" must be one of ${p.enum.join(', ')}`);
    else if (t === 'array' && p.items?.type && (v as unknown[]).some((x) => typeof x !== p.items.type))
      problems.push(`argument "${k}" must be an array of ${p.items.type}`);
  }
  return problems;
}

export interface ServerOptions {
  name: string;
  version: string;
  instructions?: string;
  tools: ToolDef[];
  resources: ResourceDef[];
  resourceTemplates?: ResourceTemplateDef[];
  prompts?: PromptDef[];
}

export class McpServer {
  private running = new Map<string | number, AbortController>();
  private initialized = false;

  constructor(
    private t: Transport,
    private o: ServerOptions,
  ) {
    t.onMessage((m) => void this.handle(m));
    t.onClose(() => {
      for (const c of this.running.values()) c.abort();
    });
  }

  private reply(id: number | string | undefined, result: unknown): void {
    if (id !== undefined) this.t.send({ jsonrpc: '2.0', id, result });
  }
  private fail(id: number | string | undefined, code: number, message: string): void {
    this.t.send({ jsonrpc: '2.0', id: id ?? (null as unknown as undefined), error: { code, message } });
  }

  private async handle(m: Msg): Promise<void> {
    if (!m.method) return; // a response to something we never send
    const { id, method, params } = m;
    try {
      switch (method) {
        case 'initialize': {
          const want = params?.protocolVersion as string | undefined;
          this.initialized = true;
          return this.reply(id, {
            protocolVersion: want && SUPPORTED_PROTOCOLS.includes(want) ? want : SUPPORTED_PROTOCOLS[0],
            capabilities: {
              tools: { listChanged: false },
              resources: { listChanged: false, subscribe: false },
              ...(this.o.prompts?.length ? { prompts: { listChanged: false } } : {}),
            },
            serverInfo: { name: this.o.name, version: this.o.version },
            instructions: this.o.instructions,
          });
        }
        case 'notifications/initialized':
          return;
        case 'notifications/cancelled': {
          const rid = params?.requestId as string | number | undefined;
          if (rid !== undefined) this.running.get(rid)?.abort();
          return;
        }
        case 'ping':
          return this.reply(id, {});
        case 'tools/list':
          return this.reply(id, {
            tools: this.o.tools.map(({ name, title, description, inputSchema, annotations }) => ({
              name,
              title,
              description,
              inputSchema,
              annotations,
            })),
          });
        case 'tools/call':
          return await this.callTool(id, params);
        case 'resources/list':
          return this.reply(id, {
            resources: this.o.resources.map(({ uri, name, description, mimeType }) => ({
              uri,
              name,
              description,
              mimeType,
            })),
          });
        case 'resources/templates/list':
          return this.reply(id, {
            resourceTemplates: (this.o.resourceTemplates ?? []).map(
              ({ uriTemplate, name, description, mimeType }) => ({
                uriTemplate,
                name,
                description,
                mimeType,
              }),
            ),
          });
        case 'resources/read': {
          const uri = params?.uri as string;
          const r = this.o.resources.find((x) => x.uri === uri);
          if (r)
            return this.reply(id, { contents: [{ uri: r.uri, mimeType: r.mimeType, text: await r.read() }] });
          for (const t of this.o.resourceTemplates ?? []) {
            const vars = matchTemplate(t.uriTemplate, uri ?? '');
            if (!vars) continue;
            let body: string;
            try {
              body = await t.read(vars);
            } catch (e) {
              throw new RpcError(
                -32002,
                `Resource not found: ${uri} (${e instanceof Error ? e.message : e})`,
              );
            }
            return this.reply(id, { contents: [{ uri, mimeType: t.mimeType, text: body }] });
          }
          throw new RpcError(-32002, `Resource not found: ${uri}`);
        }
        case 'prompts/list':
          return this.reply(id, {
            prompts: (this.o.prompts ?? []).map(({ name, title, description, arguments: a }) => ({
              name,
              title,
              description,
              arguments: a ?? [],
            })),
          });
        case 'prompts/get': {
          const p = (this.o.prompts ?? []).find((x) => x.name === params?.name);
          if (!p) throw new RpcError(-32602, `Unknown prompt: ${params?.name}`);
          const args = (params?.arguments ?? {}) as Record<string, string>;
          for (const a of p.arguments ?? [])
            if (a.required && !args[a.name])
              throw new RpcError(-32602, `missing required argument "${a.name}"`);
          return this.reply(id, {
            description: p.description,
            messages: [{ role: 'user', content: { type: 'text', text: p.text(args) } }],
          });
        }
        default:
          if (id === undefined) return; // unknown notification
          throw new RpcError(-32601, `Method not found: ${method}`);
      }
    } catch (e) {
      if (id === undefined) return;
      if (e instanceof RpcError) this.fail(id, e.code, e.message);
      else this.fail(id, -32603, e instanceof Error ? e.message : String(e));
    }
  }

  private async callTool(id: number | string | undefined, params: any): Promise<void> {
    const wanted = LEGACY_TOOL_NAMES[params?.name] ?? params?.name;
    const tool = this.o.tools.find((x) => x.name === wanted);
    if (!tool) throw new RpcError(-32602, `Unknown tool: ${params?.name}`);
    const args = (params.arguments ?? {}) as Record<string, any>;
    const problems = checkArgs(tool.inputSchema, args);
    if (problems.length)
      return this.reply(id, {
        content: [{ type: 'text', text: `Invalid arguments: ${problems.join('; ')}` }],
        isError: true,
      });
    const ac = new AbortController();
    if (id !== undefined) this.running.set(id, ac);
    const token = params._meta?.progressToken as string | number | undefined;
    let last = 0;
    const ctx: ToolContext = {
      signal: ac.signal,
      progress: (progress, total, message) => {
        if (token === undefined || ac.signal.aborted) return;
        last = Math.max(last + 1e-9, progress); // progress must increase
        this.t.send({
          jsonrpc: '2.0',
          method: 'notifications/progress',
          params: { progressToken: token, progress: last, total, message },
        });
      },
    };
    try {
      const res = await tool.handler(args, ctx);
      // A cancelled request gets no response (per the spec the receiver SHOULD NOT reply).
      if (!ac.signal.aborted) this.reply(id, res);
    } catch (e) {
      if (!ac.signal.aborted)
        this.reply(id, {
          content: [{ type: 'text', text: `Error: ${e instanceof Error ? e.message : String(e)}` }],
          isError: true,
        });
    } finally {
      if (id !== undefined) this.running.delete(id);
    }
  }

  get isInitialized(): boolean {
    return this.initialized;
  }
}

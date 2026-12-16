import { buildHarnessResources, buildHarnessTools, HARNESS_PROMPTS } from './harness.js';
import { McpServer, stdioTransport, type Transport } from './protocol.js';
import { buildResources, buildTools } from './tools.js';

export const INSTRUCTIONS = `rewrite-anything proves a rewrite still behaves like the original. A script decides PASS or FAIL, never you.
Start: detect (what is this repo?) -> confirm the stack and target with the user -> plan -> init_auto (writes the config and agent files).
Loop: assess -> pack_show (method) -> inventory (port order) -> port ONE screen/endpoint -> parity_app / parity_api -> report_summary -> fix the first finding -> repeat until PASS.
Never edit thresholds, masks, flats or waivers to make something pass; run waivers_audit before claiming done. Never edit the original app or the OLD backend.
In a migration (.rewrite-anything/journal.jsonl), call next_step first and after every step: it names the step, its rules, the file to produce and the check (prove, validate_artifact, status).`;

export function createServer(transport: Transport, version: string, cwd = process.cwd()): McpServer {
  const harness = buildHarnessResources(cwd);
  return new McpServer(transport, {
    name: 'rewrite-anything',
    version,
    instructions: INSTRUCTIONS,
    tools: [...buildTools(), ...buildHarnessTools()],
    resources: [
      ...buildResources(cwd),
      {
        uri: 'rwa://state',
        name: 'Migration state',
        description: 'The migration state (rewrite-anything/state@0), derived from the journal.',
        mimeType: 'application/json',
        read: harness.state,
      },
    ],
    resourceTemplates: harness.templates,
    prompts: HARNESS_PROMPTS,
  });
}

/** `rwa mcp`: serve on stdio until stdin closes. stdout carries protocol messages only. */
export function mcpCommand(version: string): Promise<number> {
  const t = stdioTransport();
  createServer(t, version);
  return new Promise((resolve) => t.onClose(() => resolve(0)));
}

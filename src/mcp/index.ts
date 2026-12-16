import { McpServer, stdioTransport, type Transport } from './protocol.js';
import { buildResources, buildTools } from './tools.js';

export const INSTRUCTIONS = `rewrite-anything proves a rewrite still behaves like the original. A script decides PASS or FAIL, never you.
Start: detect (a fast hint) -> playbook <frameworkId> (DISCOVER) -> read the repo and write .rewrite-anything/discovery.json with a file+quote for every claim -> rwa validate it -> confirm the stack and target with the user -> plan -> init_auto fromDiscovery (writes the config, corpus from the real routes, and agent files).
Loop: assess -> pack_show (method) -> inventory (port order) -> port ONE screen/endpoint -> parity_app / parity_api -> report_summary -> fix the first finding -> repeat until PASS.
Never edit thresholds, masks, flats or waivers to make something pass; run waivers_audit before claiming done. Never edit the original app or the OLD backend.`;

export function createServer(transport: Transport, version: string, cwd = process.cwd()): McpServer {
  return new McpServer(transport, {
    name: 'rewrite-anything',
    version,
    instructions: INSTRUCTIONS,
    tools: buildTools(),
    resources: buildResources(cwd),
  });
}

/** `rwa mcp`: serve on stdio until stdin closes. stdout carries protocol messages only. */
export function mcpCommand(version: string): Promise<number> {
  const t = stdioTransport();
  createServer(t, version);
  return new Promise((resolve) => t.onClose(() => resolve(0)));
}

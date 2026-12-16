import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { startCollector } from '../src/modes/app/drivers/android/rn-tree-collector.js';

/** The app side of the transport, as `rwa-rn-tree` does it: poll /request, answer with POST /tree. */
async function fakeApp(port: number, body: unknown, stopAfter = 40) {
  for (let i = 0; i < stopAfter; i++) {
    const r = await fetch(`http://127.0.0.1:${port}/request`);
    if (r.status === 200) {
      const { id } = (await r.json()) as { id: string };
      await fetch(`http://127.0.0.1:${port}/tree?id=${id}`, { method: 'POST', body: JSON.stringify(body) });
      return;
    }
    await new Promise((s) => setTimeout(s, 10));
  }
}

const dump = {
  schema: 'rwa.rn-tree.v0',
  window: { w: 1, h: 1, scale: 1, fontScale: 1 },
  root: { x: 0, y: 0, w: 1, h: 1 },
  nodes: [],
};

describe('rn-tree collector', () => {
  it('hands a request to the polling app and returns its dump', async () => {
    const c = await startCollector(0);
    try {
      assert.equal(c.seen(), false);
      const app = fakeApp(c.port, dump);
      const got = await c.request(3000);
      await app;
      assert.equal(got.schema, 'rwa.rn-tree.v0');
      assert.equal(c.seen(), true);
    } finally {
      await c.close();
    }
  });

  it('times out with a hint when no app answers', async () => {
    const c = await startCollector(0);
    try {
      await assert.rejects(c.request(150), /no tree from the app.*EXPO_PUBLIC_RWA_TREE/);
    } finally {
      await c.close();
    }
  });

  it('sends a command and waits until the app says it is done', async () => {
    const c = await startCollector(0);
    try {
      const asked: unknown[] = [];
      const app = (async () => {
        for (let i = 0; i < 200 && asked.length === 0; i++) {
          const r = await fetch(`http://127.0.0.1:${c.port}/request`);
          if (r.status === 200) {
            const { id, op } = (await r.json()) as { id: string; op: unknown };
            asked.push(op);
            await fetch(`http://127.0.0.1:${c.port}/tree?id=${id}`, {
              method: 'POST',
              body: '{"done":true}',
            });
          } else await new Promise((s) => setTimeout(s, 10));
        }
      })();
      await c.command({ scroll: 320 }, 3000);
      await app;
      assert.deepEqual(asked, [{ scroll: 320 }]);
      const no = fakeApp(c.port, { error: 'cannot scroll to 9000: the screen is at 410' });
      await assert.rejects(c.command({ scroll: 9000 }, 3000), /the screen is at 410/);
      await no;
    } finally {
      await c.close();
    }
  });

  it('turns an app-side error into a rejection', async () => {
    const c = await startCollector(0);
    try {
      const app = fakeApp(c.port, { error: 'RwaTreeRoot is not mounted' });
      await assert.rejects(c.request(3000), /not mounted/);
      await app;
    } finally {
      await c.close();
    }
  });
});

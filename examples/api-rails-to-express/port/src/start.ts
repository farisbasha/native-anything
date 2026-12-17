import { createApp } from './app.js';
import { config } from './config.js';
import { migrate } from './migrate.js';

async function main() {
  for (let i = 0; ; i++) {
    try {
      await migrate();
      break;
    } catch (e) {
      if (i > 60) throw e;
      await new Promise((r) => setTimeout(r, 1000));
    }
  }
  createApp().listen(config.port, '0.0.0.0', () => console.log(`listening on ${config.port}`));
}
main().catch((e) => {
  console.error(e);
  process.exit(1);
});

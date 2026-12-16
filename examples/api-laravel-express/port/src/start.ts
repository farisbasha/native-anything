import { createApp } from './app.js';
import { config } from './config.js';
import { connect } from './db.js';

const db = connect(config.databaseUrl);
await db.migrate.latest({ directory: new URL('../migrations', import.meta.url).pathname, loadExtensions: ['.js'] });
createApp({ db }).listen(config.port, () => console.log(`conduit-express listening on ${config.port}`));

import { config } from './config.js';
import { connect } from './db.js';

/** Runs the migrations and exits. The rig uses it for a fast reset of a running container. */
const db = connect(config.databaseUrl);
await db.migrate.latest({ directory: new URL('../migrations', import.meta.url).pathname, loadExtensions: ['.js'] });
await db.destroy();

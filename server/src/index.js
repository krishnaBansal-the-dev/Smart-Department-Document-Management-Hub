import { app } from './app.js';
import { config, validateConfig } from './config/env.js';
import { connectDatabase } from './config/db.js';
validateConfig();
await connectDatabase();
app.listen(config.port, config.host, () =>
  console.log('Document Hub API listening on ' + config.port),
);

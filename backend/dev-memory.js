/**
 * Local development without a database account.
 *
 * Starts a disposable in-memory MongoDB, points the API at it, and runs the
 * server with --watch. Data lives only for the lifetime of this process.
 *
 *   npm run dev:memory
 *
 * Use `npm run dev` with a real MONGO_URI (Atlas, or a local mongod) for
 * persistent data.
 */
require('dotenv').config();
const { spawn } = require('child_process');
const { MongoMemoryServer } = require('mongodb-memory-server');

(async () => {
  const mongo = await MongoMemoryServer.create({ instance: { dbName: 'expense-tracker' } });
  const uri = mongo.getUri('expense-tracker');
  console.log(`[dev:memory] in-memory MongoDB ready at ${uri}`);

  // Zero-config path: this mode is local-only and disposable, so a throwaway
  // signing key is fine when .env has not been created yet.
  const env = { ...process.env, MONGO_URI: uri };
  if (!env.JWT_SECRET) {
    env.JWT_SECRET = 'insecure-local-dev-secret';
    console.warn('[dev:memory] JWT_SECRET not set, using a throwaway key');
  }

  const child = spawn(process.execPath, ['--watch', 'server.js'], { stdio: 'inherit', env });

  let stopping = false;
  const stop = async (code = 0) => {
    if (stopping) return;
    stopping = true;
    child.kill();
    await mongo.stop();
    process.exit(code);
  };
  process.on('SIGINT', () => stop(0));
  process.on('SIGTERM', () => stop(0));
  child.on('exit', (code) => stop(code ?? 0));
})().catch((e) => {
  console.error('[dev:memory] failed:', e.message);
  process.exit(1);
});

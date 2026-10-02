import { MongoMemoryReplSet } from 'mongodb-memory-server';
import { randomBytes } from 'node:crypto';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { configureLocalMongo } from './local-mongo.mjs';

configureLocalMongo();

const backend = fileURLToPath(new URL('..', import.meta.url));
const frontend = path.resolve(backend, '../frontend');
const children = [];
const replica = await MongoMemoryReplSet.create({ replSet: { count: 1 } });
const env = {
  ...process.env,
  MONGODB_URI: replica.getUri('offform_demo'),
  JWT_SECRET: randomBytes(48).toString('hex'),
  ADMIN_EMAIL: 'admin@offform.test',
  ADMIN_PASSWORD: 'Offform-Demo-2026!',
  PORT: '3001',
  HOST: '127.0.0.1',
  FRONTEND_URL: 'http://localhost:3000',
  API_URL: 'http://127.0.0.1:3001/api',
  OBSERVE_APP_KEY: '',
  OBSERVE_APP_SECRET: '',
  CHECKOUT_MODE: 'demo',
};
function run(args, cwd) {
  const child = spawn(process.execPath, args, {
    cwd,
    env,
    stdio: 'inherit',
    windowsHide: true,
  });
  children.push(child);
  return child;
}
let stopping = false;
async function stop(code = 0) {
  if (stopping) return;
  stopping = true;
  for (const child of children) if (child.exitCode === null) child.kill();
  await replica.stop();
  process.exit(code);
}
process.on('SIGINT', () => void stop());
process.on('SIGTERM', () => void stop());
const seed = run(['dist/seed.js'], backend);
await new Promise((resolve, reject) => {
  seed.on('error', reject);
  seed.on('exit', (code) =>
    code === 0 ? resolve() : reject(new Error('Demo seed failed')),
  );
}).catch(async (error) => {
  console.error(error.message);
  await stop(1);
});
const api = run(['dist/main.js'], backend);
const web = run(
  [
    'node_modules/next/dist/bin/next',
    'dev',
    '--hostname',
    '127.0.0.1',
    '--port',
    '3000',
  ],
  frontend,
);
for (const child of [api, web]) {
  child.on('error', (error) => {
    console.error(error.message);
    void stop(1);
  });
  child.on('exit', (code) => {
    if (!stopping) void stop(code || 0);
  });
}
console.log(
  '\nOFFFORM local demo: http://localhost:3000\nAdmin: admin@offform.test / Offform-Demo-2026!\nTemporary database: data resets when this process stops. Ctrl+C stops the demo.\n',
);

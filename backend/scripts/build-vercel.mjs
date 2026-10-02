import { build } from 'esbuild';
import { cp, mkdir, writeFile } from 'node:fs/promises';
import { dirname } from 'node:path';
import { nodeFileTrace } from '@vercel/nft';

const functionDir = '.vercel/output/functions/api.func';
await mkdir(functionDir, { recursive: true });
await build({
  entryPoints: ['dist/vercel.js'],
  outfile: `${functionDir}/index.mjs`,
  bundle: true,
  platform: 'node',
  target: 'node24',
  format: 'esm',
  keepNames: true,
  external: ['@nestjs/microservices', '@nestjs/websockets', '@nestjs/platform-socket.io', '@nestjs/platform-fastify', '@fastify/static', 'swagger-ui-dist', 'mongoose'],
  banner: { js: "import { createRequire as __createRequire } from 'node:module'; import { fileURLToPath as __fileURLToPath } from 'node:url'; import { dirname as __dirnameOf } from 'node:path'; const require = __createRequire(import.meta.url); const __filename = __fileURLToPath(import.meta.url); const __dirname = __dirnameOf(__filename);" },
});
await cp('node_modules/swagger-ui-dist', `${functionDir}/node_modules/swagger-ui-dist`, { recursive: true });
const traced = await nodeFileTrace(['node_modules/mongoose/index.js']);
for (const file of traced.fileList) {
  if (!file.startsWith('node_modules/')) continue;
  const destination = `${functionDir}/${file}`;
  await mkdir(dirname(destination), { recursive: true });
  await cp(file, destination);
}
await writeFile(`${functionDir}/package.json`, JSON.stringify({ type: 'module' }));
await writeFile(`${functionDir}/.vc-config.json`, JSON.stringify({
  runtime: 'nodejs24.x',
  handler: 'index.mjs',
  launcherType: 'Nodejs',
  shouldAddHelpers: true,
  supportsResponseStreaming: true,
}));
await writeFile('.vercel/output/config.json', JSON.stringify({
  version: 3,
  routes: [{ src: '/(.*)', dest: '/api' }],
}));
console.log('Vercel ESM function bundle ready.');

import { existsSync, mkdirSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

export function configureLocalMongo() {
  // Store disposable databases on the project drive, not a potentially full OS drive.
  const temporary = fileURLToPath(new URL('../.tmp/', import.meta.url));
  mkdirSync(temporary, { recursive: true });
  process.env.TMPDIR = temporary;
  process.env.TEMP = temporary;
  process.env.TMP = temporary;
  if (process.platform === 'win32' && !process.env.MONGOMS_SYSTEM_BINARY) {
    const root = path.join(
      process.env.ProgramFiles || 'C:/Program Files',
      'MongoDB/Server',
    );
    if (existsSync(root)) {
      const versions = readdirSync(root).sort((a, b) =>
        b.localeCompare(a, undefined, { numeric: true }),
      );
      const executable = versions
        .map((version) => path.join(root, version, 'bin/mongod.exe'))
        .find(existsSync);
      if (executable) {
        process.env.MONGOMS_SYSTEM_BINARY = executable;
        process.env.MONGOMS_SYSTEM_BINARY_VERSION_CHECK = 'false';
      }
    }
  }
}

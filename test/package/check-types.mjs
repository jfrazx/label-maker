// Packs the package, installs the tarball into an empty project and type-checks
// an ESM and a CommonJS importer under `nodenext`.
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../..', import.meta.url));
const tsc = createRequire(import.meta.url).resolve('typescript/bin/tsc');
const consumer = mkdtempSync(join(tmpdir(), 'label-maker-types-'));

const run = (command, args, cwd) => execFileSync(command, args, { cwd, stdio: 'inherit' });
// The npm running this script. A bare `npm` can resolve to another copy in node_modules/.bin.
const npm = (args, cwd) => run(process.execPath, [process.env.npm_execpath, ...args], cwd);
const write = (name, content) => writeFileSync(join(consumer, name), content);

const importer = `import { labelMaker, type LabelMaker } from '@status/label-maker';

export const maker: LabelMaker = labelMaker;
`;

try {
  npm(['pack', '--pack-destination', consumer], root);

  write('package.json', JSON.stringify({ private: true }));
  write(
    'tsconfig.json',
    JSON.stringify({
      compilerOptions: { module: 'nodenext', strict: true, noEmit: true, types: [] },
      files: ['esm.mts', 'commonjs.cts'],
    }),
  );
  write('esm.mts', importer);
  write('commonjs.cts', importer);

  const tarball = readdirSync(consumer).find((name) => name.endsWith('.tgz'));
  npm(['install', '--ignore-scripts', '--no-audit', '--no-fund', `./${tarball}`], consumer);
  run(process.execPath, [tsc, '--project', consumer], consumer);
} finally {
  rmSync(consumer, { recursive: true, force: true });
}

// Entry point for LENTERA: copies the playable game and its screenshots into
// the output directory, then writes the dossier that describes them.
// Deterministic by construction: no clocks, no randomness, sorted file walk.

import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';

const repoRoot = dirname(fileURLToPath(import.meta.url));
const outputDir = resolve(process.env.MAKEFUN_OUTPUT_DIR || '/output');

function copyTree(name: string): void {
  const source = join(repoRoot, name);
  if (!existsSync(source)) {
    throw new Error('missing required directory: ' + name);
  }
  cpSync(source, join(outputDir, name), { recursive: true });
}

mkdirSync(outputDir, { recursive: true });
copyTree('game');
copyTree('screenshots');

const dossier = buildDossier(outputDir, {
  text_max_bytes: 160 * 1024,
  'screenshots.max': 4,
  'screenshots.max_bytes': 256 * 1024,
  game_max_files: 993,
  game_max_bytes: 48 * 1024 * 1024,
  game_path_max_bytes: 1000,
});
if (dossier.length === 0) {
  throw new Error('dossier builder returned no bytes');
}
writeFileSync(join(outputDir, 'dossier.json'), dossier);
console.log('lentera: wrote game, screenshots and dossier.json (' + dossier.length + ' bytes) to ' + outputDir);

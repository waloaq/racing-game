// Ember Coast Grand Prix — the entry program (Node 22, standard library
// only). Copies game/ and screenshots/ from beside this file into the
// output directory and writes /output/dossier.json with the kit's
// buildDossier, so the gate can compare it byte for byte. The output
// directory is cleaned first, so two runs write identical bytes.

import { chmodSync, cpSync, existsSync, mkdirSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';

const here = dirname(fileURLToPath(import.meta.url));
const outDir = process.env.MAKEFUN_OUTPUT_DIR || '/output';

const CAPS = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

function copyTree(src, dest) {
  cpSync(src, dest, { recursive: true, dereference: false });
}

// The grader mounts the output directory itself (root-owned): the program
// may clear what is inside it, but removing the directory itself fails
// with EACCES. So clear only its entries, never the directory.
function clearDir(dir) {
  mkdirSync(dir, { recursive: true });
  for (const entry of readdirSync(dir)) {
    rmSync(join(dir, entry), { recursive: true, force: true });
  }
}

// The grader reads the output as another user, so everything left there
// must be world-readable (files 0644, directories 0755).
function makeWorldReadable(dir) {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const p = join(dir, entry.name);
    if (entry.isDirectory()) {
      chmodSync(p, 0o755);
      makeWorldReadable(p);
    } else {
      chmodSync(p, 0o644);
    }
  }
}

clearDir(outDir);

const gameSrc = join(here, 'game');
const shotsSrc = join(here, 'screenshots');
if (!existsSync(gameSrc)) throw new Error('game/ is missing from the repository');
copyTree(gameSrc, join(outDir, 'game'));
if (existsSync(shotsSrc)) copyTree(shotsSrc, join(outDir, 'screenshots'));
makeWorldReadable(outDir);

const dossier = buildDossier(outDir, CAPS);
writeFileSync(join(outDir, 'dossier.json'), dossier);
chmodSync(join(outDir, 'dossier.json'), 0o644);
console.log(`wrote ${outDir}/dossier.json (${dossier.length} bytes)`);

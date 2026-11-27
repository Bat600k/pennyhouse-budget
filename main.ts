// Pennyhouse hand-in (Node 22, standard library only).
//
// The site itself is the static app/ folder: plain HTML, CSS and ES modules with no build step and no network
// requests. This program packs it for make.fun's grader: it copies app/ and screenshots/ into the output folder
// and writes dossier.json, the summary the judge reads, with the kit's unmodified vendor/makefun-frontend.ts.
//
// The grader's output folder is /output; locally, point MAKEFUN_OUTPUT_DIR somewhere else:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
// Preview the site with `node serve.ts` and open http://localhost:8080.

import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-frontend.ts';

const repoRoot = fileURLToPath(new URL('.', import.meta.url));
const outputDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

/** The scorer's limits; passing them lets buildDossier refuse anything the gate would refuse. */
const LIMITS = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  app_max_files: 993,
  app_max_bytes: 16777216,
};

function copyFolder(name: string): void {
  const from = join(repoRoot, name);
  mkdirSync(join(outputDir, name), { recursive: true });
  if (existsSync(from)) cpSync(from, join(outputDir, name), { recursive: true });
}

mkdirSync(outputDir, { recursive: true });
copyFolder('app');
copyFolder('screenshots');
writeFileSync(join(outputDir, 'dossier.json'), buildDossier(outputDir, LIMITS));

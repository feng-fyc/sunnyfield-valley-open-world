// Sunnyfield Valley — make.fun entry (Node 22, standard library only).
//
// The game is this directory's game/ folder: plain static files a desktop
// browser loads offline (game/index.html and its ES modules, no library and
// no network request). This program hands it in: it copies game/ and
// screenshots/ from beside this file to /output and writes
// /output/dossier.json, the summary the judge reads, with the vendored
// make.fun library (vendor/makefun-game.ts, copied from the kit unchanged).
//
// Serve it locally with `node serve.ts`, then open http://localhost:8080.
// Outside the grader's container, MAKEFUN_OUTPUT_DIR stands in for /output:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { closeSync, lstatSync, openSync, readdirSync, readSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';
import { DOSSIER_MAX_BYTES, DOSSIER_MAX_IMAGES, DossierError, GAME_PATH_MAX_BYTES, INDEX_HTML_MAX_BYTES, type DossierCaps } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

mkdirSync(out, { recursive: true });
cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
mkdirSync(join(out, 'screenshots'), { recursive: true });
if (existsSync(join(here, 'screenshots'))) cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });

// The scorer's own caps (reference/gate.json): only text_max_bytes shapes the bytes; the others refuse an entry the
// scorer would refuse (more than 4 screenshots or one over 256 KiB; more than 993 files in game/ or 48 MiB of game
// files, in all, or a path under game/ over 1000 bytes: game/ counts beside /output's own 1000-entry cap, its
// screenshots/ and dossier.json).
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};
try {
  writeFileSync(
    join(out, 'dossier.json'),
    buildDossier(out, caps),
  );
} catch (err) {
  if (!(err instanceof DossierError)) throw err;
  // buildDossier stops at its first refusal; print every one, each path with the cap it is over, and exit 1. The
  // grader keeps a run's output from you, so a local run (above) is where you read this before you submit.
  console.error(refusalReport(out, 'game', caps, err));
  process.exitCode = 1;
}

// ---- dossier refusals: this block is the same in every make.fun game and app kit's main.ts ----

/**
 * Every refusal buildDossier would make of `dir` under `caps`, one line each, where buildDossier itself stops at the
 * first: a cap (`dossier cap:`) with the path over it and what was measured, a count or bytes, or another rule a file
 * breaks (`dossier:`). `root` is the directory the kit hands in, game or app. It reads only directory listings and
 * each screenshot's first 8 bytes.
 */
function dossierRefusals(dir: string, root: 'game' | 'app', caps: DossierCaps): string[] {
  const found: string[] = [];
  const n = (v: number): string => v.toLocaleString('en-US');
  const cap = (k: 'max_files' | 'max_bytes' | 'path_max_bytes'): number | undefined => (caps as unknown as Record<string, number | undefined>)[`${root}_${k}`];
  const isDirectory = (path: string): boolean => {
    try {
      return lstatSync(path).isDirectory();
    } catch {
      return false;
    }
  };
  const listing = (path: string, shown: string) => {
    try {
      return readdirSync(path, { withFileTypes: true });
    } catch {
      found.push(`dossier: cannot list ${shown}`);
      return [];
    }
  };
  const readMagic = (path: string): Uint8Array | null => {
    let fd = -1;
    try {
      fd = openSync(path, 'r');
      const buf = new Uint8Array(8);
      const read = readSync(fd, buf, 0, 8, 0);
      return buf.subarray(0, read);
    } catch {
      return null;
    } finally {
      if (fd !== -1) closeSync(fd);
    }
  };
  const isPng = (magic: Uint8Array | null): boolean =>
    !!magic && magic.length >= 8 && magic[0] === 0x89 && magic[1] === 0x50 && magic[2] === 0x4e && magic[3] === 0x47 &&
    magic[4] === 0x0d && magic[5] === 0x0a && magic[6] === 0x1a && magic[7] === 0x0a;
  const isJpeg = (magic: Uint8Array | null): boolean =>
    !!magic && magic.length >= 3 && magic[0] === 0xff && magic[1] === 0xd8 && magic[2] === 0xff;
  const walk = (path: string, shown: string): { files: number; bytes: number } => {
    let files = 0;
    let bytes = 0;
    for (const entry of listing(path, shown)) {
      const child = join(path, entry.name);
      const childShown = `${shown}/${entry.name}`;
      if (entry.isDirectory()) {
        const sub = walk(child, childShown);
        files += sub.files;
        bytes += sub.bytes;
      } else if (entry.isFile()) {
        files++;
        let size = 0;
        try {
          size = lstatSync(child).size;
        } catch {
          found.push(`dossier: cannot stat ${childShown}`);
          continue;
        }
        bytes += size;
        const maxPath = cap('path_max_bytes') ?? GAME_PATH_MAX_BYTES;
        if (Buffer.byteLength(childShown, 'utf8') > maxPath) {
          found.push(`dossier cap: ${childShown} path is over ${n(maxPath)} bytes`);
        }
      }
    }
    return { files, bytes };
  };
  const rootStats = walk(dir, root);
  const maxFiles = cap('max_files');
  if (maxFiles !== undefined && rootStats.files > maxFiles) {
    found.push(`dossier cap: ${root}/ has ${n(rootStats.files)} files, over ${n(maxFiles)}`);
  }
  const maxBytes = cap('max_bytes');
  if (maxBytes !== undefined && rootStats.bytes > maxBytes) {
    found.push(`dossier cap: ${root}/ is ${n(rootStats.bytes)} bytes, over ${n(maxBytes)}`);
  }
  const indexPath = join(dir, 'index.html');
  try {
    const size = lstatSync(indexPath).size;
    if (size > INDEX_HTML_MAX_BYTES) {
      found.push(`dossier cap: ${root}/index.html is ${n(size)} bytes, over ${n(INDEX_HTML_MAX_BYTES)}`);
    }
  } catch {
    found.push(`dossier: ${root}/index.html is missing`);
  }
  const shotsPath = join(dir, '..', 'screenshots');
  const shotEntries = listing(shotsPath, 'screenshots').filter((e) => e.isFile());
  if (shotEntries.length > caps.screenshots.max) {
    found.push(`dossier cap: screenshots/ has ${shotEntries.length} files, over ${caps.screenshots.max}`);
  }
  for (const entry of shotEntries) {
    const child = join(shotsPath, entry.name);
    let size = 0;
    try {
      size = lstatSync(child).size;
    } catch {
      found.push(`dossier: cannot stat screenshots/${entry.name}`);
      continue;
    }
    if (size > caps.screenshots.max_bytes) {
      found.push(`dossier cap: screenshots/${entry.name} is ${n(size)} bytes, over ${n(caps.screenshots.max_bytes)}`);
    }
    const magic = readMagic(child);
    if (!isPng(magic) && !isJpeg(magic)) {
      found.push(`dossier: screenshots/${entry.name} is not a PNG or JPEG`);
    }
  }
  return found;
}

function refusalReport(dir: string, root: 'game' | 'app', caps: DossierCaps, err: DossierError): string {
  const lines = dossierRefusals(dir, root, caps);
  const extra = lines.length ? `\n${lines.join('\n')}` : '';
  return `dossier refused: ${err.message}${extra}\n` +
    `(caps: text_max_bytes=${caps.text_max_bytes.toLocaleString('en-US')}, ` +
    `screenshots max=${caps.screenshots.max} x ${caps.screenshots.max_bytes.toLocaleString('en-US')} bytes, ` +
    `game_max_files=${caps.game_max_files.toLocaleString('en-US')}, ` +
    `game_max_bytes=${caps.game_max_bytes.toLocaleString('en-US')}, ` +
    `game_path_max_bytes=${caps.game_path_max_bytes.toLocaleString('en-US')}; ` +
    `DOSSIER_MAX_BYTES=${DOSSIER_MAX_BYTES.toLocaleString('en-US')}, ` +
    `DOSSIER_MAX_IMAGES=${DOSSIER_MAX_IMAGES}, ` +
    `INDEX_HTML_MAX_BYTES=${INDEX_HTML_MAX_BYTES.toLocaleString('en-US')}, ` +
    `GAME_PATH_MAX_BYTES=${GAME_PATH_MAX_BYTES.toLocaleString('en-US')})`;
}

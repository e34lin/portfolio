#!/usr/bin/env node
// Builds the clean-URL static site into an output directory (default: _site).
// Single source of truth for both CI (.github/workflows/pages.yml) and local
// builds, so the two can't drift apart.
//
// Usage:
//   node scripts/build.mjs                  # production build, base=/portfolio/, out=_site
//   node scripts/build.mjs --base=/         # local build, served from the root
//   node scripts/build.mjs --base=/ --out=_site_local
//
// Written against only old-style fs APIs (no cpSync/rmSync, added in Node
// 16.7/14.14) so it also runs on older Node installs.

import {
  existsSync,
  mkdirSync,
  readdirSync,
  statSync,
  copyFileSync,
  unlinkSync,
  rmdirSync,
  readFileSync,
  writeFileSync,
} from 'fs';
import { join, dirname } from 'path';
import { fileURLToPath } from 'url';

const root = dirname(dirname(fileURLToPath(import.meta.url)));

const args = Object.fromEntries(
  process.argv.slice(2).map((a) => {
    const [k, v] = a.replace(/^--/, '').split('=');
    return [k, v === undefined ? true : v];
  })
);
const base = args.base || '/portfolio/';
const outDir = join(root, args.out || '_site');

function removeDir(dir) {
  if (!existsSync(dir)) return;
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const p = join(dir, entry.name);
    if (entry.isDirectory()) removeDir(p);
    else unlinkSync(p);
  }
  rmdirSync(dir);
}

function copyDir(src, dest) {
  mkdirSync(dest, { recursive: true });
  for (const entry of readdirSync(src, { withFileTypes: true })) {
    const s = join(src, entry.name);
    const d = join(dest, entry.name);
    if (entry.isDirectory()) copyDir(s, d);
    else copyFileSync(s, d);
  }
}

function copyFile(src, dest) {
  mkdirSync(dirname(dest), { recursive: true });
  copyFileSync(src, dest);
}

const pages = [
  { src: 'index.dc.html', out: 'index.html' },
  { src: 'about.dc.html', out: 'about/index.html' },
  { src: 'projects/edge.dc.html', out: 'projects/edge/index.html' },
  { src: 'projects/edge-components.dc.html', out: 'projects/edge-components/index.html' },
  { src: 'projects/edge-agent.dc.html', out: 'projects/edge-agent/index.html' },
  { src: 'projects/nasym.dc.html', out: 'projects/nasym/index.html' },
  { src: 'projects/crafting-inc.dc.html', out: 'projects/crafting-inc/index.html' },
];

removeDir(outDir);
mkdirSync(outDir, { recursive: true });

// shared, unchanged at any depth (paths are anchored by <base href> in every page)
copyDir(join(root, '_ds'), join(outDir, '_ds'));
copyDir(join(root, 'assets'), join(outDir, 'assets'));
if (existsSync(join(root, '.nojekyll'))) copyFile(join(root, '.nojekyll'), join(outDir, '.nojekyll'));
copyFile(join(root, 'robots.txt'), join(outDir, 'robots.txt'));
copyFile(join(root, 'image-slot.js'), join(outDir, 'image-slot.js'));
// empty sidecar so <image-slot>'s fetch() doesn't 404 outside the authoring tool
copyFile(join(root, '.image-slots.state.json'), join(outDir, '.image-slots.state.json'));
copyFile(join(root, 'support.js'), join(outDir, 'support.js'));
copyFile(join(root, 'loading.js'), join(outDir, 'loading.js'));
copyFile(join(root, 'nav.js'), join(outDir, 'nav.js'));

for (const { src, out } of pages) {
  const html = readFileSync(join(root, src), 'utf8').replace(
    /<base href="[^"]*">/,
    '<base href="' + base + '">'
  );
  const outPath = join(outDir, out);
  mkdirSync(dirname(outPath), { recursive: true });
  writeFileSync(outPath, html);
}

// nasym's own local asset subfolder (fig-assets.css, embedded component images, etc.)
copyDir(join(root, 'projects/nasym'), join(outDir, 'projects/nasym'));

// _source/ (raw design exports, drafts) is intentionally NOT copied — never deployed

console.log('Built ' + pages.length + ' pages into ' + outDir + ' (base=' + base + ')');

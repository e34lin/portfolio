#!/usr/bin/env node
// Builds the clean-URL static site into an output directory (default: _site).
// Single source of truth for both CI (.github/workflows/pages.yml) and local
// builds, so the two can't drift apart.
//
// Usage:
//   node scripts/build.mjs                  # production build, base=/portfolio/, out=_site
//   node scripts/build.mjs --base=/         # local build, served from the root
//   node scripts/build.mjs --base=/ --out=_site_local

import { cpSync, rmSync, mkdirSync, readFileSync, writeFileSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = dirname(dirname(fileURLToPath(import.meta.url)));

const args = Object.fromEntries(
  process.argv.slice(2).map((a) => {
    const [k, v] = a.replace(/^--/, '').split('=');
    return [k, v ?? true];
  })
);
const base = args.base ?? '/portfolio/';
const outDir = join(root, args.out ?? '_site');

const pages = [
  { src: 'index.dc.html', out: 'index.html' },
  { src: 'about.dc.html', out: 'about/index.html' },
  { src: 'projects/edge.dc.html', out: 'projects/edge/index.html' },
  { src: 'projects/edge-components.dc.html', out: 'projects/edge-components/index.html' },
  { src: 'projects/edge-agent.dc.html', out: 'projects/edge-agent/index.html' },
  { src: 'projects/nasym.dc.html', out: 'projects/nasym/index.html' },
  { src: 'projects/crafting-inc.dc.html', out: 'projects/crafting-inc/index.html' },
];

rmSync(outDir, { recursive: true, force: true });
mkdirSync(outDir, { recursive: true });

// shared, unchanged at any depth (paths are anchored by <base href> in every page)
cpSync(join(root, '_ds'), join(outDir, '_ds'), { recursive: true });
cpSync(join(root, 'assets'), join(outDir, 'assets'), { recursive: true });
if (existsSync(join(root, '.nojekyll'))) cpSync(join(root, '.nojekyll'), join(outDir, '.nojekyll'));
cpSync(join(root, 'robots.txt'), join(outDir, 'robots.txt'));
cpSync(join(root, 'image-slot.js'), join(outDir, 'image-slot.js'));
cpSync(join(root, 'support.js'), join(outDir, 'support.js'));

for (const { src, out } of pages) {
  const html = readFileSync(join(root, src), 'utf8').replace(
    /<base href="[^"]*">/,
    `<base href="${base}">`
  );
  const outPath = join(outDir, out);
  mkdirSync(dirname(outPath), { recursive: true });
  writeFileSync(outPath, html);
}

// nasym's own local asset subfolder (fig-assets.css, embedded component images, etc.)
cpSync(join(root, 'projects/nasym'), join(outDir, 'projects/nasym'), { recursive: true });

// _source/ (raw design exports, drafts) is intentionally NOT copied — never deployed

console.log(`Built ${pages.length} pages into ${outDir} (base=${base})`);

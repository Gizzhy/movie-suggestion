/**
 * Renders the social share image and the raster icons.
 *
 * These are the only generated binaries in the repo. They are generated and
 * committed rather than built on the fly because `output: 'export'` has no
 * runtime to build them at, and because the point of the share image is that
 * it is set in Bebas Neue and Inter — the site's own faces — which means
 * rendering it in a real browser with the real font files rather than
 * approximating it with whatever a PNG library has to hand.
 *
 * The font files are found by parsing the built CSS, so the hashed filenames
 * changing does not break this. Run `npm run build` first.
 *
 * The page is served over http from a throwaway server rather than handed to
 * the browser with setContent. A document with no origin cannot fetch a
 * font, so setContent silently gives you the card set in Times — which looks
 * close enough in a thumbnail to ship by mistake.
 *
 * Playwright is not a dependency of this project, on purpose. Install it for
 * as long as this takes and no longer:
 *
 *   npm i -D playwright@latest --no-save
 *   npx playwright install chromium
 *   node scripts/make-images.mjs
 *   npm uninstall playwright
 *
 * Outputs, all under src/app/ where Next picks them up by filename:
 *   opengraph-image.png  1200x630, also used as the Twitter card
 *   apple-icon.png       180x180, the iOS home-screen icon
 *   favicon.ico          32x32, for anything that still asks for /favicon.ico
 */

import { createServer } from 'node:http';
import { readFileSync, writeFileSync, readdirSync, rmSync } from 'node:fs';
import { extname, join, resolve } from 'node:path';
import { chromium } from 'playwright';

const ROOT = resolve(import.meta.dirname, '..');
const OUT = join(ROOT, 'out');
const APP = join(ROOT, 'src', 'app');

const SHELL = '#14110f';
const CREAM = '#f5efe3';
const MUTED = '#b8ae9e';
const AMBER = '#ffb22e';

/* ---------------------------------------------------------------- fonts */

/**
 * The latin woff2 for a family, as a file:// URL.
 *
 * next/font splits a family across many unicode ranges. The one wanted is the
 * plain latin subset, which is the rule whose range starts `U+??` — the basic
 * multilingual plane. Picking by that rather than by position means a
 * reordering of the CSS cannot silently hand back Cyrillic.
 */
function latinFont(css, family) {
  const rules = css.match(/@font-face\{[^}]*\}/g) ?? [];
  for (const rule of rules) {
    if (!rule.includes(`font-family:${family};`)) continue;
    if (!/unicode-range:U\+\?\?/.test(rule)) continue;
    const src = /src:url\(\.\.\/media\/([^)]+)\)/.exec(rule);
    if (src) return `/_next/static/media/${src[1]}`;
  }
  throw new Error(`no latin woff2 for ${family} — has \`npm run build\` run?`);
}

const cssDir = join(OUT, '_next', 'static', 'chunks');
const cssFile = readdirSync(cssDir).find((f) => f.endsWith('.css'));
if (!cssFile) throw new Error('no built CSS in out/ — run `npm run build`');
const css = readFileSync(join(cssDir, cssFile), 'utf8');

const bebas = latinFont(css, 'Bebas Neue');
const inter = latinFont(css, 'Inter');

/* The grain, lifted from globals.css so the card has the site's texture. */
const GRAIN =
  "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.82' numOctaves='3' stitchTiles='stitch'/%3E%3CfeColorMatrix type='saturate' values='0'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)'/%3E%3C/svg%3E\")";

const icon = readFileSync(join(APP, 'icon.svg'), 'utf8');

const shareHtml = `<!doctype html><html><head><meta charset="utf-8"><style>
  @font-face { font-family: Bebas; src: url('${bebas}') format('woff2'); }
  @font-face { font-family: Inter; src: url('${inter}') format('woff2'); font-weight: 100 900; }
  * { margin: 0; padding: 0; box-sizing: border-box; }
  body { width: 1200px; height: 630px; overflow: hidden; }
  .card {
    position: relative; isolation: isolate;
    width: 1200px; height: 630px; padding: 76px 80px;
    display: flex; flex-direction: column; justify-content: space-between;
    background-color: ${SHELL};
    background-image: radial-gradient(120% 70% at 50% -15%, rgb(255 178 46 / 0.14) 0%, rgb(255 178 46 / 0) 62%);
  }
  /* multiply, exactly as on the site: the grain may darken and nothing else. */
  .card::before {
    content: ''; position: absolute; inset: 0; z-index: 0;
    background-image: ${GRAIN}; background-size: 170px 170px;
    opacity: 0.26; mix-blend-mode: multiply; pointer-events: none;
  }
  .card > * { position: relative; z-index: 1; }
  .brand { display: flex; align-items: center; gap: 18px; }
  .brand svg { width: 52px; height: 52px; display: block; }
  .brand span {
    font-family: Inter; font-size: 19px; font-weight: 500;
    letter-spacing: 0.28em; text-transform: uppercase; color: ${AMBER};
  }
  h1 {
    font-family: Bebas; font-size: 150px; line-height: 0.86;
    letter-spacing: 0.01em; color: ${CREAM}; max-width: 15ch;
  }
  p { font-family: Inter; font-size: 27px; line-height: 1.5; color: ${MUTED}; max-width: 44ch; }
  .foot {
    display: flex; align-items: baseline; justify-content: space-between;
    border-top: 1px solid rgb(245 239 227 / 0.12); padding-top: 26px;
    font-family: Inter; font-size: 19px; color: ${MUTED};
  }
  .foot .url { letter-spacing: 0.12em; text-transform: uppercase; }
</style></head><body>
  <div class="card">
    <div class="brand">${icon.replace(/<!--[\s\S]*?-->/g, '')}<span>Movies Suggestion</span></div>
    <div>
      <h1>What to watch next</h1>
      <p style="margin-top: 26px">Name a few films you have seen. Nollywood, Hollywood, Bollywood, Korean and more.</p>
    </div>
    <div class="foot">
      <span>Worked out in your browser. No account, no tracking.</span>
      <span class="url">movie-suggestionss.netlify.app</span>
    </div>
  </div>
</body></html>`;

const iconHtml = (size) => `<!doctype html><html><head><meta charset="utf-8"><style>
  * { margin: 0; padding: 0; }
  body { width: ${size}px; height: ${size}px; overflow: hidden; }
  svg { width: ${size}px; height: ${size}px; display: block; }
</style></head><body>${icon}</body></html>`;

/* --------------------------------------------------------------- render */

const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css',
  '.js': 'text/javascript',
  '.woff2': 'font/woff2',
  '.svg': 'image/svg+xml',
};

/** Serves out/, plus whatever page is being rendered, at /__render. */
let pageHtml = '';
const server = createServer((req, res) => {
  const path = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  if (path === '/__render') {
    res.writeHead(200, { 'content-type': TYPES['.html'] });
    res.end(pageHtml);
    return;
  }
  try {
    const body = readFileSync(join(OUT, path));
    res.writeHead(200, {
      'content-type': TYPES[extname(path)] ?? 'application/octet-stream',
    });
    res.end(body);
  } catch {
    res.writeHead(404).end();
  }
});
await new Promise((ok) => server.listen(0, '127.0.0.1', ok));
const origin = `http://127.0.0.1:${server.address().port}`;

const browser = await chromium.launch();

async function shot(html, width, height, transparent = false) {
  pageHtml = html;
  const page = await browser.newPage({ viewport: { width, height } });
  await page.goto(`${origin}/__render`, { waitUntil: 'load' });
  // Without this the screenshot can beat the webfont and fall back to a
  // system serif, which is exactly the bug this whole arrangement is for.
  await page.evaluate(() => document.fonts.ready);
  const used = await page.evaluate(() =>
    [...document.fonts].map((f) => `${f.family}:${f.status}`),
  );
  const unloaded = used.filter((f) => !f.endsWith(':loaded'));
  if (used.length > 0 && unloaded.length > 0) {
    throw new Error(`font not loaded: ${unloaded.join(', ')}`);
  }
  const buffer = await page.screenshot({
    type: 'png',
    omitBackground: transparent,
  });
  await page.close();
  return buffer;
}

const share = await shot(shareHtml, 1200, 630);
writeFileSync(join(APP, 'opengraph-image.png'), share);
console.log(`opengraph-image.png  1200x630  ${(share.length / 1024).toFixed(1)} KB`);

const apple = await shot(iconHtml(180), 180, 180);
writeFileSync(join(APP, 'apple-icon.png'), apple);
console.log(`apple-icon.png       180x180   ${(apple.length / 1024).toFixed(1)} KB`);

/*
 * A .ico is a tiny header followed by whole image files. A single 32x32 PNG
 * inside one is understood by everything that still asks for /favicon.ico,
 * and is a great deal less code than encoding a BMP.
 */
// Transparent, so the PNG comes out RGBA. Next parses the .ico at build time
// to read its size and rejects an embedded PNG that is not RGBA — an opaque
// screenshot fails the build with "The PNG is not in RGBA format".
const png = await shot(iconHtml(32), 32, 32, true);
const header = Buffer.alloc(22);
header.writeUInt16LE(0, 0); // reserved
header.writeUInt16LE(1, 2); // type: icon
header.writeUInt16LE(1, 4); // one image
header.writeUInt8(32, 6); // width
header.writeUInt8(32, 7); // height
header.writeUInt8(0, 8); // palette size: none
header.writeUInt8(0, 9); // reserved
header.writeUInt16LE(1, 10); // colour planes
header.writeUInt16LE(32, 12); // bits per pixel
header.writeUInt32LE(png.length, 14);
header.writeUInt32LE(22, 18); // the image starts right after this header
const ico = Buffer.concat([header, png]);
writeFileSync(join(APP, 'favicon.ico'), ico);
console.log(`favicon.ico          32x32     ${(ico.length / 1024).toFixed(1)} KB`);

await browser.close();
server.close();

import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync, statSync} from 'node:fs';

const root = new URL('../', import.meta.url);
const read = file => readFileSync(new URL(file, root), 'utf8');
const base = 'https://loaitayem.github.io/forge-gamedev-tools/';
const itchBase = 'https://loaitayem.itch.io/';

const guides = [
  ['tilecraft-pbr-tile-editor', 'TileCraft PBR & Retro', 'tilecraft-pbr-retro', '9.99', /seamless PBR.*retro tiles/i],
  ['sprite-sheet-slicer-animation', 'SpriteSlicer & AnimForge', 'spriteslicer-animforge', '9.99', /slice a sprite sheet.*repack/i],
  ['pixel-font-and-palette-maker', 'PaletteForge & PixelFont Studio', 'paletteforge-pixelfont-studio', '9.99', /palettes.*bitmap fonts/i],
  ['autotile-map-editor', 'MapForge & AutoTile Studio', 'mapforge-autotile-studio', '9.99', /47-tile blob autotile maps/i],
  ['chiptune-sound-effect-maker', 'SFXForge & Chiptune Studio', 'sfxforge-chiptune-studio', '9.99', /chiptune game sound effects/i],
  ['particle-effect-editor', 'ParticleForge & VFX Sheet Studio', 'particleforge-vfx-studio', '9.99', /pixel-art particle VFX sprite sheets/i],
  ['dialogue-tree-editor', 'DialogForge & Quest Graph Studio', 'dialogforge-quest-studio', '9.99', /RPG dialogue trees/i],
  ['isometric-tile-editor', 'IsoForge & Isometric Tile/Building Studio', 'isoforge-isometric-studio', '12.99', /multi-level isometric maps/i],
];

const routes = ['', ...guides.map(([slug]) => slug + '/')];
const page = route => read(route + 'index.html');
const matches = (html, pattern) => [...html.matchAll(pattern)].map(m => m[1]);
const stripTags = text => text.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();

function one(html, pattern) {
  const hits = matches(html, pattern);
  assert.equal(hits.length, 1, String(pattern));
  return hits[0];
}

function checkPage(route, allowedExternal) {
  const html = page(route);
  assert.equal(one(html, /<link rel="canonical" href="([^"]+)">/g), base + route);
  assert.equal(one(html, /<link rel="stylesheet" href="([^"]+)">/g), (route ? '../' : './') + 'style.css');
  assert.equal(html.match(/<h1\b/gi)?.length, 1);

  const title = one(html, /<title>([^<]+)<\/title>/g);
  const description = one(html, /<meta name="description" content="([^"]+)">/g);
  assert.ok(title.trim() && title.length < 60, `title too long (${title.length}): ${title}`);
  assert.ok(description.trim() && description.length < 160, `description too long (${description.length}): ${description}`);

  const policy = one(html, /<meta http-equiv="Content-Security-Policy" content="([^"]+)">/g);
  for (const rule of ["default-src 'none'", "script-src 'none'", "connect-src 'none'", "style-src 'self'", "form-action 'none'", "object-src 'none'", "base-uri 'none'"]) {
    assert.ok(policy.split('; ').includes(rule), `missing CSP rule: ${rule}`);
  }

  // Only inert application/ld+json structured data is permitted on guide pages; zero scripts on root index.
  assert.equal((html.match(/<script\b/gi) || []).length, route ? 1 : 0);
  assert.doesNotMatch(
    html,
    /<(?:iframe|form|object|embed|base|style)\b|\s(?:on\w+|src|srcset|style|ping|action)\s*=|javascript:|\bAI\b/i,
    `forbidden markup, inline script, external request, or AI mention in ${route || 'index.html'}`
  );

  const hrefs = matches(html, /<a\b[^>]*\shref="([^"]+)"/gi);
  assert.equal(hrefs.length, (html.match(/<a\b/gi) || []).length);
  const externalHrefs = hrefs.filter(link => /^https?:\/\//i.test(link));
  assert.deepEqual(externalHrefs, allowedExternal);
  assert.equal((html.match(/\shref\s*=/gi) || []).length, hrefs.length + 2);

  for (const link of [...hrefs, ...matches(html, /<link\b[^>]*\shref="([^"]+)"/gi)]) {
    if (allowedExternal.includes(link)) continue;
    const url = new URL(link, base + route);
    assert.ok(url.href.startsWith(base), `unexpected origin for link: ${link}`);
    const file = url.pathname.slice(new URL(base).pathname.length) + (url.pathname.endsWith('/') ? 'index.html' : '');
    assert.ok(statSync(new URL(file, root)).isFile(), `missing target file for ${link} -> ${file}`);
    if (url.hash) {
      assert.ok(read(file).includes('id="' + url.hash.slice(1) + '"'), `missing anchor ${url.hash} in ${file}`);
    }
  }

  return {html, description, hrefs};
}

test('Hub index links to all eight guides with one local stylesheet and no external requests', () => {
  const {hrefs} = checkPage('', []);
  for (const route of routes.slice(1)) {
    assert.ok(hrefs.includes('./' + route), `missing link to ./${route}`);
  }
  assert.doesNotMatch(read('style.css'), /url\s*\(|@import/i);
});

for (const [slug, name, itchSlug, price, problem] of guides) {
  test(`${name}: H1, metadata, JSON-LD, 250+ words, itch.io link, CSP and local links`, () => {
    const itchUrl = itchBase + itchSlug;
    const {html, description} = checkPage(slug + '/', [itchUrl]);

    assert.match(one(html, /<h1>([^<]+)\?<\/h1>/g), problem);

    const data = JSON.parse(one(html, /<script type="application\/ld\+json">([\s\S]+?)<\/script>/g));
    assert.equal(data['@context'], 'https://schema.org');
    assert.equal(data['@type'], 'SoftwareApplication');
    assert.equal(data.name, name);
    assert.equal(data.description, description);
    assert.equal(data.url, itchUrl);
    assert.equal(data.offers['@type'], 'Offer');
    assert.equal(data.offers.price, price);
    assert.equal(data.offers.priceCurrency, 'USD');

    const intro = one(html, /<section class="intro">([\s\S]+?)<\/section>/g);
    const article = one(html, /<article\b[^>]*>([\s\S]+?)<\/article>/g);
    const paragraphProse = [
      ...matches(intro, /<p>([\s\S]+?)<\/p>/g),
      ...matches(article, /<p>([\s\S]+?)<\/p>/g),
    ].map(stripTags).join(' ');
    const words = paragraphProse.trim().split(/\s+/).length;
    assert.ok(words >= 250, `${slug}: expected >= 250 words of paragraph prose, got ${words}`);

    assert.ok(article.includes('$' + price), `${slug}: missing price $${price}`);
    assert.match(html, /<figure>[\s\S]+?<pre><code>[\s\S]+?<\/code><\/pre>/);
    assert.ok((article.match(/<li>/g) || []).length >= 8, `${slug}: expected workflow, formats and demo lists`);
    assert.match(html, new RegExp(`<a\\b[^>]*href="${itchUrl.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}"[^>]*rel="noreferrer"`));
  });
}

test('Unique titles, descriptions and explanatory paragraphs across all eight guides', () => {
  const seen = new Set();
  for (const route of routes.slice(1)) {
    const html = page(route);
    const items = [
      one(html, /<title>([^<]+)<\/title>/g),
      one(html, /<meta name="description" content="([^"]+)">/g),
      ...matches(html.split('<div class="more">')[0], /<p>([\s\S]+?)<\/p>/g).map(stripTags),
    ];
    for (const text of items) {
      assert.ok(!seen.has(text), `duplicate copy found: ${text}`);
      seen.add(text);
    }
  }
});

test('Sitemap lists all nine canonical routes and robots.txt points to it', () => {
  const urls = matches(read('sitemap.xml'), /<loc>([^<]+)<\/loc>/g);
  assert.deepEqual(urls.sort(), routes.map(route => base + route).sort());
  assert.equal(
    read('robots.txt').trim(),
    'User-agent: *\nAllow: /forge-gamedev-tools/\nSitemap: https://loaitayem.github.io/forge-gamedev-tools/sitemap.xml'
  );
});

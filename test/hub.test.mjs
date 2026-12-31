/* (c) 2026 FABROQ LLC. Terms of use: https://loaitayem.github.io/fabroq-free-tools/terms/ */
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync, statSync, readdirSync, existsSync} from 'node:fs';
import {createHash} from 'node:crypto';

const root = new URL('../', import.meta.url);
const read = file => readFileSync(new URL(file, root), 'utf8');
const base = 'https://loaitayem.github.io/forge-gamedev-tools/';
const itchBase = 'https://loaitayem.itch.io/';
const bundleUrls = [
  'https://itch.io/s/236095/3-tool-indie-pixel-art-studio-bundle',
  'https://itch.io/s/236681/5-tool-indie-game-dev-studio-bundle',
];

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

// LoopForge has its demo on our own site and is no longer offered for sale; its page plays five songs.
const musicRoute = 'looping-game-music-maker/';
const musicDemo = 'https://loaitayem.github.io/fabroq-free-tools/loopforge/';
const songs = [['overworld', 144], ['boss_battle', 172], ['dungeon', 84], ['village', 100], ['shop', 126]];

const routes = ['', ...guides.map(([slug]) => slug + '/'), musicRoute];
const page = route => read(route + 'index.html');
const matches = (html, pattern) => [...html.matchAll(pattern)].map(m => m[1]);
const stripTags = text => text.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
const tileRoute = 'tilecraft-pbr-tile-editor/';
const moss = 'assets/02-tiled-3x3.png';
const panel = 'assets/03-pbr-sheet.png';
const previews = new Map([
  ['', ['./' + moss]],
  [tileRoute, ['../' + moss, '../' + panel]],
]);

function one(html, pattern) {
  const hits = matches(html, pattern);
  assert.equal(hits.length, 1, String(pattern));
  return hits[0];
}

// Every page ends with the owner line and the link to the terms of use; the hub also shows the Fabroq logo.
const terms = 'https://loaitayem.github.io/fabroq-free-tools/terms/';
const ownerLine = `<span>© 2026 FABROQ LLC. <a href="${terms}">Terms of use</a></span></footer>`;
const logo = '<a href="https://fabroq.com" rel="noopener"><img src="./fabroq-logo.png" alt="Fabroq" width="28" height="28" align="middle"></a>';

function checkPage(route, ownExternal) {
  const html = page(route);
  assert.equal(html.split(ownerLine).length, 2, `owner line in ${route || 'index.html'}`);
  assert.equal(html.split(logo).length, route ? 1 : 2, `logo in ${route || 'index.html'}`);
  const allowedExternal = [...ownExternal, ...(route ? [] : ['https://fabroq.com']), terms];
  assert.equal(one(html, /<link rel="canonical" href="([^"]+)">/g), base + route);
  assert.equal(one(html, /<link rel="stylesheet" href="([^"]+)">/g), (route ? '../' : './') + 'style.css');
  assert.equal(html.match(/<h1\b/gi)?.length, 1);

  const title = one(html, /<title>([^<]+)<\/title>/g);
  const description = one(html, /<meta name="description" content="([^"]+)">/g);
  assert.ok(title.trim() && title.length < 60, `title too long (${title.length}): ${title}`);
  assert.ok(description.trim() && description.length < 160, `description too long (${description.length}): ${description}`);

  const policy = one(html, /<meta http-equiv="Content-Security-Policy" content="([^"]+)">/g);
  for (const rule of ["default-src 'none'", "script-src 'none'", "connect-src 'none'", "style-src 'self'", "img-src 'self'", "form-action 'none'", "object-src 'none'", "base-uri 'none'"]) {
    assert.ok(policy.split('; ').includes(rule), `missing CSP rule: ${rule}`);
  }

  // Only inert application/ld+json structured data is permitted on guide pages; zero scripts on root index.
  assert.equal((html.match(/<script\b/gi) || []).length, route ? 1 : 0);
  // Exempt only the expected local screenshots with fixed dimensions and non-empty alt text.
  const image = /<img src="([^"]+)" width="1200" height="760" alt="[^"<>\s][^"<>]*">/g;
  assert.deepEqual(matches(html, image), previews.get(route) ?? []);
  // Exempt only the five songs of the music page, each a local file.
  const player = /<audio controls loop preload="(?:none|metadata)" src="\.\/([a-z_]+)\.wav" aria-label="[^"<>]+"><\/audio>/g;
  assert.deepEqual(matches(html, player), route === musicRoute ? songs.map(([id]) => id) : []);
  assert.equal(policy.split('; ').includes("media-src 'self'"), route === musicRoute, 'only the music page may play sound');
  const remaining = html.replace(image, '').replace(player, '').replace(logo, '');
  assert.doesNotMatch(remaining, /<(?:audio|video|source)\b/i);
  assert.doesNotMatch(remaining, /<img\b/i);
  assert.doesNotMatch(
    remaining,
    /<(?:iframe|form|object|embed|base|style)\b|\s(?:on\w+|src|srcset|style|ping|action)\s*=|javascript:|\bAI\b/i,
    `forbidden markup, inline script, external request, or AI mention in ${route || 'index.html'}`
  );

  const hrefs = matches(html, /<a\b[^>]*\shref="([^"]+)"/gi);
  assert.equal(hrefs.length, (html.match(/<a\b/gi) || []).length);
  const externalHrefs = hrefs.filter(link => /^https?:\/\//i.test(link));
  assert.deepEqual(externalHrefs, allowedExternal);
  assert.equal((html.match(/\shref\s*=/gi) || []).length, hrefs.length + (html.match(/<link\b/gi) || []).length);
  assert.ok(matches(html, /<link rel="([^"]+)"/g).every(rel => ['canonical', 'stylesheet', 'icon'].includes(rel)));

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
  const {hrefs} = checkPage('', bundleUrls);
  for (const route of routes.slice(1)) {
    assert.ok(page(route).includes('href="../#offline"'), 'missing pricing link on ' + route);
    assert.ok(hrefs.includes('./' + route), `missing link to ./${route}`);
  }
  assert.doesNotMatch(read('style.css'), /url\s*\(|@import/i);
});

// The sums of the files with our name inside them (commit 62112c5); the picture data is the same as in the first ones (5a43078).
test('Both screenshots match the original full-edition PNGs', () => {
  for (const [path, hash] of [
    [moss, 'e2cc598a0060e7c2dc2074a8efb8a115ef68f8d25505c224436a579d76279ee8'],
    [panel, '090a7b74799b7af989e7d4d853291e065a40e0d10e5c0c70d7e0198a9cde3f49'],
  ]) {
    const png = readFileSync(new URL(path, root));
    assert.equal(png.readUInt32BE(16), 1200);
    assert.equal(png.readUInt32BE(20), 760);
    assert.equal(createHash('sha256').update(png).digest('hex'), hash, path);
  }
});

test('Hub shows Mossy Stone before the CLI and consistently names the tool library', () => {
  const hub = page('');
  const hero = one(hub, /<section class="hero">([\s\S]+?)<\/section>/g);
  assert.match(hero, /<a href="\.\/tilecraft-pbr-tile-editor\/">\s*<img [^>]*alt="[^"]*Mossy Stone/);
  assert.deepEqual(matches(hub, /<a [^>]*href="(?:\.\/)?#library">([^<]+)<\/a>/g), ['All eight tools', 'All eight tools ↓']);
  assert.ok(hub.indexOf('node cli/tilecraft.mjs') > hub.indexOf('id="library"'));
});

test('TileCraft distinguishes the free demo and shows two full-size sample links before the workflow', () => {
  const guide = page(tileRoute);
  const intro = one(guide, /<section class="intro">([\s\S]+?)<\/section>/g);
  assert.match(intro, /free in your browser.*full offline edition.*\$9\.99/);
  assert.ok(intro.includes(itchBase + 'tilecraft-pbr-retro'));
  const section = one(guide.split('<pre>')[0], /<section class="samples">([\s\S]+?)<\/section>/g);
  assert.match(section, /full edition/);
  const figures = matches(section, /<figure class="sample">([\s\S]+?)<\/figure>/g);
  assert.equal(figures.length, 2);
  for (const [i, figure] of figures.entries()) {
    const link = one(figure, /<a href="([^"]+)">\s*<img /g);
    assert.equal(link, previews.get(tileRoute)[i]);
    assert.equal(one(figure, /<img src="([^"]+)"/g), link);
    assert.match(one(figure, /alt="([^"]+)"/g), i ? /Sci-Fi Panel.*normal.*ORM/ : /Mossy Stone.*3 × 3.*seam/);
    assert.match(figure, /View full size<\/span>\s*<\/a>/);
    assert.match(one(figure, /<figcaption>([^<]+)<\/figcaption>/g), i ? /albedo.*normal/ : /grid.*seam/);
  }
});

const pricing = () => one(page(''), /<section id="offline"[^>]*>([\s\S]+?)<\/section>/g);
const dollars = cents => '$' + (cents / 100).toFixed(2);
const single = 999, trioPrice = 2499, fivePrice = 3499;

test('Pricing lists exact bundle contents, links, prices and savings', () => {
  const section = pricing();
  const list = one(section, /<ul class="grid offers">([\s\S]+?)<\/ul>/g);
  const offers = matches(list, /<li>([\s\S]+?)<\/li>/g);
  const trio = ['TileCraft', 'SpriteSlicer', 'PaletteForge'];
  const five = [...trio, 'SFXForge', 'MapForge'];
  const contents = [trio, five];
  assert.equal(offers.length, 2);
  for (const [i, offer] of offers.entries()) {
    const price = [trioPrice, fivePrice][i];
    assert.equal(one(offer, /<a href="([^"]+)" rel="noreferrer">/g), bundleUrls[i]);
    assert.ok(one(offer, /<a [^>]*>([^<]+)<\/a>/g).endsWith(dollars(price)));
    assert.deepEqual(one(offer, /<p>([^<]+)<\/p>/g).split(/, | and /), contents[i]);
    assert.equal(one(offer, /<strong>Save ([^<]+)<\/strong>/g), dollars(contents[i].length * single - price));
  }
  assert.match(section, /ParticleForge, DialogForge and IsoForge are sold separately/);
  assert.match(section, /Confirm current prices on itch\.io/);
  assert.deepEqual(matches(page(''), /<span class="price">\$([\d.]+)/g), guides.map(guide => guide[3]));
});

test('Buying advice covers singles, mixed trios and both four-tool cases', () => {
  const choices = one(pricing(), /<ul class="choices">([\s\S]+?)<\/ul>/g);
  const rows = matches(choices, /<li>([\s\S]+?)<\/li>/g).map(stripTags);
  const totals = [[single, 2 * single], [3 * single], [trioPrice + single, fivePrice, 4 * single], [fivePrice]];
  assert.deepEqual(rows.map(row => row.match(/\$\d+\.\d{2}/g)), totals.map(group => group.map(dollars)));
  assert.match(rows[0], /^One or two\. Buy individually/);
  assert.match(rows[1], /^Three\..*trio if it matches.*any other three, buy separately/);
  assert.match(rows[2], /^Four\..*trio plus either SFXForge or MapForge.*one cent less.*any other four, the five-tool bundle/);
  assert.match(rows[3], /^All five\..*five-tool bundle/);
  assert.equal(fivePrice - (trioPrice + single), 1);
  assert.ok(fivePrice < 4 * single && fivePrice < trioPrice + 2 * single);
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

test('LoopForge: songs before everything else, no offer left, metadata and local links', () => {
  const {html, description} = checkPage(musicRoute, [musicDemo]);
  assert.equal(one(html, /<h1>(.+?)<\/h1>/g), 'How do I make looping <span class="keep">8-bit</span> music for my game?');
  const data = JSON.parse(one(html, /<script type="application\/ld\+json">([\s\S]+?)<\/script>/g));
  assert.equal(data['@type'], 'SoftwareApplication');
  assert.equal(data.description, description);
  assert.equal(data.url, musicDemo);
  assert.equal(data.offers, undefined);
  assert.doesNotMatch(html, /\$\d|buy\.polar\.sh/);
  assert.doesNotMatch(one(page(''), /<strong>Hear five retro game loops[^<]*<\/strong><span class="price">([^<]+)<\/span>/g), /\$/);
  // The visitor meets sound first, then the demo.
  const order = ['<audio', musicDemo + '">'].map(part => html.indexOf(part, html.indexOf('<h1>')));
  assert.ok(order[0] > 0 && order[0] < order[1], String(order));
  const intro = one(html, /<section class="intro">([\s\S]+?)<\/section>/g);
  const article = one(html, /<article\b[^>]*>([\s\S]+?)<\/article>/g);
  const words = [...matches(intro, /<p>([\s\S]+?)<\/p>/g), ...matches(article, /<p>([\s\S]+?)<\/p>/g)].map(stripTags).join(' ').split(/\s+/).length;
  assert.ok(words >= 250, `expected >= 250 words of paragraph prose, got ${words}`);
  assert.match(article, /It does not save files/);
  assert.ok(page('').includes('href="./' + musicRoute + '"'));
});

test('The five songs are whole WAV files whose end meets their beginning', () => {
  for (const [id, bpm] of songs) {
    const wav = readFileSync(new URL(musicRoute + id + '.wav', root));
    assert.equal(wav.toString('latin1', 0, 4) + wav.toString('latin1', 8, 12), 'RIFFWAVE', id);
    assert.equal(wav.readUInt32LE(4) + 8, wav.length, id);
    assert.deepEqual([wav.readUInt16LE(20), wav.readUInt16LE(22), wav.readUInt32LE(24), wav.readUInt16LE(34)], [1, 1, 22050, 16], id);
    const at = wav.indexOf('data', 12, 'latin1'), bytes = wav.readUInt32LE(at + 4), first = at + 8;
    assert.equal(first + bytes, wav.length, id);
    const bars = bytes / 2 / 22050 / (240 / bpm);
    assert.ok(Math.abs(bars - Math.round(bars)) < 0.001 && bars >= 1, `${id}: ${bars} bars`);
    assert.ok(Math.abs(wav.readInt16LE(first) - wav.readInt16LE(first + bytes - 2)) < 200, `${id}: the loop would click`);
    assert.ok(page(musicRoute).includes(`${bpm} BPM`), id);
  }
});

test('Unique titles, descriptions and explanatory paragraphs across all nine guides', () => {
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

test('Every page has the site icon', () => {
  for (const route of ['', ...readdirSync(root, { withFileTypes: true }).filter(d => d.isDirectory() && existsSync(new URL(d.name + '/index.html', root))).map(d => d.name + '/')]) assert.match(page(route), /<link rel="icon" type="image\/png" href="\.{1,2}\/fabroq-logo\.png">/, route);
});

// Judged basic or fair on December 29, 2026: the addresses and demos keep working, search engines leave the pages out.
// A page may only come back into search with the mark "impressive" of somebody who did not make it.
test('The whole site rests outside of search', () => {
  for (const route of [...routes, 'sprite-sheet-fixer/']) assert.equal(matches(page(route), /<meta name="robots" content="([^"]+)">/g).join(), 'noindex', route || 'index.html');
  for (const route of routes) assert.doesNotMatch(page(route), /sprite-sheet-fixer/, 'no page of ours leads there while it rests');
  assert.equal(existsSync(new URL('sitemap.xml', root)), false);
  // The pages stay open to search engines, or they could never read the word "noindex".
  assert.equal(read('robots.txt').trim(), 'User-agent: *\nAllow: /forge-gamedev-tools/');
});

test('Both TileCraft examples can be copied as complete commands', () => {
  for (const [route, source] of [['', './raw_textures/brick.png'], [tileRoute, './raw_textures']]) {
    const example = one(page(route), /<pre><code>(node cli\/tilecraft\.mjs[^<]*)<\/code><\/pre>/g);
    const parts = example.split(/\s+/).filter(word => word !== '\\');
    assert.deepEqual(parts.slice(0,6), ['node', 'cli/tilecraft.mjs', '--in', source, '--out', './materials']);
    assert.equal(parts[parts.indexOf('--seamless') + 1], '0.25');
    assert.equal(parts[parts.indexOf('--engine') + 1], 'both');
    assert.equal(parts[parts.indexOf('--retro') + 1], 'pico8');
  }
});

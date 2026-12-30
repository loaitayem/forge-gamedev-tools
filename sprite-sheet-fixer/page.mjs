/* (c) 2026 FABROQ LLC. Terms of use: https://loaitayem.github.io/fabroq-free-tools/terms/ */
import { findFrames, anchors, layOut, draw, wander, godotScene, zip, carry, guessGrid, MAX_SIDE, MAX_PIXELS, TOO_LARGE } from './fix.mjs';
const $ = (id) => document.getElementById(id), many = (n, one, more = one + 's') => `${n} ${n === 1 ? one : more}`;
let img = null, name = 'sprite-sheet', example = false, found = null, at = null, plan = null, out = null, was = null, skip = new Set(), nudge = {}, picked = -1, view = null, drag = null, letGo = null, last = null, owed = 0, edits = {}, lost = [], grid = { cols: 0, rows: 0 }, trial = null, hint = null, past = [], now = null, wait = 0, tick = 0, opening = false, playing = !matchMedia('(prefers-reduced-motion: reduce)').matches, turn = 0;
const say = (text, bad = false) => { $('say').textContent = text; $('say').classList.toggle('bad', bad); };
const canvasOf = (p) => { const c = document.createElement('canvas'); c.width = p.width; c.height = p.height; c.getContext('2d').putImageData(new ImageData(p.data, p.width, p.height), 0, 0); return c; };
const num = (id, top) => Math.max(0, Math.min(top, Math.floor(Number($(id).value) || 0)));

/** The columns and rows in the two boxes. They count only after “Use this grid”; until then the page shows what they would do. */
const asked = () => { let cols = num('cols', 64), rows = num('rows', 64); if (cols || rows) { cols ||= 1; rows ||= 1; } return { cols, rows }; };
const word = (g) => (g.cols ? g.cols + ' × ' + g.rows : ''), look = (g) => findFrames(img, { ...g, strength: num('strength', 90), gaps: $('gaps').checked, keep: $('keep').checked });
const mine = () => (found ? { frames: found.frames, back: found.back, skip, nudge, picked, on: view ? view.index : -1 } : null), list = (l, one) => `${l.length === 1 ? one : one + 's'} ${l.length > 1 ? l.slice(0, -1).join(', ') + ' and ' + l.at(-1) : l[0]}`;

/** From the picture to the repaired sheet. find: look for the frames again; otherwise only their places change. */
function work(find) {
  if (!img) return; find ||= !found; // after a sheet that was too large the frames are looked for again
  let on = -1;
  try {
    if (find) { const last = mine(); if (last) edits.last = last; found = look(grid); ({ skip, nudge, picked, on, lost } = carry(edits, found.frames, word(grid), found.back)); }
    finish(find); if (find) stand(picked >= 0 && !skip.has(picked) ? picked : on);
  } catch (e) { const last = mine(); if (last) edits.last = find ? { ...last, on } : last; found = plan = out = null; show(); say(e instanceof RangeError ? TOO_LARGE : 'This picture could not be worked on. Please try another one.', true); }
  note(); if (find) preview();
}
/** The picture stays on the drawing that was in it, also when its number has changed. */
function stand(i) { if (!found?.frames[i]) return; $('row').value = found.frames[i].row; const n = shown().findIndex((c) => c.index === i); if (n >= 0) tick = n; paint(); }
function finish(find) {
  hint = null;
  if (!found.frames.length) { const gone = found.pale ? ` Clearing the background also removed ${many(found.pale, 'pixel')} that ${found.pale === 1 ? 'was' : 'were'} very faint or close to the background colour.` : ''; found = plan = out = null; show(); return say('We couldn’t find any frames.' + gone + ' A transparent or solid-colour background works best. Try adjusting the Background slider, or enter the number of columns and rows.', true); }
  at = anchors(found.frames, { hold: $('hold').value, height: $('height').value }); place();
  const far = wander(found, at, img), px = Math.max(far.x, $('height').value === 'keep' ? 0 : far.y), all = found.frames.length, drawn = found.frames.flatMap((f, i) => (f.blank ? [] : [i + 1])), n = drawn.length, blank = found.frames.filter((f, i) => f.blank && !skip.has(i)).length;
  const start = example ? 'This is a sample sheet. ' : '', notes = [], odd = at.flatMap((a, i) => (a.unsure ? [i + 1] : [])), told = lost.filter(Boolean);
  if (find && lost.length) notes.push((told.length ? `We couldn’t match ${list(told, 'frame')} to ${told.length === 1 ? 'a drawing' : 'drawings'}, so we undid your changes to ${told.length === 1 ? 'it' : 'them'}.` : 'We undid a change to a frame that was hidden.') + ' Choose “Undo” to go back.');
  if (found.cut) notes.push(`${many(found.cut, 'dividing line cuts', 'dividing lines cut')} through a drawing. Please check the number of columns and rows.`);
  if (odd.length) notes.push(`Check the alignment of ${odd.length === 1 ? 'frame' : 'frames'} ${odd.join(', ')} below.`);
  if (found.joined.length) notes.push(`We grouped separate pieces of artwork within ${found.joined.length === 1 ? 'frame' : 'frames'} ${found.joined.join(', ')}. If any of those pieces should be its own frame, enter the number of columns and rows.`);
  hint = guessGrid(found, img); if (found.wide.length) notes.push(`There is a wide gap before ${list(found.wide, 'frame')}. If a cell is empty there on purpose, ${hint ? `a grid of ${word(hint)} keeps it` : 'enter the number of columns and rows to keep it'}.`);
  if (blank) notes.push(`${many(blank, 'empty cell')} ${blank === 1 ? 'is' : 'are'} kept, and your character disappears for one frame ${blank === 1 ? 'there' : 'in each'}. To hold a pose, repeat the drawing in that cell. To remove ${blank === 1 ? 'the cell' : 'a cell'}, select it below and choose “Leave this frame out”.`);
  if (found.pale) notes.push(`We also removed ${many(found.pale, 'pixel')} that ${found.pale === 1 ? 'was' : 'were'} very faint or close to the background colour. If part of the sprite is missing, move the Background slider left or turn on “keep the background”.`);
  if (found.lost) notes.push(`${many(found.lost, 'pixel')} of your picture ${found.lost === 1 ? 'is' : 'are'} not in the new sheet.`);
  if (found.specks) notes.push(`We left out ${many(found.specks, 'small shape')}. If a frame is missing, enter the number of columns and rows.`);
  if (found.cleared) notes.push(found.noisy ? 'The background was cleared. It is not one even colour, so pale details at the outer edge of a drawing may be gone too. If something is missing, move the Background slider left or turn on “keep the background”.' : 'The background was cleared.');
  const count = all === n ? `${many(n, 'frame')} found` : `${many(all, 'frame')} found: ${many(n, 'drawing')} and ${many(all - n, 'empty cell')}`;
  say(start + (all === 1 ? 'We found only one frame. If you expected more, enter the number of columns and rows below. A transparent or solid-colour background works best.' : n === 1 ? `${count}. Your character appears only in frame ${drawn[0]}.` : px > 0 ? `${count}. We estimate the drawings are off by up to ${many(px, 'pixel')}. Compare the original with the lined-up version before you save.` : `${count}, and the drawings seem to be in line already.`)
    + notes.map((t) => ' ' + t).join(''), all === 1 || found.cut > 0 || found.lost > 0 || found.pale > 0 || odd.length > 0 || found.joined.length > 0 || (find && lost.length > 0));
}

/** Undo: every change to the grid, a setting or a frame is one step back. now: the state after the latest change. */
const LOOKS = ['strength', 'gaps', 'keep'], PLACES = ['hold', 'height', 'pad'], read = (id) => ($(id).type === 'checkbox' ? $(id).checked : $(id).value);
const same = (a, b) => JSON.stringify([a.grid, a.set, [...a.skip].sort(), Object.entries(a.nudge).filter(([, n]) => n[0] || n[1])]) === JSON.stringify([b.grid, b.set, [...b.skip].sort(), Object.entries(b.nudge).filter(([, n]) => n[0] || n[1])]);
function note(fresh = false) {
  const s = { grid: { ...grid }, set: Object.fromEntries([...LOOKS, ...PLACES].map((id) => [id, read(id)])), skip: new Set(skip), nudge: structuredClone(nudge), picked, cells: new Map(edits.cells), pick: edits.pick, last: found ? null : edits.last, own: edits.grid, off: edits.off }; // last: edits that wait while no frame is found, shared by those steps and not copied; own: the grid they were made in
  if (fresh) past = []; else if (now && !same(now, s)) { past.push(now); if (past.length > 100) past.shift(); } now = s; $('undo').disabled = !past.length || opening; if (trial) tell();
}
function undo() {
  const s = past.pop(); if (!s || opening) return; letGo?.();
  for (const [id, v] of Object.entries(s.set)) if ($(id).type === 'checkbox') $(id).checked = v; else $(id).value = v;
  grid = { ...s.grid }; $('cols').value = grid.cols || ''; $('rows').value = grid.rows || ''; lost = []; edits = { grid: s.own, off: s.off, cells: new Map(s.cells), pick: s.pick, last: s.last }; now = null; trial = null;
  try { found = look(grid); skip = new Set(s.skip); nudge = structuredClone(s.nudge); picked = s.picked; finish(true); if (found) $('say').textContent = 'The last change was undone. ' + $('say').textContent; } catch { const last = mine(); if (last) edits.last = last; found = plan = out = null; show(); say(TOO_LARGE, true); }
  note(); preview(); if (found && picked >= 0 && !skip.has(picked)) goTo(picked);
}

/** The sheet as it was given, with the frames the page works with, or with the grid in the two boxes before it is used. */
function preview() {
  clearTimeout(wait); trial = null; const c = $('map'), g = asked(), open = !!img && word(g) !== word(grid), box = $('mapsay'); $('use').disabled = !open || opening; $('use').textContent = open && !g.cols ? 'Find the frames automatically' : 'Use this grid';
  $('try').hidden = !hint || word(g) === word(hint); if (!$('try').hidden) $('try').textContent = `Show the ${word(hint)} grid`;
  if (!img || opening) { c.hidden = true; box.textContent = ''; return; }
  if (open) trial = { grid: g, found: look(g) };
  const f = open ? trial.found : found, z = Math.min(Math.min(960, c.parentElement?.clientWidth || 960) / img.width, 420 / img.height), k = z >= 1 ? Math.min(6, Math.floor(z)) : z, W = Math.max(1, Math.round(img.width * k)), H = Math.max(1, Math.round(img.height * k)); c.hidden = false; c.width = W; c.height = H; c.style.maxWidth = W + 'px';
  const q = c.getContext('2d'); q.imageSmoothingEnabled = k < 1; q.drawImage(was, 0, 0, W, H); if (!f) { box.textContent = 'No frames found yet.'; return; }
  const cut = f.cuts, line = (x0, y0, x1, y1, bad) => { q.lineWidth = bad ? 5 : 3; q.setLineDash([]); q.strokeStyle = '#0e1218'; q.beginPath(); q.moveTo(x0, y0); q.lineTo(x1, y1); q.stroke(); q.lineWidth = bad ? 3 : 1; q.setLineDash(bad ? [9, 5] : []); q.strokeStyle = bad ? '#f6c27a' : '#7ce6c3'; q.stroke(); q.setLineDash([]); };
  if (g.cols && f.cols === g.cols) { for (let i = 0; i <= g.cols; i++) { const x = Math.round(i * img.width / g.cols); line(x * k, 0, x * k, H, cut.x.includes(x)); } for (let i = 0; i <= g.rows; i++) { const y = Math.round(i * img.height / g.rows); line(0, y * k, W, y * k, cut.y.includes(y)); } }
  f.frames.forEach((r, i) => {
    const [x0, y0, x1, y1] = r.cell || [r.x, r.y, r.x + r.width, r.y + r.height];
    if (!r.cell) { line(x0 * k, y0 * k, x1 * k, y0 * k); line(x1 * k, y0 * k, x1 * k, y1 * k); line(x1 * k, y1 * k, x0 * k, y1 * k); line(x0 * k, y1 * k, x0 * k, y0 * k); }
    if (r.blank) { const e = Math.min(6, (x1 - x0) * k / 4, (y1 - y0) * k / 4); line(x0 * k + e, y0 * k + e, x1 * k - e, y1 * k - e); line(x1 * k - e, y0 * k + e, x0 * k + e, y1 * k - e); }
    if ((x1 - x0) * k >= 22 && (y1 - y0) * k >= 22) { q.font = '600 13px system-ui, sans-serif'; q.textBaseline = 'top'; const t = String(i + 1); q.fillStyle = '#0e1218'; q.fillRect(x0 * k + 2, y0 * k + 2, q.measureText(t).width + 8, 17); q.fillStyle = '#eef2f7'; q.fillText(t, x0 * k + 6, y0 * k + 4); }
  });
  if (open) return tell(); box.textContent = grid.cols ? `This grid is in use: ${many(grid.cols, 'column')} and ${many(grid.rows, 'row')}.` : 'The boxes show the frames the page found by itself. Enter columns and rows to see a grid here before you use it.';
}
/** What the grid on show means, and what it would do to the frames a person changed, as they are now. */
function tell() {
  const { grid: g, found: f } = trial, box = $('mapsay'), last = mine() || edits.last; trial.lost = last ? carry({ ...edits, cells: new Map(edits.cells), last }, f.frames, word(g), f.back).lost : null;
  if (!g.cols) { box.textContent = `Without a grid the page finds ${many(f.frames.length, 'frame')}, as shown.${harm(g)} Nothing changes until you choose “Find the frames automatically”.`; return; }
  const w = img.width / g.cols, h = img.height / g.rows, blanks = f.frames.filter((r) => r.blank).length, short = (v) => String(Math.round(v * 10) / 10);
  box.textContent = `${many(g.cols, 'column')} and ${many(g.rows, 'row')}: each cell is ${short(w)} × ${short(h)} pixels.${w % 1 || h % 1 ? ' Cells are usually whole pixels, so please check the numbers.' : ''}${blanks ? ` ${many(blanks, 'empty cell')}, marked with a cross, ${blanks === 1 ? 'stays' : 'stay'} in the animation.` : ''}${f.cut ? ` ${many(f.cut, 'line cuts', 'lines cut')} through a drawing, shown as ${f.cut === 1 ? 'a dashed line' : 'dashed lines'}.` : ''}${harm(g)} Choose “Use this grid” or press Enter to apply it.`;
}
/** What the grid on show would do to the changes a person made to single frames. */
function harm(g) { const l = trial?.lost, any = [...skip].length || Object.values(nudge).some((n) => n[0] || n[1]) || edits.cells?.size || edits.off?.length; if (!l || (!any && !l.length)) return ''; const told = l.filter(Boolean); return !l.length ? g.cols ? ' This grid keeps your frame edits.' : ' Your frame edits stay.' : told.length ? ` It would undo your changes to ${list(told, 'frame')}.` : ' It would undo a change to a frame that is hidden now.'; }
/** A grid that would undo changes is shown with its warning first, however quickly it is asked for; the next press uses it. */
function useGrid() { if (!img || opening) return; const g = asked(); $('cols').value = g.cols || ''; $('rows').value = g.rows || ''; if (word(g) === word(grid)) return preview(); if (!trial || word(trial.grid) !== word(g)) { preview(); if (trial?.lost?.length) return; } grid = g; work(true); }
function place() {
  plan = layOut(found, at, { pad: num('pad', 64), skip, nudge }); out = plan ? canvasOf(draw(found, plan)) : null; show();
}
function show() {
  $('save').disabled = $('godot').disabled = !out || opening; $('one').hidden = picked < 0 || !found; const box = $('sheet'); box.replaceChildren();
  if (!found) { $('facts').textContent = $('engine').textContent = ''; $('whichrow').hidden = true; paint(); return; }
  const rowsIn = [...new Set(found.frames.map((f) => f.row))], old = $('row').value; $('whichrow').hidden = rowsIn.length < 2; $('row').replaceChildren(...rowsIn.map((r, i) => new Option('row ' + (i + 1), r))); if (rowsIn.includes(Number(old)) && old !== '') $('row').value = old;
  $('facts').textContent = plan ? `${many(plan.cols, 'column')}, ${many(plan.rows, 'row')}. Each cell is ${plan.cw} × ${plan.ch} pixels; the whole sheet is ${out.width} × ${out.height} pixels. ${plan.cells.length < plan.cols * plan.rows ? 'Shorter rows end with empty cells. ' : ''}Select a frame to adjust its position or leave it out.` : 'All frames are left out. Select a frame, then choose “Bring this frame back”.';
  $('engine').textContent = plan ? `In Godot: Hframes ${plan.cols}, Vframes ${plan.rows}.${plan.rows > 1 ? ' In the saved scene, each row becomes an animation. The first row plays on start.' : ''}` : '';
  box.style.gridTemplateColumns = `repeat(${Math.max(...found.frames.map((f) => f.col)) + 1}, minmax(2.75rem, ${Math.min(180, plan ? plan.cw * 2 : 90)}px))`;
  const cellOf = new Map((plan ? plan.cells : []).map((c) => [c.index, c]));
  found.frames.forEach((f, i) => {
    const b = document.createElement('button'), c = cellOf.get(i); b.type = 'button'; b.dataset.i = i; b.setAttribute('aria-pressed', String(i === picked)); b.setAttribute('aria-label', `Frame ${i + 1}${f.blank ? ', empty' : ''}${c ? '' : ', left out'}`); b.style.gridRow = rowsIn.indexOf(f.row) + 1; b.style.gridColumn = f.col + 1; b.classList.toggle('gone', !c);
    const v = document.createElement('canvas'); v.width = c ? plan.cw : f.width; v.height = c ? plan.ch : f.height; if (c) v.getContext('2d').drawImage(out, c.col * plan.cw, c.row * plan.ch, plan.cw, plan.ch, 0, 0, plan.cw, plan.ch); else v.getContext('2d').drawImage(canvasOf(f), 0, 0); b.append(v); box.append(b);
  });
  if (picked >= 0) { $('onename').textContent = `Frame ${picked + 1}`; $('out').textContent = skip.has(picked) ? 'Bring this frame back' : 'Leave this frame out'; for (const m of document.querySelectorAll('[data-move]')) m.disabled = skip.has(picked) || !!found.frames[picked].blank; }
  paint();
}
/** Both animations, at the same size: what an engine shows when it cuts the old sheet into equal cells, and the new sheet.
 *  While it stands still, the new one also shows the frame before it, faintly, and the line on which the feet stand. */
function paint() {
  const a = $('before').getContext('2d'), b = $('after').getContext('2d'); for (const g of [a, b]) { g.imageSmoothingEnabled = false; g.clearRect(0, 0, g.canvas.width, g.canvas.height); }
  $('after').classList.toggle('still', !playing && !!plan); view = null; const cells = shown(); if (!cells.length) return;
  const at = ((tick % cells.length) + cells.length) % cells.length, c = cells[at], f = found.frames[c.index], ow = img.width / found.cols, oh = img.height / found.rows, W = a.canvas.width, H = a.canvas.height, z = Math.min(W / Math.max(ow, plan.cw), H / Math.max(oh, plan.ch)), s = z >= 1 ? Math.floor(z) : z;
  const put = (g, src, x, y, w, h, dx = 0, dy = 0) => g.drawImage(src, x, y, w, h, Math.round((W - w * s) / 2) + Math.round(dx * s), Math.round((H - h * s) / 2) + Math.round(dy * s), Math.round(w * s), Math.round(h * s));
  put(a, was, f.col * ow, f.row * oh, ow, oh);
  const ground = Math.round((H - plan.ch * s) / 2) + Math.round(plan.ay * s), one = (k, dx, dy) => put(b, out, k.col * plan.cw, k.row * plan.ch, plan.cw, plan.ch, dx, dy);
  if (!playing && $('ghost').checked) {
    if (cells.length > 1) { b.globalAlpha = 0.35; one(cells[(at + cells.length - 1) % cells.length]); b.globalAlpha = 1; }
    if ($('height').value === 'feet' || $('height').value === 'keep') { b.fillStyle = '#7de2c1'; b.fillRect(0, ground, W, 1); }
  }
  one(c, drag?.x, drag?.y); view = { index: c.index, scale: s };
}
/** The frames of the animation that is shown, in their order. */
const shown = () => { if (!found || !plan) return []; const row = $('row').value === '' ? found.frames[0].row : Number($('row').value); return plan.cells.filter((c) => found.frames[c.index].row === row); };
/** Shows one frame, standing still. */
function goTo(i) { $('row').value = found.frames[i].row; const n = shown().findIndex((c) => c.index === i); if (n >= 0) { tick = n; setPlay(false); } }
/** The chosen frame is the one in the picture: after a step it goes along; while the animation plays, a new row chooses none. */
/** Which frame is chosen is no step of its own, but an Undo comes back to it. */
const chose = () => { if (now) { now.picked = picked; now.pick = edits.pick; } };
function follow() { edits.pick = null; if (picked < 0) { chose(); return paint(); } const cells = shown(); picked = playing || !cells.length ? -1 : cells[((tick % cells.length) + cells.length) % cells.length].index; chose(); show(); }
function shift(i, x, y) { const n = nudge[i] || [0, 0]; nudge[i] = [n[0] + x, n[1] + y]; try { place(); note(); } catch { nudge[i] = n; place(); say('The frame can’t move any further that way. The sheet would become too large.', true); } }
async function take(blob, title, isExample = false) {
  letGo?.(); const me = ++turn, stop = (text) => { if (me !== turn) return; opening = false; img = found = plan = out = hint = null; grid = { cols: 0, rows: 0 }; edits = {}; note(true); show(); preview(); say(text, true); }; opening = true; $('undo').disabled = $('use').disabled = true; say('Working on your picture.'); $('save').disabled = $('godot').disabled = true; let map;
  try { map = await createImageBitmap(blob, { premultiplyAlpha: 'none', colorSpaceConversion: 'none' }); } catch { return stop('This file could not be opened as a picture. PNG, WebP, GIF and JPG work.'); }
  if (me !== turn) return; letGo?.(); if (map.width > MAX_SIDE || map.height > MAX_SIDE || map.width * map.height > MAX_PIXELS) return stop(TOO_LARGE);
  const c = document.createElement('canvas'); c.width = map.width; c.height = map.height; const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(map, 0, 0);
  img = g.getImageData(0, 0, c.width, c.height); was = c; example = isExample; name = title.replace(/\.[a-z0-9]+$/i, '').replace(/[^\w-]+/g, '-').slice(0, 60) || 'sprite-sheet'; tick = 0; $('cols').value = $('rows').value = ''; grid = { cols: 0, rows: 0 }; edits = {}; found = null; skip = new Set(); nudge = {}; picked = -1; lost = [];
  await new Promise((r) => setTimeout(r)); if (me === turn) { opening = false; now = null; work(true); note(true); }
}
async function showExample() {
  const me = ++turn, i = new Image(); opening = true; $('save').disabled = $('godot').disabled = true; i.src = 'uneven-knight.png'; try { await i.decode(); } catch { if (me === turn) { opening = false; show(); say('Choose a sprite sheet to begin.'); } return; } if (me !== turn) return;
  const c = document.createElement('canvas'); c.width = i.naturalWidth; c.height = i.naturalHeight; c.getContext('2d').drawImage(i, 0, 0); c.toBlob((b) => me === turn && take(b, 'example-knight', true));
}
$('file').addEventListener('change', (e) => { const f = e.target.files[0]; if (f) take(f, f.name); e.target.value = ''; });
$('again').addEventListener('click', showExample);
for (const t of ['dragenter', 'dragover']) addEventListener(t, (e) => { if (e.dataTransfer?.types.includes('Files')) { e.preventDefault(); $('drop').classList.add('over'); } });
addEventListener('dragleave', (e) => { if (!e.relatedTarget) $('drop').classList.remove('over'); });
addEventListener('drop', (e) => { const f = e.dataTransfer?.files[0]; $('drop').classList.remove('over'); if (f) { e.preventDefault(); take(f, f.name); } });
addEventListener('paste', (e) => { const f = [...(e.clipboardData?.files || [])].find((x) => x.type.startsWith('image/')); if (f) take(f, 'pasted-sheet'); });
for (const id of LOOKS) $(id).addEventListener('change', () => work(true));
for (const id of PLACES) $(id).addEventListener('change', () => work(false));
for (const id of ['cols', 'rows']) { $(id).addEventListener('input', () => { clearTimeout(wait); trial = null; $('mapsay').textContent = ''; $('use').disabled = !img || opening || word(asked()) === word(grid); wait = setTimeout(preview, 200); }); $(id).addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); useGrid(); } }); }
$('use').addEventListener('click', useGrid); $('undo').addEventListener('click', undo);
$('try').addEventListener('click', () => { if (!hint) return; $('cols').value = hint.cols; $('rows').value = hint.rows; preview(); $('map').scrollIntoView({ block: 'center' }); $('use').focus({ preventScroll: true }); });
addEventListener('keydown', (e) => { if ((e.ctrlKey || e.metaKey) && !e.shiftKey && !e.altKey && e.key.toLowerCase() === 'z' && !(e.target.matches?.('input[type=number]')) && past.length) { e.preventDefault(); undo(); } });
$('row').addEventListener('change', () => { tick = 0; last = null; owed = 0; follow(); });
$('fps').addEventListener('input', () => { $('fpsout').textContent = $('fps').value; });
const setPlay = (on) => { if (on) letGo?.(); playing = on; last = null; owed = 0; $('play').textContent = on ? 'Pause' : 'Play'; paint(); };
$('play').addEventListener('click', () => { setPlay(!playing); if (!playing) follow(); }); $('back').addEventListener('click', () => { setPlay(false); tick--; follow(); }); $('on').addEventListener('click', () => { setPlay(false); tick++; follow(); });
$('sheet').addEventListener('click', (e) => { const b = e.target.closest('button'); if (!b) return; edits.pick = null; picked = Number(b.dataset.i) === picked ? -1 : Number(b.dataset.i); if (picked >= 0) goTo(picked); chose(); show(); $('sheet').querySelector(`[data-i="${b.dataset.i}"]`)?.focus(); });
for (const m of document.querySelectorAll('[data-move]')) m.addEventListener('click', () => { goTo(picked); shift(picked, ...m.dataset.move.split(',').map(Number)); });
// Drag the figure in the preview: a mouse stops the animation by itself; a finger drags only when it stands still, so that the page can be scrolled.
// Only the pointer that began a drag moves or ends it. Any other control, or another picture, drops it before it does its own work.
for (const type of ['click', 'input', 'change']) addEventListener(type, (e) => { if (e.target !== $('after')) letGo?.(); }, true);
$('after').addEventListener('pointerdown', (e) => {
  if (letGo || e.button || !view || (e.pointerType !== 'mouse' && playing)) return; e.preventDefault(); if (playing) { setPlay(false); follow(); }
  if (found.frames[view.index].blank) { picked = view.index; chose(); return show(); } // nothing to move in an empty cell
  const c = $('after'), from = view, whose = found, step = c.width / c.getBoundingClientRect().width / from.scale, x = e.clientX, y = e.clientY, hear = new AbortController(), on = (type, act) => c.addEventListener(type, (q) => { if (q.pointerId === e.pointerId) act(q); }, { signal: hear.signal });
  const end = (keep) => { const d = drag; hear.abort(); drag = letGo = null; if (!keep || found !== whose) return paint(); picked = from.index; chose(); if (d.x || d.y) shift(picked, d.x, d.y); else show(); };
  drag = { x: 0, y: 0 }; letGo = () => end(false); c.setPointerCapture(e.pointerId);
  on('pointermove', (q) => { if (found !== whose) return end(false); drag = { x: Math.round((q.clientX - x) * step), y: Math.round((q.clientY - y) * step) }; paint(); });
  on('pointerup', () => end(true)); on('pointercancel', () => end(false)); on('lostpointercapture', () => end(false));
});
$('ghost').addEventListener('change', paint);
$('out').addEventListener('click', () => { if (skip.has(picked)) skip.delete(picked); else { goTo(picked); skip.add(picked); } work(false); goTo(picked); });
const hand = (blob, title, then = '') => { const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = title; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 30000); say(`Download requested as ${title}.${then}`); };
const picture = (use) => { if (out && !opening) out.toBlob((b) => (b ? use(b) : say('The sheet could not be saved. Please try a smaller one.', true)), 'image/png'); };
$('save').addEventListener('click', () => { const title = name + '-lined-up.png'; picture((b) => hand(b, title)); });
$('godot').addEventListener('click', () => {
  const title = name + '-lined-up', now = plan, fps = Number($('fps').value);
  picture(async (b) => hand(new Blob(zip([[title + '.png', new Uint8Array(await b.arrayBuffer())], [title + '.tscn', new TextEncoder().encode(godotScene(now, { picture: title + '.png', name: title, fps }))]]), { type: 'application/zip' }), title + '-godot.zip', ' Unzip it into your Godot project, then drag the .tscn file into your level.'));
});
// The preview keeps the exported speed: what is left of a picture's time after one refresh counts for the next one. After a break, such as a hidden tab, the clock begins anew.
const loop = (t) => { if (playing) { if (last !== null && t - last < 1000) { owed += (t - last) * Number($('fps').value) / 1000; const n = Math.floor(owed + 1e-6); if (n) { owed -= n; tick += n; paint(); } } else owed = 0; last = t; } requestAnimationFrame(loop); };
setPlay(playing); requestAnimationFrame(loop); showExample();

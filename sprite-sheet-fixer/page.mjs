/* (c) 2026 FABROQ LLC. Terms of use: https://loaitayem.github.io/fabroq-free-tools/terms/ */
import { findFrames, anchors, layOut, draw, wander, godotScene, zip, carry, MAX_SIDE, MAX_PIXELS, TOO_LARGE } from './fix.mjs';
const $ = (id) => document.getElementById(id), many = (n, one, more = one + 's') => `${n} ${n === 1 ? one : more}`;
let img = null, base = null, name = 'sprite-sheet', example = false, found = null, at = null, plan = null, out = null, was = null, skip = new Set(), nudge = {}, picked = -1, view = null, drag = null, letGo = null, last = null, owed = 0, edits = null, undone = false, tick = 0, opening = false, playing = !matchMedia('(prefers-reduced-motion: reduce)').matches, turn = 0;
const say = (text, bad = false) => { $('say').textContent = text; $('say').classList.toggle('bad', bad); };
const canvasOf = (p) => { const c = document.createElement('canvas'); c.width = p.width; c.height = p.height; c.getContext('2d').putImageData(new ImageData(p.data, p.width, p.height), 0, 0); return c; };
const num = (id, top) => Math.max(0, Math.min(top, Math.floor(Number($(id).value) || 0)));

/** From the picture to the repaired sheet. find: look for the frames again; otherwise only their places change. */
function work(find) {
  if (!img) return;
  try {
    if (find) {
      let cols = num('cols', 64), rows = num('rows', 64); if (cols || rows) { cols ||= 1; rows ||= 1; }
      const grid = cols + ' × ' + rows; if (base !== img || edits?.grid !== grid) edits = { grid }; else if (found) edits.last = { frames: found.frames, skip, nudge, picked }; base = img;
      found = findFrames(img, { cols, rows, strength: num('strength', 90), gaps: $('gaps').checked, keep: $('keep').checked }); ({ skip, nudge, picked, undone } = carry(edits, found.frames, !!cols));
    }
    if (!found.frames.length) { const gone = found.pale ? ` Clearing the background also removed ${many(found.pale, 'pixel')} that ${found.pale === 1 ? 'was' : 'were'} very faint or close to the background colour.` : ''; found = plan = out = null; show(); return say('We couldn’t find any frames.' + gone + ' A transparent or solid-colour background works best. Try adjusting the Background slider, or enter the number of columns and rows.', true); }
    at = anchors(found.frames, { hold: $('hold').value, height: $('height').value }); place();
    const far = wander(found, at, img), px = Math.max(far.x, $('height').value === 'keep' ? 0 : far.y), n = found.frames.filter((f) => !f.blank).length, blank = found.frames.filter((f, i) => f.blank && !skip.has(i)).length;
    const start = example ? 'This is a sample sheet. ' : '', notes = find && undone ? ['The frames changed with this setting, so your changes to single frames were undone.'] : [], odd = at.flatMap((a, i) => (a.unsure ? [i + 1] : []));
    if (found.cut) notes.push(`${many(found.cut, 'dividing line cuts', 'dividing lines cut')} through a drawing. Please check the number of columns and rows.`);
    if (odd.length) notes.push(`Check the alignment of ${odd.length === 1 ? 'frame' : 'frames'} ${odd.join(', ')} below.`);
    if (found.joined.length) notes.push(`We grouped separate pieces of artwork within ${found.joined.length === 1 ? 'frame' : 'frames'} ${found.joined.join(', ')}. If any of those pieces should be its own frame, enter the number of columns and rows.`);
    if (found.wide?.length) notes.push(`There is a wide gap before ${found.wide.length === 1 ? 'frame' : 'frames'} ${found.wide.join(', ')}. If a cell is empty there on purpose, enter the number of columns and rows to keep it.`);
    if (blank) notes.push(`${many(blank, 'empty cell')} ${blank === 1 ? 'is' : 'are'} kept, and your character disappears for one frame ${blank === 1 ? 'there' : 'in each'}. To hold a pose, repeat the drawing in that cell. To remove ${blank === 1 ? 'the cell' : 'a cell'}, select it below and choose “Leave this frame out”.`);
    if (found.pale) notes.push(`We also removed ${many(found.pale, 'pixel')} that ${found.pale === 1 ? 'was' : 'were'} very faint or close to the background colour. If part of the sprite is missing, move the Background slider left or turn on “keep the background”.`);
    if (found.lost) notes.push(`${many(found.lost, 'pixel')} of your picture ${found.lost === 1 ? 'is' : 'are'} not in the new sheet.`);
    if (found.specks) notes.push(`We left out ${many(found.specks, 'small shape')}. If a frame is missing, enter the number of columns and rows.`);
    if (found.cleared) notes.push(found.noisy ? 'The background was cleared. It is not one even colour, so pale details at the outer edge of a drawing may be gone too. If something is missing, move the Background slider left or turn on “keep the background”.' : 'The background was cleared.');
    say(start + (n === 1 ? 'We found only one frame. If you expected more, enter the number of columns and rows below. A transparent or solid-colour background works best.' : px > 0 ? `${many(n, 'frame')} found. We estimate they are off by up to ${many(px, 'pixel')}. Compare the original with the lined-up version before you save.` : `${many(n, 'frame')} found, and they seem to be in line already.`)
      + notes.map((t) => ' ' + t).join(''), n === 1 || found.cut > 0 || found.lost > 0 || found.pale > 0 || odd.length > 0 || found.joined.length > 0 || (find && undone));
  } catch (e) { found = plan = out = null; show(); say(e instanceof RangeError ? TOO_LARGE : 'This picture could not be worked on. Please try another one.', true); }
}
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
function follow() { if (edits) edits.pick = null; if (picked < 0) return paint(); const cells = shown(); picked = playing || !cells.length ? -1 : cells[((tick % cells.length) + cells.length) % cells.length].index; show(); }
function shift(i, x, y) { const n = nudge[i] || [0, 0]; nudge[i] = [n[0] + x, n[1] + y]; try { place(); } catch { nudge[i] = n; place(); say('The frame can’t move any further that way. The sheet would become too large.', true); } }
async function take(blob, title, isExample = false) {
  letGo?.(); const mine = ++turn, stop = (text) => { if (mine !== turn) return; opening = false; img = found = plan = out = null; show(); say(text, true); }; opening = true; say('Working on your picture.'); $('save').disabled = $('godot').disabled = true; let map;
  try { map = await createImageBitmap(blob, { premultiplyAlpha: 'none', colorSpaceConversion: 'none' }); } catch { return stop('This file could not be opened as a picture. PNG, WebP, GIF and JPG work.'); }
  if (mine !== turn) return; letGo?.(); if (map.width > MAX_SIDE || map.height > MAX_SIDE || map.width * map.height > MAX_PIXELS) return stop(TOO_LARGE);
  const c = document.createElement('canvas'); c.width = map.width; c.height = map.height; const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(map, 0, 0);
  img = g.getImageData(0, 0, c.width, c.height); was = c; example = isExample; name = title.replace(/\.[a-z0-9]+$/i, '').replace(/[^\w-]+/g, '-').slice(0, 60) || 'sprite-sheet'; tick = 0; $('cols').value = $('rows').value = '';
  await new Promise((r) => setTimeout(r)); if (mine === turn) { opening = false; work(true); }
}
async function showExample() {
  const mine = ++turn, i = new Image(); opening = true; $('save').disabled = $('godot').disabled = true; i.src = 'uneven-knight.png'; try { await i.decode(); } catch { if (mine === turn) { opening = false; show(); say('Choose a sprite sheet to begin.'); } return; } if (mine !== turn) return;
  const c = document.createElement('canvas'); c.width = i.naturalWidth; c.height = i.naturalHeight; c.getContext('2d').drawImage(i, 0, 0); c.toBlob((b) => mine === turn && take(b, 'example-knight', true));
}
$('file').addEventListener('change', (e) => { const f = e.target.files[0]; if (f) take(f, f.name); e.target.value = ''; });
$('again').addEventListener('click', showExample);
for (const t of ['dragenter', 'dragover']) addEventListener(t, (e) => { if (e.dataTransfer?.types.includes('Files')) { e.preventDefault(); $('drop').classList.add('over'); } });
addEventListener('dragleave', (e) => { if (!e.relatedTarget) $('drop').classList.remove('over'); });
addEventListener('drop', (e) => { const f = e.dataTransfer?.files[0]; $('drop').classList.remove('over'); if (f) { e.preventDefault(); take(f, f.name); } });
addEventListener('paste', (e) => { const f = [...(e.clipboardData?.files || [])].find((x) => x.type.startsWith('image/')); if (f) take(f, 'pasted-sheet'); });
for (const id of ['cols', 'rows', 'strength', 'gaps', 'keep']) $(id).addEventListener('change', () => work(true));
for (const id of ['hold', 'height', 'pad']) $(id).addEventListener('change', () => work(false));
$('row').addEventListener('change', () => { tick = 0; last = null; owed = 0; follow(); });
$('fps').addEventListener('input', () => { $('fpsout').textContent = $('fps').value; });
const setPlay = (on) => { if (on) letGo?.(); playing = on; last = null; owed = 0; $('play').textContent = on ? 'Pause' : 'Play'; paint(); };
$('play').addEventListener('click', () => setPlay(!playing)); $('back').addEventListener('click', () => { setPlay(false); tick--; follow(); }); $('on').addEventListener('click', () => { setPlay(false); tick++; follow(); });
$('sheet').addEventListener('click', (e) => { const b = e.target.closest('button'); if (!b) return; if (edits) edits.pick = null; picked = Number(b.dataset.i) === picked ? -1 : Number(b.dataset.i); if (picked >= 0) goTo(picked); show(); $('sheet').querySelector(`[data-i="${b.dataset.i}"]`)?.focus(); });
for (const m of document.querySelectorAll('[data-move]')) m.addEventListener('click', () => { goTo(picked); shift(picked, ...m.dataset.move.split(',').map(Number)); });
// Drag the figure in the preview: a mouse stops the animation by itself; a finger drags only when it stands still, so that the page can be scrolled.
// Only the pointer that began a drag moves or ends it. Any other control, or another picture, drops it before it does its own work.
for (const type of ['click', 'input', 'change']) addEventListener(type, (e) => { if (e.target !== $('after')) letGo?.(); }, true);
$('after').addEventListener('pointerdown', (e) => {
  if (letGo || e.button || !view || (e.pointerType !== 'mouse' && playing)) return; e.preventDefault(); if (playing) setPlay(false);
  if (found.frames[view.index].blank) { picked = view.index; return show(); } // nothing to move in an empty cell
  const c = $('after'), from = view, whose = found, step = c.width / c.getBoundingClientRect().width / from.scale, x = e.clientX, y = e.clientY, hear = new AbortController(), on = (type, act) => c.addEventListener(type, (q) => { if (q.pointerId === e.pointerId) act(q); }, { signal: hear.signal });
  const end = (keep) => { const d = drag; hear.abort(); drag = letGo = null; if (!keep || found !== whose) return paint(); picked = from.index; if (d.x || d.y) shift(picked, d.x, d.y); else show(); };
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

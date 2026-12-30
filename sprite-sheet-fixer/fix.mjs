/* (c) 2026 FABROQ LLC. Terms of use: https://loaitayem.github.io/fabroq-free-tools/terms/ */
// Finds the frames of an uneven sprite sheet and lines them up. Pictures are { width, height, data } with RGBA bytes.
// Nothing here touches the page, so that it can be tested by itself.

export const MAX_SIDE = 8192, MAX_PIXELS = 4096 * 4096;
const median = (list) => { const s = [...list].sort((a, b) => a - b); return s.length ? s[s.length >> 1] : 0; };

/** 1 where the picture stands, 0 where the background is. A flat or two-coloured background is cleared from the edge inwards.
 * How far a colour may differ from it is measured on the picture's own edge: a clean sheet gets next to no room, a noisy one what
 * its noise needs. strength 28 is that measure; more or less moves it. pale: cleared pixels of a clean sheet that
 * are not exactly the background's colour, every one of them. noisy: on such a sheet nobody can tell a pale detail from the noise; the page says so. */
export function cutOut(img, { strength = 28, gaps = false } = {}) {
  const { width: w, height: h, data: d } = img, n = w * h, on = new Uint8Array(n);
  const edge = []; for (let x = 0; x < w; x++) edge.push(x, (h - 1) * w + x); for (let y = 1; y < h - 1; y++) edge.push(y * w, y * w + w - 1);
  let clear = 0; for (const p of edge) if (d[p * 4 + 3] < 16) clear++;
  for (let p = 0; p < n; p++) on[p] = d[p * 4 + 3] >= 16 ? 1 : 0;
  if (clear * 2 >= edge.length) return { on, keys: [], pale: 0, noisy: false };
  const count = new Map();
  for (const p of edge) { const i = p * 4; if (d[i + 3] < 16) continue; const k = (d[i] >> 4) << 8 | (d[i + 1] >> 4) << 4 | d[i + 2] >> 4; const c = count.get(k) || [0, 0, 0, 0]; c[0]++; c[1] += d[i]; c[2] += d[i + 1]; c[3] += d[i + 2]; count.set(k, c); }
  const top = [...count.values()].sort((a, b) => b[0] - a[0]);
  const keys = top.slice(0, 2).filter((c, i) => i === 0 || c[0] > edge.length * 0.15).map((c) => [c[1] / c[0], c[2] / c[0], c[3] / c[0]]);
  const off = (p) => { const i = p * 4; let best = 999; for (const k of keys) best = Math.min(best, Math.max(Math.abs(d[i] - k[0]), Math.abs(d[i + 1] - k[1]), Math.abs(d[i + 2] - k[2]))); return best; };
  const noise = edge.filter((p) => d[p * 4 + 3] >= 16).map(off).filter((v) => v <= 48).sort((a, b) => a - b), usual = noise.length ? noise[Math.floor((noise.length - 1) * 0.99)] : 0;
  const room = Math.max(2, Math.min(90, Math.max(4, usual * 1.5) + strength - 28)), back = (p) => d[p * 4 + 3] < 16 || off(p) <= room;
  const done = () => { let pale = 0; for (let p = 0; p < n; p++) if (!on[p] && d[p * 4 + 3] && (d[p * 4 + 3] < 16 || off(p) > 0.01)) pale++; return { on, keys, pale: usual > 0.01 ? 0 : pale, noisy: usual > 0.01 }; };
  if (gaps) { for (let p = 0; p < n; p++) if (back(p)) on[p] = 0; return done(); }
  const seen = new Uint8Array(n), stack = new Int32Array(n); let top_ = 0;
  const visit = (p) => { if (!seen[p] && back(p)) { seen[p] = 1; on[p] = 0; stack[top_++] = p; } };
  for (const p of edge) visit(p);
  while (top_) { const p = stack[--top_], x = p % w; if (x) visit(p - 1); if (x < w - 1) visit(p + 1); if (p >= w) visit(p - w); if (p < n - w) visit(p + w); }
  return done();
}
export const TOO_LARGE = 'The original or the repaired sheet is too large. Both must fit within 8192 pixels per side and about 16 million pixels overall.';
const fits = (w, h) => w <= MAX_SIDE && h <= MAX_SIDE && w * h <= MAX_PIXELS;

/** The pieces that hang together, corner to corner as well. */
function pieces(on, w, h, faint) {
  const label = new Int32Array(w * h), stack = new Int32Array(w * h), out = [];
  for (let s = 0; s < on.length; s++) {
    if (!on[s] || label[s]) continue;
    const id = out.length + 1; let t = 0, area = 0, x0 = w, y0 = h, x1 = 0, y1 = 0; stack[t++] = s; label[s] = id;
    while (t) {
      const p = stack[--t], x = p % w, y = (p - x) / w; area++; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
      for (let yy = Math.max(0, y - 1); yy <= Math.min(h - 1, y + 1); yy++) for (let xx = Math.max(0, x - 1); xx <= Math.min(w - 1, x + 1); xx++) { const q = yy * w + xx; if (on[q] && !label[q]) { label[q] = id; stack[t++] = q; } }
    }
    out.push({ ids: [id], area, x0, y0, x1, y1 });
  }
  // the soft edge of a drawing, too faint to be found by itself, belongs to it: eight pixels deep, so that a haze joins nothing
  if (faint) {
    let edge = []; for (let p = 0; p < on.length; p++) if (label[p]) { const x = p % w; if ((x && !label[p - 1]) || (x < w - 1 && !label[p + 1]) || (p >= w && !label[p - w]) || (p < on.length - w && !label[p + w])) edge.push(p); }
    for (let round = 0; round < 8 && edge.length; round++) {
      const next = []; for (const p of edge) { const x = p % w, y = (p - x) / w; for (let yy = Math.max(0, y - 1); yy <= Math.min(h - 1, y + 1); yy++) for (let xx = Math.max(0, x - 1); xx <= Math.min(w - 1, x + 1); xx++) { const q = yy * w + xx; if (label[q] || !faint(q)) continue; const o = out[(label[q] = label[p]) - 1]; o.x0 = Math.min(o.x0, xx); o.x1 = Math.max(o.x1, xx); o.y0 = Math.min(o.y0, yy); o.y1 = Math.max(o.y1, yy); next.push(q); } } edge = next;
    }
  }
  return { label, out };
}
const join = (a, b) => { a.ids.push(...b.ids); a.area += b.area; a.x0 = Math.min(a.x0, b.x0); a.y0 = Math.min(a.y0, b.y0); a.x1 = Math.max(a.x1, b.x1); a.y1 = Math.max(a.y1, b.y1); };
const gap = (a, b) => Math.hypot(Math.max(0, b.x0 - a.x1, a.x0 - b.x1), Math.max(0, b.y0 - a.y1, a.y0 - b.y1));

/** Frames in reading order. Give cols and rows when frames touch each other; otherwise they are found by themselves. */
// keep: the background stays in the picture (for a character with parts in the colour of the background).
export function findFrames(img, { cols = 0, rows = 0, strength, gaps, keep = false } = {}) {
  const { width: w, height: h } = img; if (!fits(w, h)) throw new RangeError(TOO_LARGE);
  const { on, keys, pale, noisy } = cutOut(img, { strength: keep ? 0 : strength, gaps: gaps && !keep }), back = keep && keys.length ? keys[0].map(Math.round) : null; let label, groups = [], specks = 0; const cuts = { x: [], y: [] }, joined = new Set();
  const grid = cols > 0 && rows > 0;
  if (grid) {
    label = new Int32Array(w * h);
    // a cell left empty before or between drawings is a pause in the animation and stays; empty cells at the end of a row only fill it up
    for (let r = 0; r < rows; r++) { let pause = []; for (let c = 0; c < cols; c++) {
      const g = { ids: [r * cols + c + 1], area: 0, x0: w, y0: h, x1: -1, y1: -1, row: r, col: c, cell: [Math.round(c * w / cols), Math.round(r * h / rows), Math.round((c + 1) * w / cols), Math.round((r + 1) * h / rows)] };
      for (let y = Math.round(r * h / rows); y < Math.round((r + 1) * h / rows); y++) for (let x = Math.round(c * w / cols); x < Math.round((c + 1) * w / cols); x++) { const p = y * w + x; if (!on[p] && (keys.length || !img.data[p * 4 + 3])) continue; label[p] = g.ids[0]; g.area++; if (x < g.x0) g.x0 = x; if (x > g.x1) g.x1 = x; if (y < g.y0) g.y0 = y; if (y > g.y1) g.y1 = y; }
      if (g.area) { groups.push(...pause, g); pause = []; } else pause.push({ ...g, blank: true, x0: Math.round(c * w / cols), y0: Math.round(r * h / rows), x1: Math.round(c * w / cols), y1: Math.round(r * h / rows) });
    } }
    // the dividing lines that go through a drawing, its soft pixels as well: their places in the picture
    const any = keys.length ? on : new Uint8Array(w * h); if (!keys.length) for (let p = 0; p < w * h; p++) any[p] = img.data[p * 4 + 3] ? 1 : 0;
    for (let c = 1; c < cols; c++) { const x = Math.round(c * w / cols); let hit = 0; for (let y = 0; y < h && !hit; y++) if (x > 0 && x < w && any[y * w + x] && (any[y * w + x - 1] || (y && any[(y - 1) * w + x - 1]) || (y < h - 1 && any[(y + 1) * w + x - 1]))) hit = 1; if (hit) cuts.x.push(x); }
    for (let q = 1; q < rows; q++) { const y = Math.round(q * h / rows); let hit = 0; for (let x = 0; x < w && !hit; x++) if (y > 0 && y < h && any[y * w + x] && (any[(y - 1) * w + x] || (x && any[(y - 1) * w + x - 1]) || (x < w - 1 && any[(y - 1) * w + x + 1]))) hit = 1; if (hit) cuts.y.push(y); }
  } else {
    const found = pieces(on, w, h, keys.length ? null : (p) => img.data[p * 4 + 3] > 0 && !on[p]); label = found.label; const all = found.out.sort((a, b) => b.area - a.area); if (!all.length) return { frames: [], cols: 0, rows: 0, specks: 0, cut: 0, cuts, lost: 0, pale: keep ? 0 : pale, noisy: noisy && !keep, joined: [], cleared: keys.length > 0 && !keep, back };
    const big = median(all.filter((p) => p.area >= all[0].area * 0.25).map((p) => p.area)); let main = all.filter((p) => p.area >= big * 0.2); const small = all.filter((p) => p.area < big * 0.2);
    const tall = median(main.map((p) => p.y1 - p.y0 + 1)), wide = median(main.map((p) => p.x1 - p.x0 + 1));
    // a body in two parts, one above the other, is one frame
    for (let i = 0; i < main.length; i++) for (let j = main.length - 1; j > i; j--) { const a = main[i], b = main[j]; const over = Math.min(a.x1, b.x1) - Math.max(a.x0, b.x0) + 1; const height = Math.max(a.y1, b.y1) - Math.min(a.y0, b.y0) + 1; if (over >= 0.6 * Math.min(a.x1 - a.x0 + 1, b.x1 - b.x0 + 1) && gap(a, b) <= tall * 0.15 && height <= tall * 1.6 && Math.min(a.area, b.area) < 0.45 * Math.max(a.area, b.area)) { join(a, b); joined.add(a); main.splice(j, 1); } }
    // a loose hand, spark or eye goes to the nearest body; what lies far from every body is a speck
    const home = main.map((m) => ({ ...m })); for (const s of small) { let best = -1, near = Infinity; home.forEach((m, i) => { const g = gap(m, s); if (g < near) { near = g; best = i; } }); if (near <= Math.max(3, 0.3 * Math.max(tall, wide)) && (s.area >= 3 || near <= 2)) join(main[best], s); else specks++; }
    // a frame belongs to the row it shares height with, so that a high jump is no row of its own
    for (const m of joined) m.joined = true;
    main.sort((a, b) => a.y0 + a.y1 - b.y0 - b.y1); let line = [], lines = [];
    for (const g of main) { if (line.length && Math.min(g.y1, median(line.map((q) => q.y1))) - Math.max(g.y0, median(line.map((q) => q.y0))) + 1 < Math.min(tall, g.y1 - g.y0 + 1) * 0.15) { lines.push(line); line = []; } line.push(g); } lines.push(line);
    // one strip in which few frames are high in the air: no frame stands above another one, so it is one row
    if (lines.length > 1) { const all = [...main].sort((a, b) => a.x0 - b.x0), apart = all.every((g, i) => !i || g.x0 > all[i - 1].x1 - wide * 0.25), sizes = lines.map((l) => l.length); if (apart && Math.min(...sizes) * 2 <= Math.max(...sizes)) lines = [all]; }
    lines.forEach((l, r) => l.sort((a, b) => a.x0 + a.x1 - b.x0 - b.x1).forEach((g, c) => { g.row = r; g.col = c; groups.push(g); }));
    rows = lines.length; cols = Math.max(...lines.map((l) => l.length));
  }
  const copied = new Uint8Array(w * h), from = new Uint32Array(img.data.buffer, img.data.byteOffset, w * h);
  const frames = groups.map((g) => {
    const fw = g.x1 - g.x0 + 1, fh = g.y1 - g.y0 + 1, data = new Uint8ClampedArray(fw * fh * 4), to = new Uint32Array(data.buffer), mine = new Set(g.ids);
    if (!g.blank) for (let y = 0; y < fh; y++) for (let x = 0; x < fw; x++) { const p = (g.y0 + y) * w + g.x0 + x; if (label[p] ? (label[p] === g.ids[0] || mine.has(label[p])) : keep || !keys.length) { to[y * fw + x] = from[p]; copied[p] = 1; } }
    return { ...(g.blank ? { blank: true } : {}), ...(g.cell ? { cell: g.cell } : {}), row: g.row, col: g.col, x: g.x0, y: g.y0, width: fw, height: fh, data, inCell: g.x0 - g.col * w / cols };
  });
  const wide = grid ? [] : wideGaps(groups);
  // what is drawn (not the background) and was copied into no frame
  let lost = 0; for (let p = 0; p < w * h; p++) if (!copied[p] && img.data[p * 4 + 3] && (!keys.length || on[p])) lost++;
  return { frames, wide, joined: groups.flatMap((g, i) => (g.joined ? [i + 1] : [])), lost, pale: keep ? 0 : pale, noisy: noisy && !keep, cols, rows, specks, cut: cuts.x.length + cuts.y.length, cuts, cleared: keys.length > 0 && !keep, back };
}

/** Found by themselves: the numbers of the frames behind a gap that may be an empty cell on purpose. A gap nearly twice as wide as usual is one. When
 *  most gaps are wide there is no usual one: then the narrowest is the measure, but only if all the others are plain multiples of it. */
function wideGaps(groups) {
  const wide = [];
  for (const r of new Set(groups.map((g) => g.row))) {
    const l = groups.map((g, i) => ({ i, mid: (g.x0 + g.x1) / 2, row: g.row })).filter((g) => g.row === r), d = l.slice(1).map((g, k) => g.mid - l[k].mid); if (d.length < 2) continue;
    const usual = [...d].sort((a, b) => a - b)[(d.length - 1) >> 1], least = Math.min(...d), even = least > 0 && d.every((v) => Math.abs(v / least - Math.round(v / least)) <= 0.12);
    d.forEach((v, k) => { if (v > 1.7 * (even ? least : usual)) wide.push(l[k + 1].i + 1); });
  }
  return wide;
}
/** Columns and rows that keep those empty cells: whole pixels, every drawing inside a cell of its own, an empty cell at each wide gap and nowhere else between two drawings. null when none fits. */
export function guessGrid(found, img) {
  if (!found.wide?.length || img.height % found.rows) return null; const ch = img.height / found.rows, wide = new Set(found.wide);
  for (let cols = found.cols; cols <= Math.min(64, img.width); cols++) {
    if (img.width % cols) continue; const cw = img.width / cols;
    if (found.frames.every((f, i) => { const c = Math.floor(f.x / cw), q = found.frames[i - 1]; if (Math.floor((f.x + f.width - 1) / cw) !== c || Math.floor(f.y / ch) !== f.row || Math.floor((f.y + f.height - 1) / ch) !== f.row) return false; if (!q || q.row !== f.row) return true; const step = c - Math.floor(q.x / cw); return wide.has(i + 1) ? step > 1 : step === 1; })) return { cols, rows: found.rows };
  }
  return null;
}

// from: the share of the height, counted from the top, where the counting begins
const massX = (f, from = 0) => { let s = 0, m = 0; for (let y = Math.floor(f.height * from); y < f.height; y++) for (let x = 0; x < f.width; x++) { const a = f.data[(y * f.width + x) * 4 + 3]; s += a; m += a * x; } return s ? m / s : f.width / 2; };

/** The point of every frame that must stand still, in the frame's own pixels: { ax, ay }. ay is the ground. unsure: the body was matched, but the feet stand elsewhere than in the other frames. */
export function anchors(all, options) {
  const drawn = anchorsOf(all.filter((f) => !f.blank), options); let n = 0; return all.map((f) => (f.blank ? { ax: 0, ay: 1 } : drawn[n++]));
}
/** Where each figure stands, in rows from its own top. A soft shadow on the ground is no foot: it reaches two rows or more below the solid part, or lies apart from it.
 *  A single soft row right under the solid part is the soft edge of the foot when it continues its colours, else a shadow. One such frame decides for its whole row, so that all are measured alike. A figure that is mostly see-through is measured with all its pixels. */
function grounds(frames) {
  const seen = frames.map((f) => { let ink = 0, solid = 0, low = -1; const any = new Uint8Array(f.height); for (let y = 0; y < f.height; y++) for (let x = 0; x < f.width; x++) { const a = f.data[(y * f.width + x) * 4 + 3]; if (!a) continue; ink++; any[y] = 1; if (a >= 128) { solid++; low = y; } } return { solid: solid * 2 >= ink && low >= 0 ? low + 1 : 0, soft: f.height - low > 2 || (low + 1 < f.height && (!any[low + 1] || !edgeOf(f, low + 1))), row: f.row, height: f.height }; });
  const soft = new Set(seen.filter((s) => s.soft).map((s) => s.row)); for (const s of seen) if (!s.solid) soft.delete(s.row); return seen.map((s) => (soft.has(s.row) ? s.solid : s.height));
}
/** Whether at least half of the pixels of this row go on from a solid pixel of about the same colour in the row above. */
function edgeOf(f, y) {
  let all = 0, same = 0; for (let x = 0; x < f.width; x++) { const p = (y * f.width + x) * 4; if (!f.data[p + 3]) continue; all++; for (let xx = Math.max(0, x - 1); xx <= Math.min(f.width - 1, x + 1); xx++) { const q = ((y - 1) * f.width + xx) * 4; if (f.data[q + 3] >= 128 && Math.max(Math.abs(f.data[p] - f.data[q]), Math.abs(f.data[p + 1] - f.data[q + 1]), Math.abs(f.data[p + 2] - f.data[q + 2])) <= 60) { same++; break; } } }
  return same * 2 >= all;
}
function anchorsOf(frames, { hold = 'body', height = 'feet' } = {}) {
  const foot = grounds(frames), base = new Map(); frames.forEach((f, i) => base.set(f.row, Math.max(base.get(f.row) ?? 0, f.y + foot[i])));
  const at = frames.map((f, i) => ({ ax: Math.round(hold === 'middle' ? f.width / 2 : massX(f, hold === 'body' ? 0.88 : 0)), ay: height === 'keep' ? base.get(f.row) - f.y : height === 'middle' ? Math.round(f.height / 2) : foot[i] }));
  if (hold !== 'body') return at;
  for (const row of new Set(frames.map((f) => f.row))) {
    const list = frames.map((f, i) => i).filter((i) => frames[i].row === row); if (list.length < 2) continue;
    const reach = Math.max(3, Math.round(0.3 * Math.max(...list.map((i) => frames[i].width)))), W = 2 * (Math.max(...list.map((i) => frames[i].width)) + reach) + 2, cx = W >> 1;
    const lift = height === 'body' ? Math.max(2, Math.round(0.4 * Math.max(...list.map((i) => frames[i].height)))) : 0;
    const up = Math.max(...list.map((i) => at[i].ay)) + lift, H = up + Math.max(...list.map((i) => frames[i].height - at[i].ay)) + lift + 1;
    const step = Math.max(1, Math.round(Math.sqrt(median(list.map((i) => frames[i].width * frames[i].height)) / 5000)));
    // the few dots of a frame that are compared: place from the anchor's row, colour and cover
    const dots = list.map((i) => { const f = frames[i], o = []; for (let y = 0; y < f.height; y += step) for (let x = 0; x < f.width; x += step) { const k = (y * f.width + x) * 4; if (f.data[k + 3] > 15) o.push(x, y, f.data[k], f.data[k + 1], f.data[k + 2]); } return o; });
    // the sum of all frames, drawn dot by dot at whole pixels, so that a finer place can still be told
    for (let round = 0; round < 4; round++) {
      const sum = new Float32Array(W * H * 4); const put = (j, sign) => { const o = dots[j], dx = cx - at[list[j]].ax, dy = up - at[list[j]].ay; for (let k = 0; k < o.length; k += 5) for (let v = 0; v < (lift ? step : 1); v++) for (let s = 0; s < step; s++) { const yy = o[k + 1] + dy + v; if (yy < 0 || yy >= H) continue; const p = (yy * W + o[k] + dx + s) * 4; sum[p] += sign; sum[p + 1] += sign * o[k + 2]; sum[p + 2] += sign * o[k + 3]; sum[p + 3] += sign * o[k + 4]; } };
      list.forEach((_, j) => put(j, 1)); let moved = 0;
      list.forEach((i, j) => {
        put(j, -1); const o = dots[j], sx = at[i].ax, sy = at[i].ay;
        const fit = (ax, ay) => { const dx = cx - ax, dy = up - ay; let s = 0; for (let k = 0; k < o.length; k += 5) { const x = o[k] + dx, y = o[k + 1] + dy; if (x < 0 || x >= W || y < 0 || y >= H) continue; const p = (y * W + x) * 4, c = sum[p]; if (c > 0) s += c * Math.max(0, 1 - (Math.abs(sum[p + 1] / c - o[k + 2]) + Math.abs(sum[p + 2] / c - o[k + 3]) + Math.abs(sum[p + 3] / c - o[k + 4])) / 255); } return s; };
        const near = (n) => (n & 1 ? (n + 1) >> 1 : -(n >> 1)); let best = sx, high = sy, top = -1;
        for (let a = 0; a <= 2 * reach; a++) { const ax = sx + near(a), s = fit(ax, high); if (s > top * 1.0005 + 1e-6) { top = s; best = ax; } }
        // never so far that the frame would leave the field in the next round
        best = Math.max(-reach, Math.min(frames[i].width + reach, best));
        if (lift) { top = -1; for (let a = 0; a <= 2 * lift; a++) { const ay = sy + near(a); if (Math.abs(ay - frames[i].height) > lift) continue; const s = fit(best, ay); if (s > top * 1.0005 + 1e-6) { top = s; high = ay; } } }
        if (best !== sx || high !== sy) { at[i].ax = best; at[i].ay = high; moved++; } put(j, 1);
      });
      if (!moved) break;
    }
    // Do no harm: when the frames fit nearly as well where they stood in the old sheet, a large move is not believed. A cape
    // that swings from one side to the other could otherwise pull the body along.
    if (list.every((i) => Number.isFinite(frames[i].inCell))) {
      const all = () => { const sum = new Map(); let s = 0; list.forEach((i, j) => { const o = dots[j], dx = cx - at[i].ax, dy = up - at[i].ay; for (let k = 0; k < o.length; k += 5) { const p = (o[k + 1] + dy) * 4096 + o[k] + dx, seen = sum.get(p); if (seen) { for (const q of seen) s += Math.max(0, 1 - (Math.abs(q[0] - o[k + 2]) + Math.abs(q[1] - o[k + 3]) + Math.abs(q[2] - o[k + 4])) / 255); if (seen.length < 12) seen.push([o[k + 2], o[k + 3], o[k + 4]]); } else sum.set(p, [[o[k + 2], o[k + 3], o[k + 4]]]); } }); return s; };
      const now = list.map((i) => at[i].ax), place = median(list.map((i) => at[i].ax + frames[i].inCell)), old = list.map((i) => Math.round(place - frames[i].inCell)), far = Math.max(...list.map((i, j) => Math.abs(now[j] - old[j])));
      if (far > 0.25 * median(list.map((i) => frames[i].width)) && far > 2) { const ours = all(); list.forEach((i, j) => { at[i].ax = old[j]; }); if (all() < 0.7 * ours) list.forEach((i, j) => { at[i].ax = now[j]; }); }
    }
    const feet = list.map((i) => massX(frames[i], 0.88) - at[i].ax), usual = median(feet), far = Math.max(3, 0.3 * median(list.map((i) => frames[i].width))); list.forEach((i, j) => { at[i].unsure = Math.abs(feet[j] - usual) > far; });
  }
  return at;
}

/** Equal cells, every frame on its anchor. skip: numbers of frames left out; nudge: { number: [x, y] }. */
export function layOut(found, at, { pad = 2, skip = new Set(), nudge = {} } = {}) {
  const kept = found.frames.map((f, i) => ({ f, i, dx: (!f.blank && nudge[i]?.[0]) || 0, dy: (!f.blank && nudge[i]?.[1]) || 0 })).filter((k) => !skip.has(k.i)); if (!kept.length) return null;
  // an empty cell is as large as the others and never makes them larger
  const drawn = kept.some((k) => !k.f.blank) ? kept.filter((k) => !k.f.blank) : kept;
  const half = Math.max(1, ...drawn.map(({ f, i, dx }) => Math.max(at[i].ax - dx, f.width - at[i].ax + dx))) + pad, up = Math.max(...drawn.map(({ i, dy }) => at[i].ay - dy)), down = Math.max(...drawn.map(({ f, i, dy }) => f.height - at[i].ay + dy));
  // an even height too: a drawing whose middle falls between two pixels is shown blurred by engines that centre it
  const tall = Math.max(1, up + down), top = pad + (tall & 1), cw = 2 * half, ch = tall + top + pad, rowsIn = [...new Set(kept.map((k) => k.f.row))], next = new Map(), cells = [];
  for (const k of kept) { const row = rowsIn.indexOf(k.f.row), col = next.get(row) || 0; next.set(row, col + 1); cells.push({ index: k.i, row, col, x: half - at[k.i].ax + k.dx, y: top + up - at[k.i].ay + k.dy }); }
  return { cw, ch, cols: Math.max(...next.values()), rows: rowsIn.length, cells, ax: half, ay: top + up };
}
export function draw(found, plan) {
  const width = plan.cols * plan.cw, height = plan.rows * plan.ch; if (!fits(width, height)) throw new RangeError(TOO_LARGE); const data = new Uint8ClampedArray(width * height * 4);
  if (found.back) for (let p = 0; p < data.length; p += 4) { data[p] = found.back[0]; data[p + 1] = found.back[1]; data[p + 2] = found.back[2]; data[p + 3] = 255; }
  for (const c of plan.cells) { const f = found.frames[c.index]; if (f.blank) continue; for (let y = 0; y < f.height; y++) { const o = ((c.row * plan.ch + c.y + y) * width + c.col * plan.cw + c.x) * 4; if (found.back) { for (let x = 0; x < f.width; x++) { const q = (y * f.width + x) * 4; if (f.data[q + 3]) data.set(f.data.subarray(q, q + 4), o + x * 4); } } else data.set(f.data.subarray(y * f.width * 4, (y + 1) * f.width * 4), o); } }
  return { width, height, data };
}
/** How far the same point of the body wandered when the sheet is cut into equal cells, in pixels: { x, y }, the worst row. */
export function wander(found, at, img) {
  const cw = img.width / found.cols, ch = img.height / found.rows, by = new Map();
  found.frames.forEach((f, i) => { if (f.blank) return; const l = by.get(f.row) || []; l.push([f.x + at[i].ax - f.col * cw, f.y + at[i].ay - f.row * ch]); by.set(f.row, l); });
  const spread = (k) => Math.max(0, ...[...by.values()].map((l) => Math.max(...l.map((p) => p[k])) - Math.min(...l.map((p) => p[k])))); return { x: Math.round(spread(0)), y: Math.round(spread(1)) };
}

/** The repaired sheet as a scene for Godot 4: one AnimatedSprite2D that plays, standing with its anchor on the scene's own point.
 *  picture: the file name of the sheet, which lies in the same folder. Every row is an animation of its own. */
export function godotScene(plan, { picture, name = 'Character', fps = 8 } = {}) {
  const byRow = new Map(); for (const c of plan.cells) byRow.set(c.row, [...(byRow.get(c.row) || []), c]);
  const title = (r) => (byRow.size === 1 ? 'default' : 'row_' + (r + 1)), parts = plan.cells.map((c, i) => `[sub_resource type="AtlasTexture" id="frame_${i + 1}"]\natlas = ExtResource("sheet")\nregion = Rect2(${c.col * plan.cw}, ${c.row * plan.ch}, ${plan.cw}, ${plan.ch})\n`);
  const moves = [...byRow].map(([r, list]) => `{\n"frames": [${list.map((c) => `{\n"duration": 1.0,\n"texture": SubResource("frame_${plan.cells.indexOf(c) + 1}")\n}`).join(', ')}],\n"loop": true,\n"name": &"${title(r)}",\n"speed": ${Number(fps).toFixed(1)}\n}`);
  return `[gd_scene load_steps=${plan.cells.length + 3} format=3]\n\n[ext_resource type="Texture2D" path="${picture}" id="sheet"]\n\n${parts.join('\n')}\n[sub_resource type="SpriteFrames" id="moves"]\nanimations = [${moves.join(', ')}]\n\n[node name="${name}" type="AnimatedSprite2D"]\nsprite_frames = SubResource("moves")\nanimation = &"${title(plan.cells[0].row)}"\nautoplay = "${title(plan.cells[0].row)}"\ncentered = false\noffset = Vector2(${-plan.ax}, ${-plan.ay})\n`;
}

const TABLE = Uint32Array.from({ length: 256 }, (_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? 0xedb88320 ^ (n >>> 1) : n >>> 1; return n >>> 0; });
const crc = (data) => { let c = 0xffffffff; for (const b of data) c = TABLE[(c ^ b) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
/** A plain zip without compression (a PNG is compressed already). files: [name, bytes]. */
export function zip(files, when = new Date()) {
  const out = [], list = []; let at = 0; const time = when.getHours() << 11 | when.getMinutes() << 5 | when.getSeconds() >> 1, day = (when.getFullYear() - 1980) << 9 | (when.getMonth() + 1) << 5 | when.getDate();
  const head = (sign, rest) => { const v = new DataView(new ArrayBuffer(4 + rest.reduce((n, [size]) => n + size, 0))); v.setUint32(0, sign, true); let p = 4; for (const [size, n] of rest) { if (size === 2) v.setUint16(p, n, true); else v.setUint32(p, n, true); p += size; } return new Uint8Array(v.buffer); };
  for (const [name, data] of files) {
    const n = new TextEncoder().encode(name), same = [[2, 0x800], [2, 0], [2, time], [2, day], [4, crc(data)], [4, data.length], [4, data.length], [2, n.length], [2, 0]];
    list.push(head(0x02014b50, [[2, 20], [2, 20], ...same, [2, 0], [2, 0], [2, 0], [4, 0], [4, at]]), n); const h = head(0x04034b50, [[2, 20], ...same]); out.push(h, n, data); at += h.length + n.length + data.length;
  }
  const size = list.reduce((n, p) => n + p.length, 0); return [...out, ...list, head(0x06054b50, [[2, 0], [2, 0], [2, files.length], [2, files.length], [4, size], [4, at], [2, 0]])];
}

/** What a person did to single frames, carried over when the frames are looked for again. store.last: { frames, skip, nudge, picked, back }, filled before each new look.
 *  grid: the columns and rows as a word, '' without them. While the grid stays the same an edit belongs to its cell and waits there while the cell is empty.
 *  In every other case it goes with its drawing, and only when that drawing is plainly the same one; else it is undone. lost: the old numbers of the frames whose edits were undone, 0 for one that was waiting.
 *  last.on, on: the frame in the picture. store.off: the places of empty cells that were left out and are not there with this grid; they stay left out when they come back. */
export function carry(store, frames, grid = '', back = null) {
  const skip = new Set(), nudge = {}, last = store.last, name = (f) => f.row + ' × ' + f.col, moved = (n) => !!n && !!(n[0] || n[1]), cells = (store.cells ||= new Map()), lost = []; let picked = -1, on = -1;
  const edited = (i) => last.skip.has(i) || moved(last.nudge[i]);
  if (grid && (store.grid ?? grid) === grid) {
    if (last) { last.frames.forEach((f, i) => { if (edited(i)) cells.set(name(f), { skip: last.skip.has(i), nudge: last.nudge[i] }); else cells.delete(name(f)); if (store.pick === name(f)) store.pick = null; }); if (last.picked >= 0) store.pick = name(last.frames[last.picked]); if (last.frames[last.on]) on = frames.findIndex((f) => name(f) === name(last.frames[last.on])); }
    frames.forEach((f, i) => { const e = cells.get(name(f)); if (e?.skip) skip.add(i); if (e?.nudge) nudge[i] = e.nudge; if (store.pick === name(f)) picked = i; });
  } else {
    if (last && !frames.length) return { skip, nudge, picked, on, lost }; // nothing found for the moment: all of it waits
    if (last) {
      const to = sameDrawings(last, { frames, back }), off = [], here = new Set(last.frames.map(name));
      last.frames.forEach((f, i) => { if (!edited(i) && last.picked !== i && last.on !== i) return; const j = to(i); if (last.picked === i) picked = j; if (last.on === i) on = j; if (!edited(i)) return; if (j < 0) { if (j === -1) lost.push(i + 1); else off.push(f.cell); return; } if (last.skip.has(i)) skip.add(j); if (moved(last.nudge[i])) nudge[j] = last.nudge[i]; });
      if ([...cells.keys()].some((k) => !here.has(k))) lost.push(0); picked = Math.max(-1, picked); on = Math.max(-1, on);
      for (const c of store.off || []) { const near = emptyAt(frames, c); if (near === -2) off.push(c); else if (near === -1) lost.push(0); else skip.add(near); } store.off = off;
    }
    cells.clear(); store.pick = null;
  }
  store.last = null; store.grid = grid; return { skip, nudge, picked, on, lost };
}
/** For the number of an old frame the number of the new one that holds the same drawing; -1 when none plainly does. The two share more than two thirds of their pixels, less than a tenth of
 *  the old drawing went to other new frames, and less than a tenth of the new one comes from other old frames. An empty cell is the same when its place is; -2 when nothing empty is left there. */
const size = (c) => (c[2] - c[0]) * (c[3] - c[1]), shared = (c, d) => Math.max(0, Math.min(c[2], d[2]) - Math.max(c[0], d[0])) * Math.max(0, Math.min(c[3], d[3]) - Math.max(c[1], d[1]));
function emptyAt(frames, cell) { const near = frames.map((f, j) => ({ j, n: f.blank ? shared(cell, f.cell) : 0 })).filter((q) => q.n).sort((x, y) => y.n - x.n)[0]; return !near ? -2 : near.n * 3 > size(cell) + size(frames[near.j].cell) ? near.j : -1; }
function sameDrawings(a, b) {
  const inkOf = ({ frames, back }) => frames.map((f) => { const on = new Uint8Array(f.width * f.height); let n = 0; if (!f.blank) for (let p = 0; p < on.length; p++) { const k = p * 4; if (f.data[k + 3] && !(back && f.data[k] === back[0] && f.data[k + 1] === back[1] && f.data[k + 2] === back[2])) { on[p] = 1; n++; } } return { f, on, n }; });
  const A = inkOf(a), B = inkOf(b), common = (p, q) => { const f = p.f, g = q.f; if (f.blank || g.blank) return 0; const x0 = Math.max(f.x, g.x), x1 = Math.min(f.x + f.width, g.x + g.width), y0 = Math.max(f.y, g.y), y1 = Math.min(f.y + f.height, g.y + g.height); let n = 0; for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) if (p.on[(y - f.y) * f.width + x - f.x] && q.on[(y - g.y) * g.width + x - g.x]) n++; return n; };
  return (i) => {
    const old = A[i];
    if (old.f.blank) return emptyAt(b.frames, old.f.cell);
    const parts = B.map((q) => common(old, q)), all = parts.reduce((n, v) => n + v, 0), j = parts.indexOf(Math.max(0, ...parts)); if (j < 0 || !parts[j]) return -1;
    if (parts[j] * 3 <= old.n + B[j].n || (all - parts[j]) * 10 >= old.n) return -1;
    return A.reduce((n, p, k) => n + (k === i ? 0 : common(p, B[j])), 0) * 10 >= B[j].n ? -1 : j;
  };
}

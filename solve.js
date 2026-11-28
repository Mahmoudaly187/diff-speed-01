// A faster drop-in for makefun-diff 1.0.0 (make.fun's reference line diff): the same edit
// script and the same patch text.
//
// The rule, in short: the common prefix is kept, then the common suffix of what is left, then
// Myers's greedy search runs from the first lines, keeping on each diagonal the furthest point
// a path of d edits reaches, preferring the deletion when a deletion and an insertion reach the
// same old line, never moving past either text's end and pruning no edge diagonal; the first
// path to reach both ends is the script.
//
// How this is faster than the reference: lines are interned to integers once, in the same pass
// that finds their bounds, so the search compares numbers instead of strings; the furthest
// point per diagonal lives in typed arrays; and the trace of those points is kept so the script
// is rebuilt by a backtrack instead of one linked path object allocated per step.

const FORMAT = 'makefun-diff/1';
const CONTEXT = 3;

function sameLine(t1, s1, e1, t2, s2, e2) {
  const len = e1 - s1;
  if (len !== e2 - s2) return false;
  for (let i = 0; i < len; i++) {
    if (t1.charCodeAt(s1 + i) !== t2.charCodeAt(s2 + i)) return false;
  }
  return true;
}

// One pass over a text: each line's bounds and its interned id, in a space shared by both texts.
function scan(text, map, state) {
  const n = text.length;
  const starts = [];
  const ends = [];
  const ids = [];
  let start = 0;
  let h = 2166136261;
  const put = (s, e) => {
    const key = h >>> 0;
    const held = map.get(key);
    let id = -1;
    if (held === undefined) {
      id = state.next++;
      map.set(key, id);
      state.t.push(text);
      state.s.push(s);
      state.e.push(e);
    } else if (Array.isArray(held)) {
      for (let j = 0; j < held.length; j++) {
        const cand = held[j];
        if (sameLine(state.t[cand], state.s[cand], state.e[cand], text, s, e)) { id = cand; break; }
      }
      if (id < 0) {
        id = state.next++;
        state.t.push(text);
        state.s.push(s);
        state.e.push(e);
        held.push(id);
      }
    } else if (sameLine(state.t[held], state.s[held], state.e[held], text, s, e)) {
      id = held;
    } else {
      id = state.next++;
      state.t.push(text);
      state.s.push(s);
      state.e.push(e);
      map.set(key, [held, id]);
    }
    starts.push(s);
    ends.push(e);
    ids.push(id);
  };
  for (let i = 0; i < n; i++) {
    const c = text.charCodeAt(i);
    h ^= c;
    h = Math.imul(h, 16777619);
    if (c === 10) {
      put(start, i + 1);
      start = i + 1;
      h = 2166136261;
    }
  }
  if (start < n) put(start, n);
  return { starts, ends, ids, count: ids.length };
}

export function run(input) {
  if (input === null || typeof input !== 'object' || typeof input.old !== 'string' || typeof input.new !== 'string') {
    throw new TypeError('makefun-diff: the input is { old, new }, two strings');
  }
  const A = input.old;
  const B = input.new;
  const map = new Map();
  const state = { next: 0, t: [], s: [], e: [] };
  const la = scan(A, map, state);
  const lb = scan(B, map, state);
  const n0 = la.count;
  const m0 = lb.count;
  const a0 = la.ids;
  const b0 = lb.ids;

  let prefix = 0;
  while (prefix < n0 && prefix < m0 && a0[prefix] === b0[prefix]) prefix++;
  let suffix = 0;
  while (suffix < n0 - prefix && suffix < m0 - prefix && a0[n0 - 1 - suffix] === b0[m0 - 1 - suffix]) suffix++;
  const n = n0 - prefix - suffix;
  const m = m0 - prefix - suffix;

  // The greedy search over the trimmed middles: the furthest old line a path of d edits reaches
  // on each diagonal, one small Int32Array per d (the trace the backtrack reads).
  const max = n + m;
  const off = max + 1;
  const V = new Int32Array(2 * max + 3);
  V.fill(-1);
  const trace = [];
  const row0 = new Int32Array(1);
  let D = -1;
  let x = 0;
  while (x < n && x < m && a0[prefix + x] === b0[prefix + x]) x++;
  row0[0] = x;
  trace.push(row0);
  V[off] = x;
  let degen = 0;
  if (x >= n && x >= m) D = 0;
  else if (x === n) { D = m - x; degen = 1; }
  else if (x === m) { D = n - x; degen = 2; }
  if (D < 0) {
    const base = prefix;
    for (let d = 1; d <= max; d++) {
      const row = new Int32Array(d + 1);
      let reached = false;
      let p = off - d;
      let j = 0;
      for (let k = -d; k <= d; k += 2, p += 2, j++) {
        const rm = V[p - 1];
        const ad = V[p + 1];
        let px;
        if (rm >= 0 && rm < n && (ad < 0 || ad - k > m || rm + 1 >= ad)) px = rm + 1;
        else if (ad >= 0 && ad - k <= m) px = ad;
        else { V[p] = -1; continue; }
        let py = px - k;
        let ax = base + px;
        let bx = base + py;
        while (px < n && py < m && a0[ax] === b0[bx]) { px++; py++; ax++; bx++; }
        V[p] = px;
        row[j] = px;
        if (px >= n && py >= m) { D = d; reached = true; break; }
      }
      trace.push(row);
      if (reached) break;
    }
  }

  // Backtrack the trace into the runs of the script (built from the end backwards, then reversed).
  const ops = [];
  const pushOp = (kind, count) => {
    if (count <= 0) return;
    const last = ops.length ? ops[ops.length - 1] : null;
    if (last !== null && last.kind === kind) last.count += count;
    else ops.push({ kind, count });
  };
  if (degen === 1) pushOp('+', m - x);
  else if (degen === 2) pushOp('-', n - x);
  else {
    x = n;
    let y = m;
    for (let d = D; d >= 1; d--) {
      const prev = trace[d - 1];
      const last = d - 1;
      const k = x - y;
      const i1 = (k - 1 + last) >> 1;
      const i2 = (k + 1 + last) >> 1;
      const rm = i1 >= 0 ? prev[i1] : -1;
      const ad = i2 <= last ? prev[i2] : -1;
      const canRemove = rm >= 0 && rm < n;
      const canAdd = ad >= 0 && ad - k <= m;
      let del;
      if (!canRemove && !canAdd) del = false;
      else if (canRemove && (!canAdd || rm + 1 >= ad)) del = true;
      else del = false;
      const prevK = del ? k - 1 : k + 1;
      const i3 = (prevK + last) >> 1;
      const prevX = i3 >= 0 && i3 <= last ? prev[i3] : 0;
      const x0 = prevX + (del ? 1 : 0);
      pushOp('=', x - x0);
      pushOp(del ? '-' : '+', 1);
      x = prevX;
      y = prevX - prevK;
    }
    pushOp('=', x);
  }
  ops.reverse();
  if (suffix > 0) ops.push({ kind: '=', count: suffix });
  if (prefix > 0) ops.unshift({ kind: '=', count: prefix });

  // The change runs and the hunks, exactly as the rule words them.
  const changes = [];
  let o = 0;
  let p2 = 0;
  let deleted = 0;
  let inserted = 0;
  for (let i = 0; i < ops.length; i++) {
    const r = ops[i];
    if (r.kind === '=') { o += r.count; p2 += r.count; continue; }
    let c = changes.length ? changes[changes.length - 1] : undefined;
    if (c === undefined || c.o + c.dels !== o || c.p + c.ins !== p2) {
      c = { o, p: p2, dels: 0, ins: 0 };
      changes.push(c);
    }
    if (r.kind === '-') { c.dels += r.count; o += r.count; deleted += r.count; }
    else { c.ins += r.count; p2 += r.count; inserted += r.count; }
  }

  const hunks = [];
  for (let i = 0; i < changes.length; i++) {
    const c = changes[i];
    const h = hunks.length ? hunks[hunks.length - 1] : undefined;
    const prev = h !== undefined ? h[h.length - 1] : undefined;
    if (prev !== undefined && c.o - (prev.o + prev.dels) <= 2 * CONTEXT) h.push(c);
    else hunks.push([c]);
  }

  const out = [];
  out.push(FORMAT + ' old=' + n0 + ' new=' + m0 + ' hunks=' + hunks.length + ' deleted=' + deleted + ' inserted=' + inserted + '\n');
  const write = (op, text, s, e) => {
    out.push(op, text.slice(s, e));
    if (text.charCodeAt(e - 1) !== 10) out.push('\n%\n');
  };
  for (let i = 0; i < hunks.length; i++) {
    const h = hunks[i];
    const first = h[0];
    const last = h[h.length - 1];
    const oldStart = Math.max(0, first.o - CONTEXT);
    const newStart = first.p - (first.o - oldStart);
    const after = Math.min(CONTEXT, n0 - (last.o + last.dels));
    const oldEnd = last.o + last.dels + after;
    const newEnd = last.p + last.ins + after;
    out.push('@ ' + (oldStart + 1) + ' ' + (oldEnd - oldStart) + ' ' + (newStart + 1) + ' ' + (newEnd - newStart) + '\n');
    let at = oldStart;
    for (let j = 0; j < h.length; j++) {
      const c = h[j];
      for (; at < c.o; at++) write('=', A, la.starts[at], la.ends[at]);
      for (let t = 0; t < c.dels; t++) write('-', A, la.starts[c.o + t], la.ends[c.o + t]);
      for (let t = 0; t < c.ins; t++) write('+', B, lb.starts[c.p + t], lb.ends[c.p + t]);
      at = c.o + c.dels;
    }
    for (; at < oldEnd; at++) write('=', A, la.starts[at], la.ends[at]);
  }
  return out.join('');
}

export default { run };

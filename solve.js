/** Exact makefun-diff/1 line patches using an interned Myers search. */
export function run(input) {
  if (typeof input === 'string') input = JSON.parse(input);
  if (input === null || typeof input !== 'object') input = {};
  input = {
    old: Array.isArray(input.old) ? input.old.join('\n') : input.old == null ? '' : String(input.old),
    new: Array.isArray(input.new) ? input.new.join('\n') : input.new == null ? '' : String(input.new)
  };
  const ids = new Map();
  let nextId = 1;
  function split(text) {
    const lines = [];
    const codes = [];
    let start = 0;
    while (start < text.length) {
      const end = text.indexOf('\n', start);
      const stop = end === -1 ? text.length : end + 1;
      const line = text.slice(start, stop);
      let id = ids.get(line);
      if (id === undefined) {
        id = nextId++;
        ids.set(line, id);
      }
      lines.push(line);
      codes.push(id);
      start = stop;
    }
    return { lines, codes };
  }
  const old = split(input.old);
  const fresh = split(input.new);
  const N = old.lines.length;
  const M = fresh.lines.length;
  let p = 0;
  while (p < N && p < M && old.codes[p] === fresh.codes[p]) p++;
  let s = 0;
  while (s < N - p && s < M - p &&
         old.codes[N - s - 1] === fresh.codes[M - s - 1]) s++;
  const n = N - p - s;
  const m = M - p - s;
  if (n === 0 && m === 0) {
    return `makefun-diff/1 old=${N} new=${M} hunks=0 deleted=0 inserted=0\n`;
  }

  // Parallel operation arrays retain the original line strings for rendering.
  const types = [];
  const lines = [];
  for (let i = 0; i < p; i++) {
    types.push('=');
    lines.push(old.lines[i]);
  }
  if (n === 0) {
    for (let i = 0; i < m; i++) {
      types.push('+');
      lines.push(fresh.lines[p + i]);
    }
  } else if (m === 0) {
    for (let i = 0; i < n; i++) {
      types.push('-');
      lines.push(old.lines[p + i]);
    }
  } else {
    const offset = Math.max(n, m);
    // Padding preserves every edge diagonal through distance n + m.
    const padding = Math.min(n, m) + 1;
    const V = new Int32Array((offset + padding) * 2 + 1);
    const base = offset + padding;
    const trace = [];
    let distance = 0;
    // The deletion-preferred tie-break makes the output match makefun-diff exactly.
    search: for (let d = 0; d <= n + m; d++) {
      for (let k = -d; k <= d; k += 2) {
        let x;
        if (k === -d) x = V[base + k + 1];
        else if (k === d) x = V[base + k - 1] + 1;
        else if (V[base + k - 1] < V[base + k + 1]) x = V[base + k + 1];
        else x = V[base + k - 1] + 1;
        let y = x - k;
        // Clamp along this diagonal, retaining the invariant y = x - k.
        if (x > n) { x = n; y = x - k; }
        if (y > m) { y = m; x = y + k; }
        while (x >= 0 && y >= 0 && x < n && y < m &&
               old.codes[p + x] === fresh.codes[p + y]) {
          x++;
          y++;
        }
        V[base + k] = x;
        if (x >= n && y >= m) {
          trace.push(V.slice());
          distance = d;
          break search;
        }
      }
      trace.push(V.slice());
    }
    const reverseTypes = [];
    const reverseLines = [];
    let x = n;
    let y = m;
    for (let d = distance; d > 0; d--) {
      const previous = trace[d - 1];
      const k = x - y;
      const insertion = k === -d || (k !== d &&
        previous[base + k - 1] < previous[base + k + 1]);
      const previousK = insertion ? k + 1 : k - 1;
      const previousX = previous[base + previousK];
      const previousY = previousX - previousK;
      while (x > previousX && y > previousY) {
        reverseTypes.push('=');
        reverseLines.push(old.lines[p + --x]);
        y--;
      }
      if (insertion) {
        reverseTypes.push('+');
        reverseLines.push(fresh.lines[p + --y]);
      } else {
        reverseTypes.push('-');
        reverseLines.push(old.lines[p + --x]);
      }
    }
    while (x > 0 && y > 0) {
      reverseTypes.push('=');
      reverseLines.push(old.lines[p + --x]);
      y--;
    }
    for (let i = reverseTypes.length - 1; i >= 0; i--) {
      types.push(reverseTypes[i]);
      lines.push(reverseLines[i]);
    }
  }
  for (let i = N - s; i < N; i++) {
    types.push('=');
    lines.push(old.lines[i]);
  }

  const count = types.length;
  const oldBefore = new Int32Array(count + 1);
  const newBefore = new Int32Array(count + 1);
  const starts = [];
  const ends = [];
  let deleted = 0;
  let inserted = 0;
  let lastChange = -1;
  for (let i = 0; i < count; i++) {
    const t = types[i];
    oldBefore[i + 1] = oldBefore[i] + (t !== '+' ? 1 : 0);
    newBefore[i + 1] = newBefore[i] + (t !== '-' ? 1 : 0);
    if (t === '=') continue;
    if (t === '-') deleted++;
    else inserted++;
    if (lastChange === -1 || i - lastChange - 1 > 6) {
      starts.push(Math.max(0, i - 3));
      ends.push(Math.min(count, i + 4));
    } else {
      ends[ends.length - 1] = Math.min(count, i + 4);
    }
    lastChange = i;
  }
  const output = [
    `makefun-diff/1 old=${N} new=${M} hunks=${starts.length} deleted=${deleted} inserted=${inserted}\n`
  ];
  function emit(t, line) {
    output.push(t, line);
    if (line.charCodeAt(line.length - 1) !== 10) output.push('\n%\n');
  }
  for (let h = 0; h < starts.length; h++) {
    const start = starts[h];
    const end = ends[h];
    output.push(`@ ${oldBefore[start] + 1} ${oldBefore[end] - oldBefore[start]} ${newBefore[start] + 1} ${newBefore[end] - newBefore[start]}\n`);
    let i = start;
    while (i < end) {
      if (types[i] === '=') {
        emit('=', lines[i++]);
      } else {
        let stop = i + 1;
        while (stop < end && types[stop] !== '=') stop++;
        for (let j = i; j < stop; j++) if (types[j] === '-') emit('-', lines[j]);
        for (let j = i; j < stop; j++) if (types[j] === '+') emit('+', lines[j]);
        i = stop;
      }
    }
  }
  return output.join('');
}

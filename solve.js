/** Exact makefun-diff/1 line patches using an interned Myers search (optimized). */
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
  const oldCodes = old.codes;
  const freshCodes = fresh.codes;
  const oldLines = old.lines;
  const freshLines = fresh.lines;
  let p = 0;
  while (p < N && p < M && oldCodes[p] === freshCodes[p]) p++;
  let s = 0;
  while (s < N - p && s < M - p &&
         oldCodes[N - s - 1] === freshCodes[M - s - 1]) s++;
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
    lines.push(oldLines[i]);
  }
  if (n === 0) {
    for (let i = 0; i < m; i++) {
      types.push('+');
      lines.push(freshLines[p + i]);
    }
  } else if (m === 0) {
    for (let i = 0; i < n; i++) {
      types.push('-');
      lines.push(oldLines[p + i]);
    }
  } else {
    // Fast path: the middle regions share no line at all, so the shortest
    // script deletes every old line and inserts every new line. Any shortest
    // script renders identically here (one change run, deletions before
    // insertions), so skipping the search is exact.
    let disjoint = true;
    const seen = new Set();
    for (let i = 0; i < n; i++) seen.add(oldCodes[p + i]);
    for (let j = 0; j < m; j++) {
      if (seen.has(freshCodes[p + j])) { disjoint = false; break; }
    }
    if (disjoint) {
      for (let i = 0; i < n; i++) {
        types.push('-');
        lines.push(oldLines[p + i]);
      }
      for (let j = 0; j < m; j++) {
        types.push('+');
        lines.push(freshLines[p + j]);
      }
    } else {
      const offset = Math.max(n, m);
      // Padding preserves every edge diagonal through distance n + m.
      const padding = Math.min(n, m) + 1;
      const V = new Int32Array((offset + padding) * 2 + 1);
      const base = offset + padding;
      // Compact trace: at step d store only V[base-d-1 .. base+d+1]
      // (length 2d+3). Entries outside the valid k range were never written
      // and read as 0, exactly as the oversized array did, so backtracking
      // with these windows reproduces the full-slice trace bit for bit.
      const trace = [];
      let distance = 0;
      // The deletion-preferred tie-break makes the output match makefun-diff exactly.
      search: for (let d = 0; d <= n + m; d++) {
        for (let k = -d; k <= d; k += 2) {
          const bk = base + k;
          let x;
          if (k === -d) x = V[bk + 1];
          else if (k === d) x = V[bk - 1] + 1;
          else if (V[bk - 1] < V[bk + 1]) x = V[bk + 1];
          else x = V[bk - 1] + 1;
          let y = x - k;
          // Clamp along this diagonal, retaining the invariant y = x - k.
          if (x > n) { x = n; y = x - k; }
          if (y > m) { y = m; x = y + k; }
          while (x < n && y < m && oldCodes[p + x] === freshCodes[p + y]) {
            x++;
            y++;
          }
          V[bk] = x;
          if (x >= n && y >= m) {
            trace.push(V.slice(base - d - 1, base + d + 2));
            distance = d;
            break search;
          }
        }
        trace.push(V.slice(base - d - 1, base + d + 2));
      }
      const reverseTypes = [];
      const reverseLines = [];
      let x = n;
      let y = m;
      for (let d = distance; d > 0; d--) {
        // trace[d-1] covers k in [-d, d]; index for diagonal k is k + d.
        const previous = trace[d - 1];
        const k = x - y;
        const insertion = k === -d || (k !== d &&
          previous[k + d - 1] < previous[k + d + 1]);
        const previousK = insertion ? k + 1 : k - 1;
        const previousX = previous[previousK + d];
        const previousY = previousX - previousK;
        while (x > previousX && y > previousY) {
          reverseTypes.push('=');
          reverseLines.push(oldLines[p + --x]);
          y--;
        }
        if (insertion) {
          reverseTypes.push('+');
          reverseLines.push(freshLines[p + --y]);
        } else {
          reverseTypes.push('-');
          reverseLines.push(oldLines[p + --x]);
        }
      }
      while (x > 0 && y > 0) {
        reverseTypes.push('=');
        reverseLines.push(oldLines[p + --x]);
        y--;
      }
      for (let i = reverseTypes.length - 1; i >= 0; i--) {
        types.push(reverseTypes[i]);
        lines.push(reverseLines[i]);
      }
    }
  }
  for (let i = N - s; i < N; i++) {
    types.push('=');
    lines.push(oldLines[i]);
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

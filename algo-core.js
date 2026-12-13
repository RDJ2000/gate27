/* Pure algorithms behind the Algorithms simulators. No DOM, testable with node. */
(function (root) {
  /* ---------- growth rates: log2 of f(n), so huge values compare safely ---------- */
  const lg = Math.log2;
  const lgFact = (n) => { let s = 0; for (let i = 2; i <= n; i++) s += lg(i); return s; };
  /* each entry: [name, n => log2(f(n))] */
  const GROWTH = [
    ["1", () => 0], ["log log n", (n) => lg(lg(lg(n)))], ["log n", (n) => lg(lg(n))], ["(log n)²", (n) => 2 * lg(lg(n))],
    ["√n", (n) => lg(n) / 2], ["n", (n) => lg(n)], ["n log n", (n) => lg(n) + lg(lg(n))], ["n²", (n) => 2 * lg(n)],
    ["n³", (n) => 3 * lg(n)], ["n^(log n)", (n) => lg(n) * lg(n)], ["2ⁿ", (n) => n], ["3ⁿ", (n) => n * lg(3)],
    ["n!", (n) => lgFact(n)], ["nⁿ", (n) => n * lg(n)], ["2^(2ⁿ)", (n) => 2 ** n],
  ];
  function order(names, n) {
    return GROWTH.filter((g) => names.includes(g[0])).map(([name, f]) => ({ name, l2: f(n) })).sort((a, b) => a.l2 - b.l2);
  }

  /* ---------- master theorem: T(n) = a T(n/b) + Θ(n^k log^p n) ---------- */
  function master(a, b, k, p = 0) {
    const e = Math.log(a) / Math.log(b), eps = 1e-9;
    const pw = (x) => (Math.abs(x - Math.round(x)) < eps ? String(Math.round(x)) : x.toFixed(3));
    const nk = (x) => (Math.abs(x) < eps ? "" : Math.abs(x - 1) < eps ? "n" : "n^" + pw(x));
    const lgp = (q) => (Math.abs(q) < eps ? "" : Math.abs(q - 1) < eps ? "log n" : "log^" + pw(q) + " n");
    const join = (...s) => s.filter(Boolean).join(" ") || "1";
    if (e > k + eps) return { kase: 1, e, ans: "Θ(" + nk(e) + ")", why: `log_b a = ${pw(e)} > k = ${k}: the leaves dominate.` };
    if (Math.abs(e - k) <= eps) {
      if (p > -1) return { kase: 2, e, ans: "Θ(" + join(nk(k), lgp(p + 1)) + ")", why: `log_b a = k = ${k}: every level costs about the same, and there are log n levels.` };
      if (Math.abs(p + 1) < eps) return { kase: 2, e, ans: "Θ(" + join(nk(k), "log log n") + ")", why: "log_b a = k and p = −1." };
      return { kase: 2, e, ans: "Θ(" + join(nk(k)) + ")", why: "log_b a = k and p < −1." };
    }
    return { kase: 3, e, ans: "Θ(" + join(nk(k), p >= 0 ? lgp(p) : "") + ")", why: `log_b a = ${pw(e)} < k = ${k}: the root dominates (regularity holds for polynomial f).` };
  }
  /* T(n) = a T(n − b) + Θ(n^k) */
  function subtract(a, b, k) {
    if (a < 1) return "Θ(" + (k ? "n^" + k : "1") + ")";
    if (a === 1) return "Θ(n^" + (k + 1) + ")";
    return "Θ(" + (k ? "n^" + k + " · " : "") + a + "^(n/" + b + "))";
  }

  /* ---------- searching ---------- */
  function bsearch(arr, key) {
    let lo = 0, hi = arr.length - 1; const steps = [];
    while (lo <= hi) {
      const mid = Math.floor((lo + hi) / 2);
      const c = arr[mid] === key ? "found" : arr[mid] < key ? "go right" : "go left";
      steps.push({ lo, hi, mid, v: arr[mid], c });
      if (c === "found") return { steps, at: mid };
      if (c === "go right") lo = mid + 1; else hi = mid - 1;
    }
    return { steps, at: -1 };
  }

  /* ---------- hashing (open addressing or chaining) ---------- */
  function hashInsert(keys, m, method, m2 = 7) {
    const T = Array(m).fill(null), chains = Array.from({ length: m }, () => []), log = [];
    const mod = (x) => ((x % m) + m) % m;
    for (const k of keys) {
      const h = mod(k);
      if (method === "chain") { chains[h].push(k); log.push({ k, probes: [h], slot: h }); continue; }
      const h2 = 1 + (((k % m2) + m2) % m2);
      const probes = [];
      let slot = -1;
      for (let i = 0; i < m; i++) {
        const s = method === "linear" ? mod(h + i) : method === "quadratic" ? mod(h + i * i) : mod(h + i * h2);
        probes.push(s);
        if (T[s] === null) { T[s] = k; slot = s; break; }
      }
      log.push({ k, probes, slot, h2: method === "double" ? h2 : undefined });
    }
    return { table: T, chains, log };
  }

  /* ---------- sorting tracers ---------- */
  function sortTrace(input, algo) {
    const a = [...input], snaps = []; let cmp = 0, swp = 0;
    const swap = (i, j) => { if (i !== j) { [a[i], a[j]] = [a[j], a[i]]; swp++; } };
    const snap = (note, mark = []) => snaps.push({ arr: [...a], note, mark });
    const n = a.length;
    if (algo === "insertion") {
      for (let i = 1; i < n; i++) {
        const key = a[i]; let j = i - 1;
        while (j >= 0 && (cmp++, a[j] > key)) { a[j + 1] = a[j]; j--; swp++; }
        a[j + 1] = key; snap(`insert ${key} at index ${j + 1}`, [j + 1]);
      }
    } else if (algo === "selection") {
      for (let i = 0; i < n - 1; i++) {
        let m = i; for (let j = i + 1; j < n; j++) { cmp++; if (a[j] < a[m]) m = j; }
        swap(i, m); snap(`minimum ${a[i]} to index ${i}`, [i, m]);
      }
    } else if (algo === "bubble") {
      for (let i = 0; i < n - 1; i++) {
        let any = false;
        for (let j = 0; j < n - 1 - i; j++) { cmp++; if (a[j] > a[j + 1]) { swap(j, j + 1); any = true; } }
        snap(`pass ${i + 1}: ${a[n - 1 - i]} settles at the end`, [n - 1 - i]);
        if (!any) { snaps[snaps.length - 1].note += " (no swaps: stop early)"; break; }
      }
    } else if (algo === "quick") {
      const qs = (lo, hi) => {
        if (lo >= hi) return;
        const p = a[hi]; let i = lo - 1;
        for (let j = lo; j < hi; j++) { cmp++; if (a[j] <= p) { i++; swap(i, j); } }
        swap(i + 1, hi);
        snap(`partition [${lo}..${hi}] around pivot ${p} → index ${i + 1}`, [i + 1]);
        qs(lo, i); qs(i + 2, hi);
      };
      qs(0, n - 1);
    } else if (algo === "merge") {
      const ms = (lo, hi) => {
        if (lo >= hi) return;
        const mid = Math.floor((lo + hi) / 2); ms(lo, mid); ms(mid + 1, hi);
        const L = a.slice(lo, mid + 1), R = a.slice(mid + 1, hi + 1); let i = 0, j = 0, k = lo;
        while (i < L.length && j < R.length) { cmp++; a[k++] = L[i] <= R[j] ? L[i++] : R[j++]; }
        while (i < L.length) a[k++] = L[i++]; while (j < R.length) a[k++] = R[j++];
        snap(`merge [${lo}..${mid}] and [${mid + 1}..${hi}]`, Array.from({ length: hi - lo + 1 }, (_, t) => lo + t));
      };
      ms(0, n - 1);
    } else if (algo === "heap") {
      const sift = (i, size) => {
        for (;;) { const l = 2 * i + 1, r = l + 1; let big = i;
          if (l < size) { cmp++; if (a[l] > a[big]) big = l; }
          if (r < size) { cmp++; if (a[r] > a[big]) big = r; }
          if (big === i) return; swap(i, big); i = big; }
      };
      for (let i = Math.floor(n / 2) - 1; i >= 0; i--) sift(i, n);
      snap("build max-heap (bottom-up)", [0]);
      for (let e = n - 1; e > 0; e--) { swap(0, e); sift(0, e); snap(`move max ${a[e]} to index ${e}, sift down`, [e]); }
    }
    return { snaps, cmp, swp, out: a };
  }
  function inversions(a) { let c = 0; for (let i = 0; i < a.length; i++) for (let j = i + 1; j < a.length; j++) if (a[i] > a[j]) c++; return c; }

  /* ---------- greedy ---------- */
  function huffman(freqs) { // [[sym, f]] → codes; ties broken by creation order (leaves first, in input order)
    let id = 0;
    let nodes = freqs.map(([s, f]) => ({ f, s, id: id++ }));
    const merges = [];
    while (nodes.length > 1) {
      nodes.sort((x, y) => x.f - y.f || x.id - y.id);
      const [x, y] = nodes.splice(0, 2);
      const z = { f: x.f + y.f, l: x, r: y, id: id++ };
      merges.push([x.f, y.f, z.f]); nodes.push(z);
    }
    const codes = {};
    const walk = (t, c) => { if (t.s !== undefined) { codes[t.s] = c || "0"; return; } walk(t.l, c + "0"); walk(t.r, c + "1"); };
    walk(nodes[0], "");
    const total = freqs.reduce((s, [sym, f]) => s + f * codes[sym].length, 0), sum = freqs.reduce((s, x) => s + x[1], 0);
    return { codes, merges, total, avg: total / sum };
  }
  function activities(list) { // [[name, start, finish]]
    const s = [...list].sort((x, y) => x[2] - y[2]); const pick = []; let end = -Infinity;
    for (const a of s) if (a[1] >= end) { pick.push(a); end = a[2]; }
    return { sorted: s, pick };
  }
  function fracKnap(items, W) { // [[name, w, v]]
    const s = [...items].sort((x, y) => y[2] / y[1] - x[2] / x[1]); let cap = W, val = 0; const take = [];
    for (const [n, w, v] of s) { if (cap <= 0) break; const t = Math.min(1, cap / w); take.push([n, t]); val += t * v; cap -= t * w; }
    return { order: s, take, val };
  }

  /* ---------- dynamic programming ---------- */
  function lcs(x, y) {
    const m = x.length, n = y.length, L = Array.from({ length: m + 1 }, () => Array(n + 1).fill(0));
    for (let i = 1; i <= m; i++) for (let j = 1; j <= n; j++) L[i][j] = x[i - 1] === y[j - 1] ? L[i - 1][j - 1] + 1 : Math.max(L[i - 1][j], L[i][j - 1]);
    let i = m, j = n, s = ""; const path = [];
    while (i > 0 && j > 0) { if (x[i - 1] === y[j - 1]) { s = x[i - 1] + s; path.push([i, j]); i--; j--; } else if (L[i - 1][j] >= L[i][j - 1]) i--; else j--; }
    return { L, len: L[m][n], s, path };
  }
  function knap01(w, v, W) {
    const n = w.length, K = Array.from({ length: n + 1 }, () => Array(W + 1).fill(0));
    for (let i = 1; i <= n; i++) for (let c = 0; c <= W; c++) K[i][c] = Math.max(K[i - 1][c], w[i - 1] <= c ? K[i - 1][c - w[i - 1]] + v[i - 1] : -Infinity);
    const take = []; let c = W;
    for (let i = n; i > 0; i--) if (K[i][c] !== K[i - 1][c]) { take.unshift(i - 1); c -= w[i - 1]; }
    return { K, best: K[n][W], take };
  }
  function mcm(d) { // matrices A1..An with Ai = d[i-1] x d[i]
    const n = d.length - 1, M = Array.from({ length: n + 1 }, () => Array(n + 1).fill(0)), S = Array.from({ length: n + 1 }, () => Array(n + 1).fill(0));
    for (let len = 2; len <= n; len++) for (let i = 1; i + len - 1 <= n; i++) {
      const j = i + len - 1; M[i][j] = Infinity;
      for (let k = i; k < j; k++) { const c = M[i][k] + M[k + 1][j] + d[i - 1] * d[k] * d[j]; if (c < M[i][j]) { M[i][j] = c; S[i][j] = k; } }
    }
    const par = (i, j) => (i === j ? "A" + i : "(" + par(i, S[i][j]) + par(S[i][j] + 1, j) + ")");
    return { M, S, best: M[1][n], order: par(1, n) };
  }
  function lnds(a) { // longest non-decreasing subsequence, O(n^2) with reconstruction
    const L = a.map(() => 1), P = a.map(() => -1);
    for (let i = 0; i < a.length; i++) for (let j = 0; j < i; j++) if (a[j] <= a[i] && L[j] + 1 > L[i]) { L[i] = L[j] + 1; P[i] = j; }
    let b = 0; L.forEach((x, i) => { if (x > L[b]) b = i; });
    const seq = []; for (let i = b; i >= 0; i = P[i]) seq.unshift(a[i]);
    return { len: a.length ? L[b] : 0, seq, L };
  }

  /* ---------- graphs ---------- */
  function parseGraph(text, directed) { // lines/commas: "A B 4" or "A-B 4" or "A->B"
    const edges = [], V = new Set();
    text.split(/[\n,;]+/).map((s) => s.trim()).filter(Boolean).forEach((s) => {
      const m = s.match(/^(\w+)\s*(?:->|-|\s)\s*(\w+)(?:\s*[:=]?\s*(-?[\d.]+))?$/);
      if (!m) return;
      const [, u, v, w] = m; V.add(u); V.add(v); edges.push({ u, v, w: w === undefined ? 1 : +w });
    });
    const verts = [...V].sort();
    const adj = Object.fromEntries(verts.map((x) => [x, []]));
    edges.forEach((e) => { adj[e.u].push({ to: e.v, w: e.w }); if (!directed) adj[e.v].push({ to: e.u, w: e.w }); });
    Object.values(adj).forEach((l) => l.sort((a, b) => (a.to < b.to ? -1 : a.to > b.to ? 1 : 0)));
    return { verts, edges, adj, directed };
  }
  function bfs(g, s) {
    const dist = { [s]: 0 }, par = { [s]: null }, order = [s], q = [s], nonTree = [];
    while (q.length) { const u = q.shift();
      for (const { to } of g.adj[u]) { if (!(to in dist)) { dist[to] = dist[u] + 1; par[to] = u; order.push(to); q.push(to); } } }
    return { order, dist, par };
  }
  function dfs(g, s) {
    const d = {}, f = {}, par = {}, cls = []; let t = 0; const order = [];
    const visit = (u) => { d[u] = ++t; order.push(u);
      for (const { to } of g.adj[u]) {
        if (!(to in d)) { par[to] = u; cls.push([u, to, "tree"]); visit(to); }
        else if (g.directed) cls.push([u, to, !(to in f) ? "back" : d[u] < d[to] ? "forward" : "cross"]);
        else if (par[u] !== to && d[to] < d[u]) cls.push([u, to, "back"]);
      }
      f[u] = ++t; };
    const roots = [s, ...g.verts.filter((x) => x !== s)];
    roots.forEach((r) => { if (!(r in d)) { par[r] = null; visit(r); } });
    return { order, d, f, par, cls };
  }
  function topo(g) { // Kahn, smallest available first; null if a cycle exists
    const indeg = Object.fromEntries(g.verts.map((v) => [v, 0]));
    g.edges.forEach((e) => indeg[e.v]++);
    const ready = g.verts.filter((v) => !indeg[v]), out = [];
    while (ready.length) { ready.sort(); const u = ready.shift(); out.push(u);
      for (const { to } of g.adj[u]) if (--indeg[to] === 0) ready.push(to); }
    return out.length === g.verts.length ? out : null;
  }
  function kruskal(g) {
    const P = Object.fromEntries(g.verts.map((v) => [v, v]));
    const find = (x) => (P[x] === x ? x : (P[x] = find(P[x])));
    const sorted = [...g.edges].sort((a, b) => a.w - b.w), steps = []; let total = 0;
    for (const e of sorted) { const a = find(e.u), b = find(e.v);
      if (a !== b) { P[a] = b; total += e.w; steps.push({ ...e, take: true }); } else steps.push({ ...e, take: false }); }
    return { steps, total, tree: steps.filter((s) => s.take) };
  }
  function prim(g, s) {
    const inT = new Set([s]), tree = []; let total = 0;
    while (inT.size < g.verts.length) {
      let best = null;
      for (const u of inT) for (const { to, w } of g.adj[u]) if (!inT.has(to) && (!best || w < best.w || (w === best.w && to < best.v))) best = { u, v: to, w };
      if (!best) break;
      inT.add(best.v); tree.push(best); total += best.w;
    }
    return { tree, total };
  }
  function dijkstra(g, s) {
    const D = Object.fromEntries(g.verts.map((v) => [v, Infinity])), P = {}; D[s] = 0;
    const done = new Set(), rows = [];
    while (done.size < g.verts.length) {
      let u = null; for (const v of g.verts) if (!done.has(v) && (u === null || D[v] < D[u])) u = v;
      if (u === null || D[u] === Infinity) break;
      done.add(u);
      for (const { to, w } of g.adj[u]) if (!done.has(to) && D[u] + w < D[to]) { D[to] = D[u] + w; P[to] = u; } // finalised vertices are never updated
      rows.push({ pick: u, D: { ...D } });
    }
    return { D, P, rows };
  }
  function bellmanFord(g, s) {
    const D = Object.fromEntries(g.verts.map((v) => [v, Infinity])), P = {}; D[s] = 0;
    const E = g.directed ? g.edges : g.edges.flatMap((e) => [e, { u: e.v, v: e.u, w: e.w }]);
    const passes = [];
    for (let i = 1; i < g.verts.length; i++) {
      let ch = false;
      for (const e of E) if (D[e.u] + e.w < D[e.v]) { D[e.v] = D[e.u] + e.w; P[e.v] = e.u; ch = true; }
      passes.push({ ...D }); if (!ch) break;
    }
    const neg = E.some((e) => D[e.u] + e.w < D[e.v]);
    return { D, P, passes, neg };
  }
  function floyd(g) {
    const V = g.verts, n = V.length, ix = Object.fromEntries(V.map((v, i) => [v, i]));
    const M = Array.from({ length: n }, (_, i) => Array.from({ length: n }, (_, j) => (i === j ? 0 : Infinity)));
    g.edges.forEach((e) => { M[ix[e.u]][ix[e.v]] = Math.min(M[ix[e.u]][ix[e.v]], e.w); if (!g.directed) M[ix[e.v]][ix[e.u]] = Math.min(M[ix[e.v]][ix[e.u]], e.w); });
    const stages = [M.map((r) => [...r])];
    for (let k = 0; k < n; k++) { for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) if (M[i][k] + M[k][j] < M[i][j]) M[i][j] = M[i][k] + M[k][j]; stages.push(M.map((r) => [...r])); }
    return { V, stages, M };
  }

  const api = { GROWTH, order, master, subtract, bsearch, hashInsert, sortTrace, inversions, huffman, activities, fracKnap, lcs, knap01, mcm, lnds, parseGraph, bfs, dfs, topo, kruskal, prim, dijkstra, bellmanFord, floyd };
  if (typeof module !== "undefined") module.exports = api;
  root.ALGO = api;
})(typeof window !== "undefined" ? window : globalThis);

/* Shared drawing helper for the graph simulators: vertices on a circle, edges with weights,
   highlighted edges (key "u|v", either direction for undirected graphs) and per-vertex labels. */
(function (root) {
  let uid = 0;
  function drawGraph(svg, g, opts = {}) {
    const W = Math.max(280, svg.clientWidth || 520), H = Math.min(360, Math.max(240, W * 0.6));
    svg.setAttribute("viewBox", `0 0 ${W} ${H}`); svg.setAttribute("height", H);
    const n = g.verts.length, cx = W / 2, cy = H / 2, R = Math.min(W, H) / 2 - 34;
    const P = {}; g.verts.forEach((v, i) => { const a = -Math.PI / 2 + (2 * Math.PI * i) / n; P[v] = [cx + R * Math.cos(a), cy + R * Math.sin(a)]; });
    const hi = opts.hi || new Set(), lab = opts.label || {}, id = "ah" + uid++;
    const isHi = (e) => hi.has(e.u + "|" + e.v) || (!g.directed && hi.has(e.v + "|" + e.u));
    let s = `<defs><marker id="${id}" viewBox="0 0 10 10" refX="10" refY="5" markerUnits="userSpaceOnUse" markerWidth="11" markerHeight="11" orient="auto"><path d="M0 0L10 5L0 10z" fill="context-stroke"/></marker></defs>`;
    const pairs = new Set(g.edges.map((e) => e.u + "|" + e.v));
    g.edges.forEach((e) => {
      if (e.u === e.v) return;
      const [x1, y1] = P[e.u], [x2, y2] = P[e.v], dx = x2 - x1, dy = y2 - y1, L = Math.hypot(dx, dy) || 1, r = 17;
      const nx = -dy / L, ny = dx / L; // unit normal (left of the direction u → v)
      const off = g.directed && pairs.has(e.v + "|" + e.u) ? 6 : 0; // two-way pair: draw as parallel lines
      const sx = x1 + (dx / L) * r + nx * off, sy = y1 + (dy / L) * r + ny * off, ex = x2 - (dx / L) * r + nx * off, ey = y2 - (dy / L) * r + ny * off;
      const on = isHi(e);
      s += `<line x1="${sx}" y1="${sy}" x2="${ex}" y2="${ey}" stroke="${on ? "var(--c)" : "currentColor"}" stroke-width="${on ? 4 : 1.5}" opacity="${on ? 1 : 0.45}" ${g.directed ? `marker-end="url(#${id})"` : ""}/>`;
      if (opts.weights !== false) { const k = off ? 16 : 9, t = off ? 0.42 : 0.5, mx = x1 + dx * t + nx * k, my = y1 + dy * t + ny * k; s += `<text x="${mx}" y="${my + 4}" text-anchor="middle" font-size="12" font-weight="700" style="paint-order:stroke;stroke:var(--soft);stroke-width:4px">${e.w}</text>`; }
    });
    g.verts.forEach((v) => {
      const [x, y] = P[v];
      s += `<circle cx="${x}" cy="${y}" r="16" fill="var(--bg)" stroke="var(--c)" stroke-width="3"/><text x="${x}" y="${y + 5}" text-anchor="middle" font-weight="800" font-size="14">${v}</text>`;
      if (lab[v] !== undefined) { const ox = x - cx, oy = y - cy, l = Math.hypot(ox, oy) || 1; s += `<text x="${x + (ox / l) * 30}" y="${y + (oy / l) * 30 + 4}" text-anchor="middle" font-size="12" font-weight="700" fill="var(--c)" style="fill:var(--c)">${lab[v]}</text>`; }
    });
    svg.innerHTML = s;
  }
  root.AUI = { drawGraph };
})(window);

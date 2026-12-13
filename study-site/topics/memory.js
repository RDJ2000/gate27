TOPICS.push({
  id: "memory",
  name: "Memory management",
  short: "Memory",
  color: "red",
  what: "Partitions and fragmentation, paging and page-table sizes, multilevel tables, the TLB and effective access time, and segmentation.",

  idea: `<div class="two"><div class="idea">
    <p>A program thinks it owns a neat, continuous strip of addresses starting at 0. Physical RAM is a shared car park. <b>Paging</b> cuts the program into equal <b>pages</b> and RAM into equal <b>frames</b>, so any page can park in any free frame. The <b>page table</b> is the valet's ledger: page 5 is in frame 912.</p>
    <p>An address splits in two: the high bits pick the <b>page</b>, the low bits are the <b>offset</b> inside it. Translation swaps the page number for a frame number and keeps the offset unchanged.</p>
    <p>Looking in the ledger costs an extra memory access, so the CPU keeps a tiny cache of recent lookups: the <b>TLB</b>.</p>
  </div><div>
    <svg viewBox="0 0 400 170" width="100%" role="img" aria-label="Logical address page number p and offset d; p indexes the page table to get frame f; physical address is f followed by d">
      <defs><marker id="ar3" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path d="M0 0L10 5L0 10z" fill="currentColor"/></marker></defs>
      <g stroke="var(--c)" stroke-width="3" fill="var(--bg)"><rect x="10" y="20" width="70" height="36"/><rect x="80" y="20" width="60" height="36"/><rect x="250" y="120" width="70" height="36"/><rect x="320" y="120" width="60" height="36"/><rect x="170" y="10" width="60" height="110"/></g>
      <rect x="170" y="62" width="60" height="22" fill="var(--c)"/>
      <g text-anchor="middle" font-weight="700"><text x="45" y="43">p</text><text x="110" y="43">d</text><text x="285" y="143">f</text><text x="350" y="143">d</text><text x="200" y="78" style="fill:var(--on)">f</text></g>
      <g stroke="currentColor" stroke-width="2" fill="none" marker-end="url(#ar3)"><path d="M45 56V73H166"/><path d="M234 73H285V116"/><path d="M110 56V100Q110 160 200 160H316" stroke-dasharray="4 4"/></g>
      <g font-size="12"><text x="10" y="14">logical address</text><text x="174" y="134">page table</text><text x="250" y="114">physical address</text><text x="120" y="152">offset copied</text></g>
    </svg>
  </div></div>`,

  sim: {
    html: `<div class="sim">
      <h3 style="margin-top:0">Address and page-table calculator</h3>
      <div class="row"><label for="pg-l">Logical address bits</label><input id="pg-l" type="number" min="8" max="64" value="32">
        <label for="pg-p">Physical address bits</label><input id="pg-p" type="number" min="8" max="64" value="30">
        <label for="pg-s">Page size</label><select id="pg-s"></select>
        <label for="pg-e">PTE bytes</label><input id="pg-e" type="number" min="1" max="16" value="4"></div>
      <div class="stats" id="pg-out"></div>
      <div id="pg-bar"></div>
      <h3>TLB effective access time</h3>
      <div class="row"><label for="tl-h">Hit ratio</label><input id="tl-h" type="number" step="0.01" min="0" max="1" value="0.8">
        <label for="tl-t">TLB ns</label><input id="tl-t" type="number" min="0" value="20"><label for="tl-m">Memory ns</label><input id="tl-m" type="number" min="1" value="100">
        <label for="tl-k">Levels</label><input id="tl-k" type="number" min="1" max="6" value="1"></div>
      <div class="stats" id="tl-out"></div>
      <h3>First, best, worst and next fit</h3>
      <div class="row"><label for="ft-h">Holes (KB)</label><input id="ft-h" value="150, 350, 200, 500, 250" style="width:16em"><label for="ft-r">Requests (KB)</label><input id="ft-r" value="210, 120, 330, 240" style="width:14em"></div>
      <div class="scroll"><table style="margin-top:10px"><thead><tr><th>Request</th><th>First fit</th><th>Best fit</th><th>Worst fit</th><th>Next fit</th></tr></thead><tbody id="ft-out"></tbody></table></div>
      <p class="mute small">Holes are numbered H1, H2… from low addresses. A placed request shrinks its hole by its size. "waits" means no single hole was big enough.</p>
    </div>`,
    init(root) {
      const g = (s) => root.querySelector(s);
      g("#pg-s").innerHTML = [9, 10, 11, 12, 13, 14, 16, 21, 22].map((b) => `<option value="${b}"${b === 12 ? " selected" : ""}>${OS.human(2 ** b)}</option>`).join("");
      const cell = (k, v, sub) => `<div><span>${k}</span><b class="big">${v}</b>${sub ? `<div class="small mute">${sub}</div>` : ""}</div>`;
      const pg = () => {
        const L = +g("#pg-l").value, P = +g("#pg-p").value, d = +g("#pg-s").value, e = Math.max(1, +g("#pg-e").value);
        const pn = Math.max(0, L - d), fn = Math.max(0, P - d), x = Math.floor(Math.log2((2 ** d) / e));
        const levels = x > 0 ? Math.ceil(pn / x) : "–";
        g("#pg-out").innerHTML = cell("Offset bits", d) + cell("Page number bits", pn, "2^" + pn + " pages") + cell("Frame number bits", fn, "2^" + fn + " frames") + cell("Single-level table", OS.human(2 ** pn * e)) + cell("Entries per page", "2^" + x) + cell("Levels so each table fits a page", levels);
        const w = (b) => (b / Math.max(L, 1)) * 100;
        const split = [];
        let rem = pn;
        if (x > 0) { const first = pn - x * (levels - 1); if (first > 0) split.push(first); for (let i = 1; i < levels; i++) split.push(x); } else split.push(pn);
        g("#pg-bar").innerHTML = `<div class="gantt" aria-label="Logical address split">${split.map((b, i) => `<div style="flex:${b};background:${["#0a5cff", "#7a3fd0", "#0096a8", "#00a05a", "#b07800", "#d6336c"][i % 6]}">${b > 2 ? "L" + (i + 1) + " " : ""}${b}</div>`).join("")}<div style="flex:${d};background:#e6261f">offset ${d}</div></div><p class="small mute">${levels > 1 ? "Outer level gets the leftover bits; inner levels index one page of " + 2 ** x + " entries each." : "One level is enough: the whole table fits in a page, or no multilevel split is needed."}</p>`;
      };
      const tl = () => {
        const h = Math.min(1, Math.max(0, +g("#tl-h").value)), t = +g("#tl-t").value, m = +g("#tl-m").value, k = Math.max(1, +g("#tl-k").value);
        const hit = t + m, miss = t + (k + 1) * m, eat = h * hit + (1 - h) * miss;
        g("#tl-out").innerHTML = cell("TLB hit costs", hit + " ns") + cell("TLB miss costs", miss + " ns") + cell("EAT", +eat.toFixed(2) + " ns", `${h} × ${hit} + ${+(1 - h).toFixed(4)} × ${miss}`) + cell("Slowdown vs no paging", +((eat / m - 1) * 100).toFixed(1) + "%");
      };
      const nums = (s) => s.split(/[\s,]+/).map(Number).filter((n) => n > 0).slice(0, 12);
      const fit = () => {
        const H = nums(g("#ft-h").value), Rq = nums(g("#ft-r").value);
        const cols = ["first", "best", "worst", "next"].map((how) => {
          const holes = [...H]; let last = 0;
          return Rq.map((r) => {
            const ok = holes.map((h, i) => [h, i]).filter(([h]) => h >= r);
            if (!ok.length) return "waits";
            let pick;
            if (how === "first") pick = ok[0];
            else if (how === "best") pick = ok.reduce((a, b) => (b[0] < a[0] ? b : a));
            else if (how === "worst") pick = ok.reduce((a, b) => (b[0] > a[0] ? b : a));
            else pick = ok.find(([, i]) => i >= last) || ok[0];
            holes[pick[1]] -= r; last = pick[1];
            return `H${pick[1] + 1} <span class="mute small">(${pick[0]} → ${holes[pick[1]]})</span>`;
          });
        });
        g("#ft-out").innerHTML = Rq.map((r, k) => `<tr><td><b>${r}</b></td>${cols.map((c) => `<td${c[k] === "waits" ? ' class="badline"' : ""}>${c[k]}</td>`).join("")}</tr>`).join("");
      };
      root.querySelectorAll("#pg-l,#pg-p,#pg-s,#pg-e").forEach((el) => el.addEventListener("input", pg));
      root.querySelectorAll("#tl-h,#tl-t,#tl-m,#tl-k").forEach((el) => el.addEventListener("input", tl));
      root.querySelectorAll("#ft-h,#ft-r").forEach((el) => el.addEventListener("input", fit));
      pg(); tl(); fit();
    },
  },

  examples: [
    { title: "Size of a single-level page table", q: "32-bit logical addresses, 4 KB pages, 4-byte page-table entries. How big is the page table of one process?",
      steps: ["4 KB = 2<sup>12</sup>, so 12 offset bits and 32 − 12 = 20 page-number bits.", "2<sup>20</sup> entries × 4 B = 2<sup>22</sup> B."], ans: "4 MB per process (which is why we page the page table)." },
    { title: "How many levels?", q: "48-bit virtual addresses, 4 KB pages, 8-byte entries. Every page-table piece must fit in one page. How many levels?",
      steps: ["Page-number bits: 48 − 12 = 36.", "Entries per page: 4096 / 8 = 512 = 2<sup>9</sup>, so each level resolves 9 bits.", "⌈36 / 9⌉ = 4."], ans: "4 levels (the x86-64 layout)." },
    { title: "Effective access time with a TLB", q: "TLB lookup 20 ns, memory access 100 ns, hit ratio 80%, single-level page table.",
      steps: ["Hit: 20 + 100 = 120 ns.", "Miss: 20 + 100 (page table) + 100 (data) = 220 ns.", "EAT = 0.8 × 120 + 0.2 × 220 = 96 + 44."], ans: "140 ns" },
    { title: "Internal fragmentation", q: "A process of 10,500 bytes runs with 4 KB pages. How much space is wasted in its last page?",
      steps: ["10,500 / 4,096 = 2.56, so 3 pages are needed.", "The third page holds 10,500 − 8,192 = 2,308 bytes.", "4,096 − 2,308 = 1,788."], ans: "1,788 bytes" },
  ],

  traps: [
    ["Bits vs bytes", "A 4 KB page gives 12 offset bits. Keep entries, sizes and bit counts apart: 2<sup>20</sup> entries × 4 B is 4 MB, not 4 Mb."],
    ["PTE size can be derived", "If not given, PTE needs at least frame-number bits plus valid/dirty/protection bits, rounded up to whole bytes in many questions."],
    ["Levels: round up", "Outer level gets the leftover bits. 36 bits with 9 per level is 4; 38 bits would be 5 (outer level of 2 bits)."],
    ["EAT conventions", "Some questions skip the TLB time on a miss, or overlap TLB and memory lookups. Use exactly what the question describes."],
    ["Paging and fragmentation", "Paging removes external fragmentation, not internal. Segmentation is the reverse."],
    ["Inverted tables", "Size ∝ number of frames. One table for the whole system, not one per process."],
  ],

  quiz: [
    { type: "nat", q: "32-bit logical addresses, 8 KB pages, 4-byte entries. Single-level page-table size in MB?", ans: 2, why: "32 − 13 = 19 bits → 2<sup>19</sup> × 4 B = 2 MB." },
    { type: "nat", q: "Physical memory is 64 MB with 4 KB frames. How many bits in a frame number?", ans: 14, why: "64 MB / 4 KB = 2<sup>26</sup> / 2<sup>12</sup> = 2<sup>14</sup> frames." },
    { type: "nat", q: "TLB 10 ns, memory 100 ns, hit ratio 0.9, single-level table. EAT in ns?", ans: 120, why: "0.9 × 110 + 0.1 × 210 = 99 + 21 = 120." },
    { type: "nat", q: "39-bit virtual address, 4 KB pages, 8-byte entries, each table fits one page. Number of levels?", ans: 3, why: "27 page-number bits, 9 per level: 3." },
    { type: "mcq", q: "Paging eliminates:", opts: ["Internal fragmentation", "External fragmentation", "Both", "Neither"], ans: 1, why: "Any free frame fits any page. The last page can still be partly empty (internal)." },
    { type: "mcq", q: "The size of an inverted page table is proportional to:", opts: ["The virtual address space", "The number of processes", "Physical memory", "The TLB size"], ans: 2, why: "One entry per physical frame." },
  ],
});

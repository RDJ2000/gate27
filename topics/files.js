TOPICS.push({
  id: "files",
  name: "File systems",
  short: "Files",
  color: "amber",
  what: "How a file's blocks are found on disk (contiguous, linked, FAT, indexed and inodes), maximum file size, free-space tracking, directories and links.",

  idea: `<div class="two"><div class="idea">
    <p>A disk is a long row of numbered lockers (<b>blocks</b>). A file is a set of lockers holding its contents in order. The file system's job is to remember which lockers, and in which order.</p>
    <p><b>Contiguous</b>: lockers 40 to 49, in a row. Fast, but finding 10 adjacent empty lockers gets hard. <b>Linked</b>: each locker holds a note naming the next one. No gaps problem, but reaching the 50th locker means opening 49 first. <b>Indexed</b>: one extra locker holds the full list. An <b>inode</b> is an index with a few direct entries, plus entries that point to lists, lists of lists, and lists of lists of lists, so small files stay cheap and huge files are possible.</p>
  </div><div>
    <svg viewBox="0 0 380 200" width="100%" role="img" aria-label="Inode with direct pointers to data blocks, a single indirect pointer to a block of pointers, and a double indirect pointer to a block of pointer blocks">
      <g stroke="var(--c)" stroke-width="3" fill="var(--bg)"><rect x="10" y="10" width="90" height="180" rx="4"/></g>
      <g stroke="currentColor" stroke-width="1.5" fill="none"><path d="M10 40H100M10 70H100M10 100H100M10 130H100M10 160H100"/></g>
      <g font-size="12"><text x="18" y="30">attributes</text><text x="18" y="60">direct</text><text x="18" y="90">direct …</text><text x="18" y="120">single ind.</text><text x="18" y="150">double ind.</text><text x="18" y="180">triple ind.</text></g>
      <g fill="var(--c)"><rect x="150" y="40" width="34" height="20" rx="3"/><rect x="150" y="70" width="34" height="20" rx="3"/><rect x="290" y="112" width="34" height="20" rx="3"/><rect x="335" y="112" width="34" height="20" rx="3"/><rect x="335" y="160" width="34" height="20" rx="3"/></g>
      <g stroke="currentColor" stroke-width="2" fill="var(--soft)"><rect x="190" y="104" width="60" height="36" rx="3"/><rect x="150" y="146" width="44" height="36" rx="3"/><rect x="250" y="152" width="50" height="36" rx="3"/></g>
      <g stroke="currentColor" stroke-width="1.5" fill="none"><path d="M100 55H148M100 80H148M100 115H188M250 122H288M100 150H148M194 164H248M300 170H333"/></g>
      <g font-size="11"><text x="150" y="35">data</text><text x="196" y="99">n pointers</text><text x="292" y="106">data</text></g>
    </svg>
    <div class="analogy">With block size B and pointer size p, one block of pointers holds n = B / p entries. Single indirect adds n blocks, double n², triple n³.</div>
  </div></div>`,

  sim: {
    html: `<div class="sim">
      <div class="row"><label for="in-b">Block size</label><select id="in-b"></select><label for="in-p">Pointer bytes</label><input id="in-p" type="number" min="1" max="16" value="4"></div>
      <div class="row" style="margin-top:10px"><label for="in-d">Direct</label><input id="in-d" type="number" min="0" max="64" value="12"><label for="in-s">Single indirect</label><input id="in-s" type="number" min="0" max="4" value="1"><label for="in-dd">Double</label><input id="in-dd" type="number" min="0" max="4" value="1"><label for="in-t">Triple</label><input id="in-t" type="number" min="0" max="4" value="1"></div>
      <div class="stats" id="in-out"></div>
      <div id="in-bars"></div>
      <h3>Where is byte X of the file?</h3>
      <div class="row"><label for="in-x">Byte offset</label><input id="in-x" type="number" min="0" value="5000000" style="width:12em"></div>
      <p id="in-where" style="font-size:18px"></p>
    </div>`,
    init(root) {
      const g = (s) => root.querySelector(s);
      g("#in-b").innerHTML = [9, 10, 11, 12, 13, 14, 16].map((b) => `<option value="${2 ** b}"${b === 10 ? " selected" : ""}>${OS.human(2 ** b)}</option>`).join("");
      const run = () => {
        const B = +g("#in-b").value, p = Math.max(1, +g("#in-p").value), n = Math.floor(B / p);
        const D = +g("#in-d").value, S = +g("#in-s").value, Dd = +g("#in-dd").value, T = +g("#in-t").value;
        const parts = [["Direct", D, D, 0], ["Single", S * n, S, 1], ["Double", Dd * n ** 2, Dd, 2], ["Triple", T * n ** 3, T, 3]];
        const total = parts.reduce((s, x) => s + x[1], 0);
        g("#in-out").innerHTML = `<div><span>Pointers per block (n)</span><b class="big">${n}</b></div><div><span>Max data blocks</span><b class="big">${total.toLocaleString()}</b></div><div><span>Max file size</span><b class="big">${OS.human(total * B)}</b><div class="small mute">${(total * B).toLocaleString()} bytes</div></div>`;
        g("#in-bars").innerHTML = parts.map(([k, v]) => `<div class="row" style="flex-wrap:nowrap;margin:4px 0"><b style="width:64px;flex:none">${k}</b><div style="flex:1;background:var(--bg);border-radius:4px"><div style="height:22px;border-radius:4px;background:var(--c);width:${total ? Math.max(v ? 0.6 : 0, (v / total) * 100) : 0}%"></div></div><span class="small" style="width:12em;flex:none;text-align:right">${OS.human(v * B)}</span></div>`).join("") + `<p class="small mute">Almost all of the capacity comes from the deepest indirect level, so in a "max file size" question the smaller terms barely move the answer, but GATE still wants them added.</p>`;
        const x = Math.max(0, +g("#in-x").value || 0), blk = Math.floor(x / B);
        let rest = blk, where = null;
        for (const [k, v, cnt, lvl] of parts) { if (rest < v) { where = [k, lvl, rest]; break; } rest -= v; }
        g("#in-where").innerHTML = where ? `Byte ${x.toLocaleString()} is in file block <b>${blk.toLocaleString()}</b>, reached through the <b>${where[0].toLowerCase()}</b> ${where[1] ? "indirect pointers" : "pointers"} (block ${where[2].toLocaleString()} of that region). With the inode already in memory, reading it takes <b>${where[1] + 1}</b> disk read${where[1] ? "s" : ""}: ${where[1] ? where[1] + " index block" + (where[1] > 1 ? "s" : "") + " + " : ""}1 data block.` : `<span class="badline">Past the largest file this inode can describe.</span>`;
      };
      root.querySelectorAll("input,select").forEach((el) => el.addEventListener("input", run));
      run();
    },
  },

  examples: [
    { title: "Maximum file size with an inode", q: "Block size 1 KB, disk addresses 4 bytes. The inode has 12 direct pointers and one each of single, double and triple indirect. Maximum file size?",
      steps: ["n = 1024 / 4 = 256 pointers per block.", "Blocks: 12 + 256 + 256<sup>2</sup> + 256<sup>3</sup> = 12 + 256 + 65,536 + 16,777,216 = 16,843,020.", "× 1 KB = 16,843,020 KB."], ans: "16,843,020 KB, about 16 GB (the triple indirect alone gives exactly 16 GB). This is the calculator's default." },
    { title: "Size of a free-space bitmap", q: "A 16 GB disk with 4 KB blocks uses a bit vector. How big is the bitmap?",
      steps: ["Blocks = 2<sup>34</sup> / 2<sup>12</sup> = 2<sup>22</sup>.", "One bit each: 2<sup>22</sup> bits = 2<sup>19</sup> bytes."], ans: "512 KB" },
    { title: "Size of a FAT", q: "A 1 GB disk, 1 KB blocks, 4-byte FAT entries. Size of the FAT?",
      steps: ["Blocks = 2<sup>30</sup> / 2<sup>10</sup> = 2<sup>20</sup>.", "Entries × 4 B = 2<sup>22</sup> B."], ans: "4 MB" },
    { title: "Reading the middle of a linked file", q: "Linked allocation, nothing cached. How many disk reads to read the 50th block of a file, given the directory entry in memory?",
      steps: ["Only block 1's address is known.", "Each block must be read to learn the next one's address: blocks 1, 2, …, 50."], ans: "50 reads. With FAT cached in memory it is 1." },
  ],

  traps: [
    ["Count indirect blocks only if asked", "Max file size counts data blocks. The index blocks themselves take extra disk space, which some questions ask for separately."],
    ["Pointer size from disk size", "If only the disk size is given, pointer bits = log₂(number of blocks), rounded up to whole bytes when the question says so."],
    ["Linked allocation loses bytes", "Usable data per block is B − p, so file size and offsets shift."],
    ["Bits vs bytes in bitmaps", "One bit per block. Divide by 8 for bytes."],
    ["Deleting with links", "Deleting a hard link only lowers the link count. A soft link to a deleted file dangles."],
    ["Disk reads include index blocks", "Reaching a byte through double indirect costs 2 index reads plus the data read, plus the inode if it is not cached."],
  ],

  quiz: [
    { type: "nat", q: "Block 512 B, pointer 4 B, 8 direct, 1 single and 1 double indirect pointer. Maximum file size in KB?", ans: 8260, why: "n = 128. Blocks: 8 + 128 + 16,384 = 16,520. × 0.5 KB = 8,260 KB." },
    { type: "nat", q: "Bitmap size in KB for a 1 GB disk with 4 KB blocks?", ans: 32, why: "2<sup>18</sup> blocks → 2<sup>18</sup> bits = 2<sup>15</sup> B = 32 KB." },
    { type: "mcq", q: "Which allocation method supports fast direct access and has no external fragmentation?", opts: ["Contiguous", "Linked", "Indexed", "None"], ans: 2, why: "Contiguous fragments; linked is slow for direct access." },
    { type: "mcq", q: "File A has a hard link H and a soft link S. A is deleted. Then:", opts: ["Both H and S still work", "H works, S dangles", "S works, H dangles", "Both dangle"], ans: 1, why: "H names the same inode (count 2 → 1). S stores the path \"A\", which no longer exists." },
    { type: "nat", q: "Linked allocation with nothing cached. Disk reads to read the 20th block of a file, given its first block's address?", ans: 20, why: "Blocks 1 to 19 are read to follow the chain, then block 20." },
    { type: "mcq", q: "Contiguous allocation mainly suffers from:", opts: ["Internal fragmentation", "External fragmentation", "Slow sequential access", "Large index overhead"], ans: 1, why: "Free space breaks into holes too small for new files." },
  ],
});

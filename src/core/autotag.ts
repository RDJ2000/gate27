/**
 * Keyword-based subject/topic suggestions. Runs locally on extracted question text; only the resulting
 * subject/topic (never the text) is uploaded. Tags are suggestions with tagSource "auto" and can always be changed.
 */
import { isValidTag } from "./syllabus";

interface Rule {
  subject: string;
  topic: string | null;
  /** Case-insensitive; matches add weight. */
  words: (string | RegExp)[];
  weight?: number;
}

const R = (subject: string, topic: string | null, words: (string | RegExp)[], weight = 1): Rule => ({ subject, topic, words, weight });

const RULES: Rule[] = [
  // Networks
  R("Networks", "TCP", ["tcp", "congestion window", "slow start", "three-way", "sequence number", "ssthresh", /\brtt\b/]),
  R("Networks", "IPv4 and CIDR", ["ip address", "subnet", "cidr", "netmask", "ipv4", "subnet mask"]),
  R("Networks", "Routing", ["routing table", "distance vector", "link state", "ospf", "bgp", "rip protocol", "router "]),
  R("Networks", "Data link", ["csma", "ethernet", "frame", "sliding window", "stop-and-wait", "go-back-n", "selective repeat", "hamming", "crc", "bridge"]),
  R("Networks", "DNS", ["dns", "domain name"]),
  R("Networks", "HTTP", ["http", "web server", "persistent connection"]),
  R("Networks", "UDP", ["udp"]),
  R("Networks", "ARP", [/\barp\b/]),
  R("Networks", "DHCP", ["dhcp"]),
  R("Networks", "ICMP", ["icmp"]),
  R("Networks", "SMTP", ["smtp", "pop3", "imap"]),
  R("Networks", "FTP", [/\bftp\b/]),
  R("Networks", "Switching", ["circuit switching", "packet switching", "transmission delay", "link bandwidth"]),
  R("Networks", null, ["network", "packet", "bandwidth", "protocol", "mac address"], 0.5),
  // Operating system
  R("Operating system", "Deadlock", ["deadlock", "banker", "resource allocation graph", "safe state"]),
  R("Operating system", "Scheduling", ["scheduling", "round robin", "turnaround time", "waiting time", "sjf", "burst time", "preemptive", "fcfs", "priority"], 1),
  R("Operating system", "Synchronization", ["semaphore", "mutex", "critical section", "monitor", "race condition", "peterson", "busy waiting", /\bwait\(|\bsignal\(/]),
  R("Operating system", "Virtual memory", ["page fault", "page replacement", "demand paging", "lru", "tlb", "thrashing", "belady", "virtual memory"]),
  R("Operating system", "Memory management", ["paging", "segmentation", "page table", "fragmentation", "frame", "memory allocation", "first fit", "best fit"]),
  R("Operating system", "File systems", ["inode", "file system", "directory", "disk block", "fat ", "file allocation"]),
  R("Operating system", "Processes", ["fork()", "fork(", "process", "thread", "context switch", "system call", "kernel"], 0.7),
  R("Operating system", "I/O and disk scheduling", ["disk scheduling", "scan algorithm", "sstf", "c-scan", "seek time", "dma", "interrupt"]),
  // Databases
  R("Databases", "SQL", [/\bselect\b[\s\S]*\bfrom\b/, "group by", "sql", "insert into", "natural join", "having count", "nested quer"]),
  R("Databases", "Normalization", ["normal form", "bcnf", "3nf", "2nf", "functional dependenc", "functional dependenc", "relation r", "relations r", "candidate key", "lossless", "decomposition", "closure of"]),
  R("Databases", "Transactions and concurrency", ["transaction", "serializab", "two-phase locking", "2pl", "schedule", "conflict", "recoverable", "deadlock prevention", "timestamp"]),
  R("Databases", "Relational algebra", ["relational algebra", "projection", "natural join", "selection operator", "tuple relational", "relational calculus"]),
  R("Databases", "Indexing", ["b+ tree", "b+ tree", "b-tree", "index", "hash index", "block", "sparse", "dense"], 0.8),
  R("Databases", "ER model", ["er diagram", "entity", "cardinality", "weak entity", "relationship set"]),
  R("Databases", "Relational model", ["relation schema", "foreign key", "primary key", "integrity constraint"]),
  // Computer organization
  R("Computer organization", "Cache", ["cache", "hit ratio", "miss", "set associative", "direct mapped", "write-through", "write back", "line size"]),
  R("Computer organization", "Pipelining", ["pipeline", "hazard", "stall", "forwarding", "speedup", "clock cycle", "cpi", "branch prediction"]),
  R("Computer organization", "Addressing modes", ["addressing mode", "indirect", "base register", "indexed", "relative addressing", "immediate"]),
  R("Computer organization", "Instruction formats", ["instruction format", "opcode", "instruction set", "risc", "cisc", "register file"]),
  R("Computer organization", "ALU and number representation", ["ieee 754", "floating point", "mantissa", "two's complement", "overflow", "booth", "carry flag", "adder"]),
  R("Computer organization", "Memory hierarchy", ["main memory", "memory hierarchy", "access time", "dram", "sram", "interleav"]),
  R("Computer organization", "Control unit", ["microprogram", "control word", "hardwired", "microinstruction", "control unit"]),
  R("Computer organization", "I/O interface", ["i/o", "dma controller", "interrupt-driven", "polling", "bus"], 0.6),
  R("Computer organization", "Magnetic disk", ["rotational latency", "sector", "cylinder", "track", "rpm"], 1),
  // Digital logic
  R("Digital logic", "K-maps", ["k-map", "karnaugh", "prime implicant", "minimal sum", "minimal product", "don't care", "minterm", "maxterm"]),
  R("Digital logic", "Tabular method", ["quine", "mccluskey", "tabular"]),
  R("Digital logic", "Sequential circuits", ["flip-flop", "flip flop", "latch", "counter", "shift register", "state diagram", "clock pulse", "sequential circuit", "mealy", "moore"]),
  R("Digital logic", "Combinational circuits", ["gates may have propagation", "circuit shown", "gate delay", "multiplexer", "mux", "decoder", "encoder", "full adder", "half adder", "logic gate", "nand", "nor gate", "combinational", "propagation delay of gate"]),
  R("Digital logic", "Boolean algebra", ["boolean", "sum of products", "canonical", "de morgan", "xor"]),
  R("Digital logic", "Number representation", ["binary", "hexadecimal", "octal", "gray code", "bcd", "signed magnitude", "1's complement"], 0.7),
  // Theory of computation
  R("Theory of computation", "Finite automata", ["dfa", "nfa", "finite automat", "minimal dfa", "epsilon"]),
  R("Theory of computation", "Regular expressions", ["regular expression", "regex"]),
  R("Theory of computation", "Regular language properties", ["pumping lemma", "regular language", "closure propert", "myhill"], 0.8),
  R("Theory of computation", "CFG", ["context-free grammar", "cfg", "ambiguous", "chomsky", "derivation", "production"], 0.9),
  R("Theory of computation", "PDA", ["pushdown", "pda", "stack automat", "deterministic context-free", "dcfl"]),
  R("Theory of computation", "Turing machines", ["turing machine", "recursively enumerable", "decidab", "recursive language", "linear bounded"]),
  R("Theory of computation", "Undecidability", ["undecidable", "halting problem", "rice", "reduction", "np-complete", "np-hard", "p = np"]),
  // Compilers
  R("Compilers", "Parsing", ["parser", "ll(1)", "lr(0)", "slr", "lalr", "lr(1)", "first and follow", "shift-reduce", "recursive descent", "parse table", "handle", "leftmost derivation"]),
  R("Compilers", "Lexical analysis", ["lexical", "lexeme", "token", "scanner", "lexical analyser", "lexical analyzer"]),
  R("Compilers", "Syntax-directed translation", ["syntax-directed", "syntax directed", "attribute", "semantic action", "annotated parse", "l-attributed", "s-attributed"]),
  R("Compilers", "Intermediate code", ["three-address", "three address", "intermediate code", "quadruple", "triple", "basic block", "control flow graph"]),
  R("Compilers", "Optimization", ["optimization", "common subexpression", "dead code", "constant folding", "loop invariant", "register allocation", "peephole"]),
  R("Compilers", "Data flow", ["live variable", "reaching definition", "available expression", "data flow", "dataflow", "liveness"]),
  R("Compilers", "Runtime environments", ["activation record", "symbol table", "runtime stack", "calling convention", "static scope", "dynamic scope"]),
  // Algorithms
  R("Algorithms", "Dynamic programming", ["dynamic programming", "memoization", "optimal substructure", "knapsack", "longest common subsequence", "matrix chain", "edit distance"]),
  R("Algorithms", "Greedy", ["greedy", "huffman", "activity selection", "kruskal", "prim's", "fractional knapsack", "minimum spanning"]),
  R("Algorithms", "Graph algorithms", ["dijkstra", "bellman", "floyd", "shortest path", "bfs", "dfs", "topological", "strongly connected", "depth first", "breadth first", "adjacency"], 0.9),
  R("Algorithms", "Sorting", ["quicksort", "quick sort", "merge sort", "heap sort", "heapsort", "insertion sort", "bubble sort", "selection sort", "radix", "counting sort", "sorting algorithm", "inversions"]),
  R("Algorithms", "Recurrences", ["recurrence", "master theorem", "t(n)"]),
  R("Algorithms", "Complexity", ["time complexity", "asymptotic", "big-o", "big o", "θ(", "ω(", "o(n", "worst case"], 0.8),
  R("Algorithms", "Divide and conquer", ["divide and conquer", "strassen", "binary search", "closest pair"]),
  R("Algorithms", "Hashing", ["hash function", "hash table", "collision", "open addressing", "chaining", "load factor", "linear probing", "quadratic probing"]),
  R("Algorithms", "Searching", ["linear search", "binary search", "searching"], 0.7),
  // Programming and DS
  R("Programming and DS", "Pointers", ["pointer", "*p", "&x", "malloc", "->", "dereference", "int *", "char *"]),
  R("Programming and DS", "Recursion", ["recursive function", "recursion", "recursively", "return fn(", "stack overflow"]),
  R("Programming and DS", "Trees", ["binary tree", "tree traversal", "inorder", "preorder", "postorder", "height of", "complete binary", "full binary", "avl", "leaf nodes", "internal nodes"]),
  R("Programming and DS", "BSTs", ["binary search tree", "bst", "avl", "red-black", "red black"]),
  R("Programming and DS", "Heaps", ["heap", "min-heap", "max-heap", "min heap", "max heap", "binary heap", "priority queue", "heapify", "build-heap"]),
  R("Programming and DS", "Linked lists", ["linked list", "singly", "doubly", "circular list", "node *next"]),
  R("Programming and DS", "Stacks", ["stack", "push", "pop", "infix", "postfix", "prefix"], 0.9),
  R("Programming and DS", "Queues", ["queue", "enqueue", "dequeue", "circular queue", "deque"]),
  R("Programming and DS", "Graphs", ["adjacency matrix", "adjacency list", "undirected graph", "directed graph"], 0.6),
  R("Programming and DS", "Output tracing", ["output of the following", "what is the output", "printf", "main()", "int main", "for (", "while (", "#include", "return 0", "void "], 0.5),
  // Discrete maths
  R("Discrete maths", "Graph theory", ["chromatic", "planar", "euler", "hamiltonian", "spanning tree", "bipartite", "vertices", "edges", "connected graph", "matching", "clique"]),
  R("Discrete maths", "Propositional logic", ["propositional", "tautology", "contradiction", "satisfiable", "logically equivalent", "implies", "↔", "¬"]),
  R("Discrete maths", "First-order logic", ["first-order", "∀", "∃", "predicate logic", "quantifier"]),
  R("Discrete maths", "Combinatorics", ["permutation", "combination", "number of ways", "pigeonhole", "inclusion-exclusion", "binomial", "arrangements", "derangement"]),
  R("Discrete maths", "Sets and relations", ["equivalence relation", "partial order", "poset", "hasse", "reflexive", "symmetric", "transitive", "cartesian", "power set"]),
  R("Discrete maths", "Groups and lattices", ["group", "subgroup", "abelian", "lattice", "cyclic", "semigroup", "monoid", "boolean algebra"], 0.7),
  R("Discrete maths", "Functions", ["injective", "surjective", "bijective", "one-to-one", "onto function"]),
  R("Discrete maths", "Recurrence relations", ["recurrence relation", "generating function", "closed form"]),
  // Engineering maths
  R("Engineering maths", "Linear algebra", ["matrix", "eigenvalue", "eigenvector", "determinant", "rank of", "linear system", "singular", "invertible", "vector space", "basis"]),
  R("Engineering maths", "Probability", ["probability", "random variable", "expected value", "expectation", "variance", "distribution", "bayes", "independent events", "dice", "coin"]),
  R("Engineering maths", "Statistics", ["mean", "median", "standard deviation", "mode of"], 0.4),
  R("Engineering maths", "Calculus", ["integral", "derivative", "limit", "lim ", "differentiable", "continuous", "taylor", "maxima", "minima", "∫"]),
  R("Engineering maths", "Numerical methods", ["newton-raphson", "bisection", "trapezoidal", "simpson", "numerical", "iteration method"]),
];

export interface AutoTag {
  subject: string;
  topic: string | null;
  confidence: number; // 0..1, rough
}

/** NFKC folds the math italics used in GATE PDFs (𝑥, 𝑓, 𝑃) back to plain letters. */
const lc = (s: string) => ` ${s.normalize("NFKC").toLowerCase().replace(/\s+/g, " ")} `;

function score(text: string, rule: Rule): number {
  let n = 0;
  for (const w of rule.words) {
    if (typeof w === "string") {
      const needle = w.toLowerCase();
      let i = text.indexOf(needle);
      while (i >= 0 && n < 6) {
        n += 1;
        i = text.indexOf(needle, i + needle.length);
      }
    } else if (w.test(text)) n += 1;
  }
  return n * (rule.weight ?? 1);
}

/** Best subject and topic for a question's text, or null when nothing matches. GA questions are Aptitude. */
export function autoTag(text: string, section: "GA" | "CS"): AutoTag | null {
  if (section === "GA") return { subject: "Aptitude", topic: null, confidence: 0.95 };
  const t = lc(text);
  const bySubject = new Map<string, number>();
  const scored: { rule: Rule; s: number }[] = [];
  for (const rule of RULES) {
    const s = score(t, rule);
    if (s <= 0) continue;
    scored.push({ rule, s });
    bySubject.set(rule.subject, (bySubject.get(rule.subject) ?? 0) + s);
  }
  if (!scored.length) return null;
  const ranked = [...bySubject.entries()].sort((a, b) => b[1] - a[1]);
  const [subject, top] = ranked[0];
  const total = ranked.reduce((s, [, v]) => s + v, 0);
  const inSubject = scored.filter((x) => x.rule.subject === subject).sort((a, b) => b.s - a.s);
  const best = inSubject[0];
  const topic = best.rule.topic && isValidTag(subject, best.rule.topic) ? best.rule.topic : null;
  // Confidence: how dominant the subject is, damped when evidence is thin.
  const confidence = Math.min(0.9, (top / total) * Math.min(1, top / 3));
  return { subject, topic: confidence >= 0.35 ? topic : null, confidence: Number(confidence.toFixed(2)) };
}

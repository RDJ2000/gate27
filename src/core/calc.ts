/**
 * Scientific calculator expression evaluator for the exam screen. A small recursive-descent parser:
 * no eval, no Function. Supports + - * / ^ ( ), constants pi and e, and sin cos tan asin acos atan log (base 10) ln sqrt exp abs.
 */
export class CalcError extends Error {}

type Tok = { t: "num"; v: number } | { t: "op"; v: string } | { t: "id"; v: string };

function tokenize(src: string): Tok[] {
  const out: Tok[] = [];
  const s = src.replace(/×/g, "*").replace(/÷/g, "/").replace(/−/g, "-").replace(/π/g, "pi").replace(/√/g, "sqrt");
  let i = 0;
  while (i < s.length) {
    const c = s[i];
    if (/\s/.test(c)) i++;
    else if (/[0-9.]/.test(c)) {
      const m = /^(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?/i.exec(s.slice(i));
      if (!m) throw new CalcError("bad number");
      out.push({ t: "num", v: Number(m[0]) });
      i += m[0].length;
    } else if (/[a-z]/i.test(c)) {
      const m = /^[a-z]+/i.exec(s.slice(i))!;
      out.push({ t: "id", v: m[0].toLowerCase() });
      i += m[0].length;
    } else if ("+-*/^()%".includes(c)) {
      out.push({ t: "op", v: c });
      i++;
    } else throw new CalcError(`unexpected "${c}"`);
  }
  return out;
}

const FUNCS: Record<string, (x: number, deg: boolean) => number> = {
  sin: (x, d) => Math.sin(d ? (x * Math.PI) / 180 : x),
  cos: (x, d) => Math.cos(d ? (x * Math.PI) / 180 : x),
  tan: (x, d) => Math.tan(d ? (x * Math.PI) / 180 : x),
  asin: (x, d) => (d ? (Math.asin(x) * 180) / Math.PI : Math.asin(x)),
  acos: (x, d) => (d ? (Math.acos(x) * 180) / Math.PI : Math.acos(x)),
  atan: (x, d) => (d ? (Math.atan(x) * 180) / Math.PI : Math.atan(x)),
  log: (x) => Math.log10(x),
  ln: (x) => Math.log(x),
  sqrt: (x) => Math.sqrt(x),
  exp: (x) => Math.exp(x),
  abs: (x) => Math.abs(x),
};
const CONSTS: Record<string, number> = { pi: Math.PI, e: Math.E };

export function evaluate(expr: string, degrees = true): number {
  const toks = tokenize(expr);
  let p = 0;
  const peek = () => toks[p];
  const eat = (v?: string) => {
    const t = toks[p];
    if (!t || (v !== undefined && !(t.t === "op" && t.v === v))) throw new CalcError(v ? `expected ${v}` : "unexpected end");
    p++;
    return t;
  };

  function expression(): number {
    let v = term();
    for (let t = peek(); t && t.t === "op" && (t.v === "+" || t.v === "-"); t = peek()) {
      p++;
      const r = term();
      v = t.v === "+" ? v + r : v - r;
    }
    return v;
  }
  function term(): number {
    let v = unary();
    for (let t = peek(); t && (t.t === "op" ? t.v === "*" || t.v === "/" : t.t === "num" || t.t === "id"); t = peek()) {
      if (t.t === "op") {
        p++;
        const r = unary();
        v = t.v === "*" ? v * r : v / r;
      } else v *= unary(); // implicit multiplication: 2pi, 3sin(30)
    }
    return v;
  }
  function unary(): number {
    const t = peek();
    if (t && t.t === "op" && (t.v === "-" || t.v === "+")) {
      p++;
      return t.v === "-" ? -unary() : unary();
    }
    return power();
  }
  function power(): number {
    const base = postfix();
    const t = peek();
    if (t && t.t === "op" && t.v === "^") {
      p++;
      return Math.pow(base, unary()); // right associative, allows 2^-1
    }
    return base;
  }
  function postfix(): number {
    let v = primary();
    while (peek()?.t === "op" && (peek() as { v: string }).v === "%") {
      p++;
      v /= 100;
    }
    return v;
  }
  function primary(): number {
    const t = toks[p];
    if (!t) throw new CalcError("unexpected end");
    if (t.t === "num") return p++, t.v;
    if (t.t === "id") {
      p++;
      if (t.v in CONSTS) return CONSTS[t.v];
      const f = FUNCS[t.v];
      if (!f) throw new CalcError(`unknown name ${t.v}`);
      let arg: number;
      if (peek()?.t === "op" && (peek() as { v: string }).v === "(") {
        eat("(");
        arg = expression();
        eat(")");
      } else arg = power();
      return f(arg, degrees);
    }
    if (t.v === "(") {
      eat("(");
      const v = expression();
      eat(")");
      return v;
    }
    throw new CalcError(`unexpected ${t.v}`);
  }

  if (!toks.length) throw new CalcError("empty");
  const v = expression();
  if (p < toks.length) throw new CalcError("unexpected input");
  if (!Number.isFinite(v)) throw new CalcError("not a number");
  return v;
}

/** Tidy display: trims float noise (0.1+0.2) and uses exponent form for extremes. */
export function formatResult(v: number): string {
  if (Number.isInteger(v) && Math.abs(v) < 1e15) return String(v);
  const r = Number(v.toPrecision(12));
  return Math.abs(r) < 1e-6 || Math.abs(r) >= 1e12 ? r.toExponential(6) : String(r);
}

import { RDF, XSD } from "../model/vocab.ts";

export interface Literal {
  v: string;
  /** Full datatype IRI, or "" for a plain / language-tagged string. */
  dt: string;
}

/** An expanded RDF term: an IRI string or a literal. */
export type Term = string | Literal;

export interface ParsedTurtle {
  prefixes: Record<string, string>;
  /** Triples with prefixed names expanded to full IRIs. */
  triples: [subject: Term, predicate: Term, object: Term][];
  /** Blank-node property lists and collections that were skipped. */
  skipped: number;
}

const TOKEN =
  /"""[\s\S]*?"""(?:\^\^(?:<[^>]*>|[\w-]*:[\w-]*)|@[A-Za-z-]+)?|"(?:[^"\\\n]|\\.)*"(?:\^\^(?:<[^>]*>|[\w-]*:[\w-]*)|@[A-Za-z-]+)?|<[^>\s]*>|#[^\n]*|[;,\[\]()]|\.(?=\s|$)|[^\s;,\[\]()"#<]+/g;

function tokenize(text: string): string[] {
  const tokens: string[] = [];
  for (const [t] of text.matchAll(TOKEN)) {
    if (t.startsWith("#")) continue;
    // A prefixed name directly followed by the statement terminator, e.g. `:Pizza.`
    if (t.length > 1 && t.endsWith(".") && t[0] !== '"' && t[0] !== "<") tokens.push(t.slice(0, -1), ".");
    else tokens.push(t);
  }
  return tokens;
}

const unescape = (s: string) =>
  s.replace(/\\(.)/g, (_, c: string) => ({ n: "\n", t: "\t", '"': '"', "\\": "\\" })[c] ?? c);

/** Expand one raw token to an IRI or literal. Unknown prefixes are returned unchanged. */
export function expandTerm(token: string, prefixes: Record<string, string>): Term {
  if (token === "a") return RDF + "type";
  if (token.startsWith("<")) return token.slice(1, -1);
  if (token.startsWith('"')) {
    const m = token.startsWith('"""')
      ? token.match(/^"""([\s\S]*?)"""(?:\^\^(.+)|@.+)?$/)
      : token.match(/^"((?:[^"\\]|\\.)*)"(?:\^\^(.+)|@.+)?$/);
    const v = unescape(m?.[1] ?? "");
    const raw = m?.[2] ?? "";
    const dt = raw ? (raw.startsWith("<") ? raw.slice(1, -1) : String(expandTerm(raw, prefixes))) : "";
    return { v, dt };
  }
  if (/^[+-]?\d+$/.test(token)) return { v: token, dt: XSD + "integer" };
  if (/^[+-]?\d*\.\d+(e[+-]?\d+)?$/i.test(token)) return { v: token, dt: XSD + "decimal" };
  if (token === "true" || token === "false") return { v: token, dt: XSD + "boolean" };
  const colon = token.indexOf(":");
  if (colon >= 0) {
    const ns = prefixes[token.slice(0, colon)];
    if (ns !== undefined) return ns + token.slice(colon + 1);
  }
  return token;
}

/**
 * A forgiving Turtle reader for ontology files: prefixes, subject blocks with
 * `;` and `,`, and literals. Blank-node lists `[ … ]` and collections `( … )`
 * are skipped and counted, since Lattice has no anonymous class expressions.
 */
export function parseTurtle(text: string): ParsedTurtle {
  const tokens = tokenize(text);
  const prefixes: Record<string, string> = {};
  const raw: [string, string, string][] = [];
  let skipped = 0;
  let i = 0;
  const peek = () => tokens[i];
  const next = () => tokens[i++];

  const skipGroup = (open: string, close: string) => {
    for (let depth = 1; i < tokens.length && depth; ) {
      const u = next();
      if (u === open) depth++;
      else if (u === close) depth--;
    }
    skipped++;
  };
  const term = (): string | null => {
    const t = next();
    if (t === "[") return skipGroup("[", "]"), null;
    if (t === "(") return skipGroup("(", ")"), null;
    return t ?? null;
  };

  while (i < tokens.length) {
    const t = peek()!;
    if (t === "@prefix" || /^prefix$/i.test(t)) {
      next();
      const name = next() ?? "";
      const iri = next() ?? "<>";
      prefixes[name.replace(/:$/, "")] = iri.slice(1, -1);
      if (peek() === ".") next();
      continue;
    }
    if (t === "@base" || /^base$/i.test(t)) {
      next();
      next();
      if (peek() === ".") next();
      continue;
    }
    const s = term();
    while (i < tokens.length && peek() !== ".") {
      const p = next();
      if (p === ";") continue;
      for (;;) {
        const obj = term();
        if (s && obj && p) raw.push([s, p, obj]);
        if (peek() === ",") {
          next();
          continue;
        }
        break;
      }
      if (peek() === ";") {
        next();
        continue;
      }
      // Recover from anything unexpected by skipping to the end of the statement.
      if (peek() !== ".") {
        while (i < tokens.length && next() !== ".");
        i--;
      }
    }
    if (peek() === ".") next();
  }

  return {
    prefixes,
    triples: raw.map(([s, p, o]) => [expandTerm(s, prefixes), expandTerm(p, prefixes), expandTerm(o, prefixes)]),
    skipped,
  };
}

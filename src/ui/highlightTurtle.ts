import { escapeHtml } from "./html.ts";

const TOKEN =
  /("(?:[^"\\]|\\.)*"(?:\^\^[\w-]+:[\w-]+)?)|(<[^>]*>)|(@prefix|\ba\b(?= ))|(#[^\n]*)|((?:owl|rdfs|rdf|xsd):[\w-]+)|(:[\w-]+)/g;

/** Turtle as HTML with `t-*` spans for syntax colouring. Input is escaped. */
export function highlightTurtle(text: string): string {
  let out = "";
  let last = 0;
  for (const m of text.matchAll(TOKEN)) {
    out += escapeHtml(text.slice(last, m.index));
    const cls = m[1] ? "t-str" : m[2] ? "t-iri" : m[3] ? "t-kw" : m[4] ? "t-iri" : m[5] ? "t-pfx" : "t-loc";
    out += `<span class="${cls}">${escapeHtml(m[0])}</span>`;
    last = m.index + m[0].length;
  }
  return out + escapeHtml(text.slice(last));
}

import { blank, emptyOntology, normalize } from "../model/factory.ts";
import type { EntityKind, Ontology } from "../model/types.ts";
import { isBuiltinIri, OWL, RDF, RDFS, XSD } from "../model/vocab.ts";
import { parseTurtle, type Literal, type Term } from "./parse.ts";

export interface ImportResult {
  ontology: Ontology;
  tripleCount: number;
  /** Anonymous expressions (restrictions, lists) that were dropped. */
  skipped: number;
}

const TYPE = RDF + "type";
const OBJECT_PROPERTY_TYPES = [
  "ObjectProperty",
  "TransitiveProperty",
  "SymmetricProperty",
  "InverseFunctionalProperty",
  "AsymmetricProperty",
  "ReflexiveProperty",
  "IrreflexiveProperty",
].map((x) => OWL + x);

const isIri = (t: Term): t is string => typeof t === "string";
const isLiteral = (t: Term): t is Literal => typeof t !== "string";

/** Pick the namespace entities will be named relative to. */
function chooseBase(prefixes: Record<string, string>, triples: [Term, Term, Term][]): string {
  if (prefixes[""]) return prefixes[""];
  const ont = triples.find(([, p, o]) => p === TYPE && o === OWL + "Ontology");
  if (ont && isIri(ont[0])) return ont[0] + (/[#/]$/.test(ont[0]) ? "" : "#");
  const counts = new Map<string, number>();
  for (const [s] of triples) {
    if (!isIri(s) || isBuiltinIri(s)) continue;
    const ns = s.replace(/[^#/]*$/, "");
    counts.set(ns, (counts.get(ns) ?? 0) + 1);
  }
  return [...counts].sort((a, b) => b[1] - a[1])[0]?.[0] ?? "http://example.org/ontology#";
}

/**
 * Build an ontology from Turtle. Entity kinds come from explicit `rdf:type`
 * declarations first, then from how each IRI is used.
 * Throws with a readable message when nothing usable is found.
 */
export function importTurtle(text: string): ImportResult {
  const { prefixes, triples: parsed, skipped } = parseTurtle(text);
  const T = parsed.filter((t): t is [string, string, Term] => isIri(t[0]) && isIri(t[1]));
  if (!T.length) throw new Error("No triples found. Check that the text is Turtle, with @prefix lines and statements that end in a period.");

  const base = chooseBase(prefixes, T);
  const kind = new Map<string, EntityKind>();
  const setKind = (iri: Term, k: EntityKind, force = false) => {
    if (!isIri(iri) || isBuiltinIri(iri)) return;
    if (force || !kind.has(iri)) kind.set(iri, k);
  };

  // 1. Explicit declarations.
  for (const [s, p, o] of T) {
    if (p !== TYPE || !isIri(o)) continue;
    if (o === OWL + "Class" || o === RDFS + "Class") setKind(s, "classes", true);
    else if (OBJECT_PROPERTY_TYPES.includes(o)) setKind(s, "objProps", true);
    else if (o === OWL + "DatatypeProperty") setKind(s, "dataProps", true);
    else if (o === OWL + "NamedIndividual") setKind(s, "individuals");
  }
  // 2. Usage in schema axioms.
  for (const [s, p, o] of T) {
    if (p === RDFS + "subClassOf" || p === OWL + "disjointWith") {
      setKind(s, "classes");
      setKind(o, "classes");
    }
    if (p === TYPE && isIri(o) && !isBuiltinIri(o)) {
      setKind(o, "classes");
      setKind(s, "individuals");
    }
    if (p === RDFS + "subPropertyOf" || p === OWL + "inverseOf") {
      setKind(s, "objProps");
      setKind(o, "objProps");
    }
  }
  for (const [s, p, o] of T) {
    if (p === RDFS + "domain") setKind(o, "classes");
    if (p === RDFS + "range" && isIri(o) && !o.startsWith(XSD) && kind.get(s) !== "dataProps") setKind(o, "classes");
  }
  // 3. Properties used on individuals, and the individuals they point to.
  for (const [s, p, o] of T) if (kind.get(s) === "individuals" && !isBuiltinIri(p) && !kind.has(p)) kind.set(p, isLiteral(o) ? "dataProps" : "objProps");
  for (const [s, p, o] of T) if (kind.get(s) === "individuals" && kind.get(p) === "objProps") setKind(o, "individuals");

  // Local names, made safe and unique.
  const M = emptyOntology(base);
  const name = new Map<string, string>();
  const used = new Set<string>();
  for (const [iri, k] of kind) {
    let local = iri.startsWith(base) ? iri.slice(base.length) : iri.replace(/^.*[#/]/, "");
    local = local.replace(/[^\w-]/g, "_") || "unnamed";
    if (/^[^A-Za-z_]/.test(local)) local = "_" + local;
    let n = local;
    for (let k2 = 2; used.has(n); k2++) n = `${local}_${k2}`;
    used.add(n);
    name.set(iri, n);
    (M[k] as Record<string, unknown>)[n] = blank(k);
  }
  const ref = (iri: Term, k: EntityKind): string | null => (isIri(iri) && kind.get(iri) === k ? name.get(iri)! : null);
  const pushUnique = (list: string[], v: string | null) => {
    if (v && !list.includes(v)) list.push(v);
  };

  // Axioms.
  for (const [s, p, o] of T) {
    const k = kind.get(s);
    const id = name.get(s);
    if (!k || !id) continue;

    const ann = M[k][id]!;
    if (p === RDFS + "label" && isLiteral(o)) {
      ann.label ||= o.v;
      continue;
    }
    if (p === RDFS + "comment" && isLiteral(o)) {
      ann.comment ||= o.v;
      continue;
    }

    switch (k) {
      case "classes": {
        const E = M.classes[id]!;
        if (p === RDFS + "subClassOf") pushUnique(E.parents, ref(o, "classes"));
        else if (p === OWL + "disjointWith") pushUnique(E.disjoint, ref(o, "classes"));
        break;
      }
      case "objProps": {
        const E = M.objProps[id]!;
        if (p === RDFS + "subPropertyOf") pushUnique(E.parents, ref(o, "objProps"));
        else if (p === OWL + "inverseOf") E.inverse = ref(o, "objProps") ?? "";
        else if (p === RDFS + "domain") pushUnique(E.domain, ref(o, "classes"));
        else if (p === RDFS + "range") pushUnique(E.range, ref(o, "classes"));
        else if (p === TYPE) {
          if (o === OWL + "FunctionalProperty") E.functional = true;
          if (o === OWL + "TransitiveProperty") E.transitive = true;
          if (o === OWL + "SymmetricProperty") E.symmetric = true;
        }
        break;
      }
      case "dataProps": {
        const E = M.dataProps[id]!;
        if (p === RDFS + "domain") pushUnique(E.domain, ref(o, "classes"));
        else if (p === RDFS + "range" && isIri(o) && o.startsWith(XSD)) E.range = "xsd:" + o.slice(XSD.length);
        else if (p === TYPE && o === OWL + "FunctionalProperty") E.functional = true;
        break;
      }
      case "individuals": {
        const E = M.individuals[id]!;
        const pk = kind.get(p);
        if (p === TYPE) pushUnique(E.types, ref(o, "classes"));
        else if (pk === "objProps" && ref(o, "individuals")) E.obj.push({ p: name.get(p)!, o: ref(o, "individuals")! });
        else if (pk === "dataProps" && isLiteral(o)) E.data.push({ p: name.get(p)!, v: o.v });
        break;
      }
    }
  }

  return { ontology: normalize(M), tripleCount: T.length, skipped };
}

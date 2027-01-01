import { ENTITY_KINDS, type EntityKind, type EntityMap, type EntityOf, type Ontology } from "./types.ts";

const blanks: { [K in EntityKind]: () => EntityOf<K> } = {
  classes: () => ({ label: "", comment: "", parents: [], disjoint: [] }),
  objProps: () => ({
    label: "",
    comment: "",
    parents: [],
    domain: [],
    range: [],
    inverse: "",
    functional: false,
    transitive: false,
    symmetric: false,
  }),
  dataProps: () => ({ label: "", comment: "", domain: [], range: "xsd:string", functional: false }),
  individuals: () => ({ label: "", comment: "", types: [], obj: [], data: [] }),
};

/** A new entity of the given kind with every field at its default. */
export function blank<K extends EntityKind>(kind: K): EntityOf<K> {
  return blanks[kind]();
}

export function emptyOntology(iri = "http://example.org/ontology#"): Ontology {
  return { iri, classes: {}, objProps: {}, dataProps: {}, individuals: {} };
}

const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);

/**
 * Fill missing fields and drop dangling references, so everything else can
 * assume a well-formed ontology. Accepts anything (e.g. parsed localStorage).
 * Also makes disjointness and inverses symmetric.
 */
export function normalize(raw: unknown): Ontology {
  const src = isRecord(raw) ? raw : {};
  const o = emptyOntology(typeof src.iri === "string" && src.iri ? src.iri : undefined);
  for (const kind of ENTITY_KINDS) {
    const bag = src[kind];
    if (!isRecord(bag)) continue;
    const target = o[kind] as Record<string, EntityOf<typeof kind>>;
    for (const [id, e] of Object.entries(bag)) target[id] = { ...blank(kind), ...(isRecord(e) ? e : {}) } as EntityOf<typeof kind>;
  }
  const { classes: C, objProps: OP, dataProps: DP, individuals: I } = o as EntityMap;

  for (const [id, c] of Object.entries(C)) {
    c.parents = c.parents.filter((p) => C[p] && p !== id);
    c.disjoint = c.disjoint.filter((d) => C[d] && d !== id);
  }
  for (const [id, c] of Object.entries(C)) for (const d of c.disjoint) if (!C[d]!.disjoint.includes(id)) C[d]!.disjoint.push(id);

  for (const [id, p] of Object.entries(OP)) {
    p.parents = p.parents.filter((x) => OP[x] && x !== id);
    p.domain = p.domain.filter((x) => C[x]);
    p.range = p.range.filter((x) => C[x]);
    if (p.inverse && !OP[p.inverse]) p.inverse = "";
  }
  for (const [id, p] of Object.entries(OP)) {
    const inv = p.inverse ? OP[p.inverse] : undefined;
    if (inv && !inv.inverse) inv.inverse = id;
  }
  for (const p of Object.values(DP)) p.domain = p.domain.filter((x) => C[x]);
  for (const ind of Object.values(I)) {
    ind.types = ind.types.filter((x) => C[x]);
    ind.obj = ind.obj.filter((a) => OP[a.p] && I[a.o]);
    ind.data = ind.data.filter((a) => DP[a.p]);
  }
  return o;
}

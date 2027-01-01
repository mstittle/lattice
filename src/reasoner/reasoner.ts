import { ancestors, inverseOf } from "../model/queries.ts";
import type { Ontology } from "../model/types.ts";
import { isValidLiteral } from "./datatypes.ts";

/** An object property assertion. `why` is null for asserted facts, else a human-readable reason. */
export interface Triple {
  s: string;
  p: string;
  o: string;
  why: string | null;
}

export interface Problem {
  kind: "classes" | "individuals";
  id: string;
  severity: "unsatisfiable" | "inconsistent";
  /** Reads as a sentence after the entity name. */
  message: string;
}

export interface Instance {
  individual: string;
  why: string | null;
}

export interface Inferences {
  /** Strict superclasses of each class. */
  classAncestors: Record<string, Set<string>>;
  /** Strict super-properties of each object property. */
  propertyAncestors: Record<string, Set<string>>;
  /** Unsatisfiable classes, mapped to the reason. */
  unsatisfiable: Record<string, string>;
  /** Asserted plus inferred object property assertions. */
  triples: Triple[];
  /** Each individual's types, mapped to the reason (null = asserted). */
  types: Record<string, Map<string, string | null>>;
  /** Each class's members, asserted and inferred. */
  instances: Record<string, Instance[]>;
  problems: Problem[];
}

/** Safety valve for the fixpoint loop; real ontologies settle in a handful of rounds. */
const MAX_ROUNDS = 60;

/**
 * A small forward-chaining reasoner. It is not complete OWL 2 DL, but it
 * covers what the editor can express: the class and property hierarchies,
 * domain and range, inverse, symmetric and transitive properties, plus
 * checks for disjointness, functional properties and literal datatypes.
 */
export function reason(o: Ontology): Inferences {
  const { classes: C, objProps: OP, dataProps: DP, individuals: I } = o;

  const classAncestors: Record<string, Set<string>> = {};
  for (const c in C) classAncestors[c] = ancestors(C, c);
  const propertyAncestors: Record<string, Set<string>> = {};
  for (const p in OP) propertyAncestors[p] = ancestors(OP, p);

  // A class is unsatisfiable if it (or an ancestor) is disjoint with itself or another ancestor.
  const unsatisfiable: Record<string, string> = {};
  for (const c in C) {
    const lineage = new Set([c, ...classAncestors[c]!]);
    for (const a of lineage) for (const d of C[a]!.disjoint) if (lineage.has(d)) unsatisfiable[c] = `${a} and ${d} are disjoint`;
  }

  // Object property assertions, closed under the property axioms.
  const seen = new Set<string>();
  const triples: Triple[] = [];
  const add = (s: string, p: string, t: string, why: string | null): boolean => {
    if (!I[s] || !I[t] || !OP[p]) return false;
    const key = `${s}\0${p}\0${t}`;
    if (seen.has(key)) return false;
    seen.add(key);
    triples.push({ s, p, o: t, why });
    return true;
  };
  for (const [s, ind] of Object.entries(I)) for (const a of ind.obj) add(s, a.p, a.o, null);

  for (let round = 0, changed = true; changed && round < MAX_ROUNDS; round++) {
    changed = false;
    for (const t of [...triples]) {
      const P = OP[t.p]!;
      for (const sp of propertyAncestors[t.p]!) changed = add(t.s, sp, t.o, `${t.p} is a sub-property of ${sp}`) || changed;
      if (P.symmetric) changed = add(t.o, t.p, t.s, `${t.p} is symmetric`) || changed;
      const inv = inverseOf(o, t.p);
      if (inv) changed = add(t.o, inv, t.s, `${inv} is the inverse of ${t.p}`) || changed;
      if (P.transitive)
        for (const u of [...triples])
          if (u.p === t.p && u.s === t.o && u.o !== t.s) changed = add(t.s, t.p, u.o, `${t.p} is transitive (via ${t.o})`) || changed;
    }
  }

  // Types: asserted, then domain/range, then up the class hierarchy.
  const types: Record<string, Map<string, string | null>> = {};
  for (const [id, ind] of Object.entries(I)) types[id] = new Map(ind.types.filter((c) => C[c]).map((c) => [c, null]));
  const addType = (i: string, c: string, why: string) => {
    const m = types[i];
    if (C[c] && m && !m.has(c)) m.set(c, why);
  };
  for (const t of triples) {
    for (const d of OP[t.p]!.domain) addType(t.s, d, `domain of ${t.p}`);
    for (const r of OP[t.p]!.range) addType(t.o, r, `range of ${t.p}`);
  }
  for (const [id, ind] of Object.entries(I))
    for (const a of ind.data) for (const d of DP[a.p]?.domain ?? []) addType(id, d, `domain of ${a.p}`);
  for (const id in I)
    for (const c of [...types[id]!.keys()]) for (const a of classAncestors[c]!) addType(id, a, `${c} is a subclass of ${a}`);

  const problems: Problem[] = [];
  for (const [c, why] of Object.entries(unsatisfiable))
    problems.push({ kind: "classes", id: c, severity: "unsatisfiable", message: `is unsatisfiable: ${why}, so nothing can be a member of it.` });

  for (const id in I) {
    const mine = types[id]!;
    const reported = new Set<string>();
    for (const c of mine.keys())
      for (const d of C[c]!.disjoint) {
        if (!mine.has(d)) continue;
        const key = [c, d].sort().join("|");
        if (reported.has(key)) continue;
        reported.add(key);
        problems.push({ kind: "individuals", id, severity: "inconsistent", message: `is a member of both ${c} and ${d}, which are disjoint.` });
      }
  }

  for (const [p, P] of Object.entries(OP)) {
    if (!P.functional) continue;
    const bySubject = new Map<string, Set<string>>();
    for (const t of triples) if (t.p === p) (bySubject.get(t.s) ?? bySubject.set(t.s, new Set()).get(t.s)!).add(t.o);
    for (const [s, values] of bySubject)
      if (values.size > 1)
        problems.push({
          kind: "individuals",
          id: s,
          severity: "inconsistent",
          message: `has ${values.size} values for the functional property ${p} (${[...values].join(", ")}). Under unique names this is a contradiction.`,
        });
  }

  for (const [id, ind] of Object.entries(I)) {
    const byProp = new Map<string, Set<string>>();
    for (const a of ind.data) {
      const D = DP[a.p];
      if (!D) continue;
      if (!isValidLiteral(D.range, a.v))
        problems.push({ kind: "individuals", id, severity: "inconsistent", message: `has "${a.v}" for ${a.p}, which is not a valid ${D.range}.` });
      (byProp.get(a.p) ?? byProp.set(a.p, new Set()).get(a.p)!).add(a.v);
    }
    for (const [p, values] of byProp)
      if (DP[p]!.functional && values.size > 1)
        problems.push({ kind: "individuals", id, severity: "inconsistent", message: `has ${values.size} different values for the functional data property ${p}.` });
  }

  const instances: Record<string, Instance[]> = {};
  for (const [id, m] of Object.entries(types)) for (const [c, why] of m) (instances[c] ??= []).push({ individual: id, why });

  return { classAncestors, propertyAncestors, unsatisfiable, triples, types, instances, problems };
}

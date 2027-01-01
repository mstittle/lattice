import { inverseOf } from "./queries.ts";
import type { EntityKind, Ontology } from "./types.ts";

/**
 * Mutations edit the ontology in place and keep every cross-reference valid.
 * They do not validate names; callers check NAME_PATTERN and uniqueness first.
 */

const swap = (list: string[], from: string, to: string) => list.map((x) => (x === from ? to : x));
const without = (list: string[], id: string) => list.filter((x) => x !== id);
const union = (...lists: string[][]) => [...new Set(lists.flat())];

export function renameEntity(o: Ontology, kind: EntityKind, from: string, to: string): void {
  const bag = o[kind] as Record<string, unknown>;
  bag[to] = bag[from];
  delete bag[from];

  switch (kind) {
    case "classes":
      for (const c of Object.values(o.classes)) {
        c.parents = swap(c.parents, from, to);
        c.disjoint = swap(c.disjoint, from, to);
      }
      for (const p of Object.values(o.objProps)) {
        p.domain = swap(p.domain, from, to);
        p.range = swap(p.range, from, to);
      }
      for (const p of Object.values(o.dataProps)) p.domain = swap(p.domain, from, to);
      for (const i of Object.values(o.individuals)) i.types = swap(i.types, from, to);
      break;
    case "objProps":
      for (const p of Object.values(o.objProps)) {
        p.parents = swap(p.parents, from, to);
        if (p.inverse === from) p.inverse = to;
      }
      for (const i of Object.values(o.individuals)) for (const a of i.obj) if (a.p === from) a.p = to;
      break;
    case "dataProps":
      for (const i of Object.values(o.individuals)) for (const a of i.data) if (a.p === from) a.p = to;
      break;
    case "individuals":
      for (const i of Object.values(o.individuals)) for (const a of i.obj) if (a.o === from) a.o = to;
      break;
  }
}

/** Delete an entity. Children of a deleted class or property move up to its parents. */
export function deleteEntity(o: Ontology, kind: EntityKind, id: string): void {
  switch (kind) {
    case "classes": {
      const gone = o.classes[id];
      if (!gone) return;
      delete o.classes[id];
      for (const c of Object.values(o.classes)) {
        if (c.parents.includes(id)) c.parents = union(without(c.parents, id), gone.parents);
        c.disjoint = without(c.disjoint, id);
      }
      for (const p of Object.values(o.objProps)) {
        p.domain = without(p.domain, id);
        p.range = without(p.range, id);
      }
      for (const p of Object.values(o.dataProps)) p.domain = without(p.domain, id);
      for (const i of Object.values(o.individuals)) i.types = without(i.types, id);
      break;
    }
    case "objProps": {
      const gone = o.objProps[id];
      if (!gone) return;
      delete o.objProps[id];
      for (const p of Object.values(o.objProps)) {
        if (p.parents.includes(id)) p.parents = union(without(p.parents, id), gone.parents);
        if (p.inverse === id) p.inverse = "";
      }
      for (const i of Object.values(o.individuals)) i.obj = i.obj.filter((a) => a.p !== id);
      break;
    }
    case "dataProps":
      delete o.dataProps[id];
      for (const i of Object.values(o.individuals)) i.data = i.data.filter((a) => a.p !== id);
      break;
    case "individuals":
      delete o.individuals[id];
      for (const i of Object.values(o.individuals)) i.obj = i.obj.filter((a) => a.o !== id);
      break;
  }
}

export function addDisjoint(o: Ontology, a: string, b: string): void {
  const A = o.classes[a], B = o.classes[b];
  if (!A || !B || a === b) return;
  if (!A.disjoint.includes(b)) A.disjoint.push(b);
  if (!B.disjoint.includes(a)) B.disjoint.push(a);
}

export function removeDisjoint(o: Ontology, a: string, b: string): void {
  const A = o.classes[a], B = o.classes[b];
  if (A) A.disjoint = without(A.disjoint, b);
  if (B) B.disjoint = without(B.disjoint, a);
}

/**
 * Pair `p` with `q` as inverses (or clear with ""), unpairing whatever
 * either side was paired with before so each property has at most one inverse.
 */
export function setInverse(o: Ontology, p: string, q: string): void {
  const P = o.objProps[p];
  if (!P) return;
  const old = inverseOf(o, p);
  if (old && o.objProps[old]?.inverse === p) o.objProps[old].inverse = "";
  P.inverse = q;
  if (q) {
    const Q = o.objProps[q];
    if (Q) {
      if (Q.inverse && Q.inverse !== p && o.objProps[Q.inverse]?.inverse === q) o.objProps[Q.inverse]!.inverse = "";
      Q.inverse = p;
    }
  }
  for (const [r, R] of Object.entries(o.objProps)) if (r !== q && r !== p && R.inverse === p) R.inverse = "";
}

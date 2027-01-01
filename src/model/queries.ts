import { ENTITY_KINDS, type Ontology } from "./types.ts";

/** Case-insensitive, locale-aware name ordering used everywhere in the UI and export. */
export const compareNames = (a: string, b: string): number => a.localeCompare(b, undefined, { sensitivity: "base" });

/** All strict ancestors of `id` through `parents`, cycle-safe. */
export function ancestors(map: Record<string, { parents: string[] }>, id: string): Set<string> {
  const out = new Set<string>();
  const stack = [...(map[id]?.parents ?? [])];
  while (stack.length) {
    const x = stack.pop()!;
    if (out.has(x) || !map[x]) continue;
    out.add(x);
    stack.push(...map[x].parents);
  }
  out.delete(id);
  return out;
}

/** The inverse of an object property, whichever side declared it. */
export function inverseOf(o: Ontology, p: string): string | null {
  const P = o.objProps[p];
  if (!P) return null;
  if (P.inverse && o.objProps[P.inverse]) return P.inverse;
  for (const [q, Q] of Object.entries(o.objProps)) if (Q.inverse === p) return q;
  return null;
}

export type HierarchyKind = "classes" | "objProps";

/** Direct children of `id` in a hierarchy; `null` asks for the roots. Sorted by name. */
export function childrenOf(o: Ontology, kind: HierarchyKind, id: string | null): string[] {
  const m: Record<string, { parents: string[] }> = o[kind];
  return Object.keys(m)
    .filter((c) => {
      const parents = m[c]!.parents;
      return id === null ? !parents.some((p) => m[p]) : parents.includes(id);
    })
    .sort(compareNames);
}

/** Every name in use, across all kinds. Names are unique ontology-wide. */
export const allNames = (o: Ontology): Set<string> => new Set(ENTITY_KINDS.flatMap((k) => Object.keys(o[k])));

/** `base1`, `base2`, … — the first one not already taken. */
export function uniqueName(o: Ontology, base: string): string {
  const taken = allNames(o);
  let n = 1;
  while (taken.has(base + n)) n++;
  return base + n;
}

/** Rough count of asserted axioms, in the spirit of Protégé's ontology metrics. */
export function axiomCount(o: Ontology): number {
  const ann = (e: { label: string; comment: string }) => (e.label ? 1 : 0) + (e.comment ? 1 : 0);
  const b = (x: boolean) => (x ? 1 : 0);
  let n = 0;
  for (const c of Object.values(o.classes)) n += 1 + c.parents.length + c.disjoint.length / 2 + ann(c);
  for (const p of Object.values(o.objProps))
    n += 1 + p.parents.length + p.domain.length + p.range.length + (p.inverse ? 0.5 : 0) + b(p.functional) + b(p.transitive) + b(p.symmetric) + ann(p);
  for (const p of Object.values(o.dataProps)) n += 2 + p.domain.length + b(p.functional) + ann(p);
  for (const i of Object.values(o.individuals)) n += 1 + i.types.length + i.obj.length + i.data.length + ann(i);
  return Math.round(n);
}

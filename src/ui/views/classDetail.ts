import { childrenOf, compareNames } from "../../model/queries.ts";
import type { Ontology } from "../../model/types.ts";
import type { Inferences } from "../../reasoner/reasoner.ts";
import { entityHeader } from "../components/entityHeader.ts";
import { editableChips, entityLink, glyph, readOnlyChips, section } from "../components/primitives.ts";
import { escapeHtml as e } from "../html.ts";

export function classDetail(o: Ontology, id: string, inf: Inferences): string {
  const c = o.classes[id]!;
  const all = Object.keys(o.classes);
  // A class can't take one of its own descendants as a parent.
  const descendants = new Set(all.filter((x) => inf.classAncestors[x]!.has(id)));
  const parentCandidates = all.filter((x) => x !== id && !descendants.has(x));

  const inheritedSupers = [...inf.classAncestors[id]!]
    .filter((a) => !c.parents.includes(a))
    .sort(compareNames)
    .map((a) => ({ id: a, why: "inherited through the hierarchy" }));
  const subclasses = childrenOf(o, "classes", id).map((x) => ({ id: x }));
  const members = (inf.instances[id] ?? [])
    .slice()
    .sort((a, b) => compareNames(a.individual, b.individual))
    .map((m) => ({ id: m.individual, why: m.why }));

  const usage = [
    ...Object.keys(o.objProps)
      .filter((p) => o.objProps[p]!.domain.includes(id))
      .map((p) => ({ kind: "objProps" as const, id: p, role: "domain" })),
    ...Object.keys(o.dataProps)
      .filter((p) => o.dataProps[p]!.domain.includes(id))
      .map((p) => ({ kind: "dataProps" as const, id: p, role: "domain" })),
    ...Object.keys(o.objProps)
      .filter((p) => o.objProps[p]!.range.includes(id))
      .map((p) => ({ kind: "objProps" as const, id: p, role: "range" })),
  ]
    .map((u) => `<span class="chip ro">${glyph(u.kind)}${entityLink(u.kind, u.id, "chip-go")}<span class="hint">${u.role}</span></span>`)
    .join("");

  return [
    entityHeader("classes", id, c, o.iri),
    inf.unsatisfiable[id] ? `<div class="banner">Unsatisfiable: ${e(inf.unsatisfiable[id])}. No individual can belong to this class.</div>` : "",
    section("SubClass of", editableChips({ field: "parents", values: c.parents, kind: "classes", candidates: parentCandidates, emptyText: "owl:Thing" })),
    inheritedSupers.length ? section("Inferred superclasses", readOnlyChips(inheritedSupers, "classes", ""), "Dashed entries come from the hierarchy") : "",
    section(
      "Disjoint with",
      editableChips({ field: "disjoint", values: c.disjoint, kind: "classes", candidates: all.filter((x) => x !== id), emptyText: "None" }),
      "Members of this class can never be members of these",
    ),
    section("Subclasses", readOnlyChips(subclasses, "classes", "None")),
    section("Instances", readOnlyChips(members, "individuals", "None"), members.some((m) => m.why) ? "Dashed means inferred; hover for the reason" : ""),
    section("Used by properties", `<div class="chips">${usage || '<span class="none">Not used as a domain or range</span>'}</div>`),
  ].join("");
}

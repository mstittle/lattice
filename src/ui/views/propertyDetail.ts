import { compareNames, inverseOf } from "../../model/queries.ts";
import type { Ontology } from "../../model/types.ts";
import { XSD_TYPES } from "../../model/vocab.ts";
import type { Inferences } from "../../reasoner/reasoner.ts";
import { entityHeader } from "../components/entityHeader.ts";
import { checkbox, editableChips, plural, section } from "../components/primitives.ts";
import { escapeHtml as e } from "../html.ts";

export function objectPropertyDetail(o: Ontology, id: string, inf: Inferences): string {
  const p = o.objProps[id]!;
  const all = Object.keys(o.objProps);
  const classes = Object.keys(o.classes);
  const descendants = new Set(all.filter((x) => inf.propertyAncestors[x]!.has(id)));
  const inverse = inverseOf(o, id);
  const uses = inf.triples.filter((t) => t.p === id).length;

  const inverseOptions = all
    .filter((x) => x !== id)
    .sort(compareNames)
    .map((x) => `<option value="${e(x)}"${inverse === x ? " selected" : ""}>${e(x)}</option>`)
    .join("");

  return [
    entityHeader("objProps", id, p, o.iri),
    section(
      "Characteristics",
      `<div class="chks">${checkbox("functional", "Functional", p.functional, "Each subject has at most one value")}${checkbox("transitive", "Transitive", p.transitive, "a→b and b→c implies a→c")}${checkbox("symmetric", "Symmetric", p.symmetric, "a→b implies b→a")}</div>`,
    ),
    section(
      "Inverse of",
      `<label class="fld" style="margin:0;max-width:320px"><select id="f-inverse" data-act="set" data-f="inverse" aria-label="Inverse property"><option value="">None</option>${inverseOptions}</select></label>`,
    ),
    section(
      "SubProperty of",
      editableChips({ field: "parents", values: p.parents, kind: "objProps", candidates: all.filter((x) => x !== id && !descendants.has(x)), emptyText: "owl:topObjectProperty" }),
    ),
    section("Domain", editableChips({ field: "domain", values: p.domain, kind: "classes", candidates: classes, emptyText: "Any" }), "Subjects are inferred to be members"),
    section("Range", editableChips({ field: "range", values: p.range, kind: "classes", candidates: classes, emptyText: "Any" }), "Values are inferred to be members"),
    section("Usage", `<div class="none">${plural(uses, "assertion")} use this property, including inferred ones.</div>`),
  ].join("");
}

export function dataPropertyDetail(o: Ontology, id: string): string {
  const p = o.dataProps[id]!;
  const ranges: string[] = (XSD_TYPES as readonly string[]).includes(p.range) ? [...XSD_TYPES] : [...XSD_TYPES, p.range];
  const values = Object.values(o.individuals).reduce((n, i) => n + i.data.filter((a) => a.p === id).length, 0);

  return [
    entityHeader("dataProps", id, p, o.iri),
    section("Characteristics", `<div class="chks">${checkbox("functional", "Functional", p.functional)}</div>`),
    section("Domain", editableChips({ field: "domain", values: p.domain, kind: "classes", candidates: Object.keys(o.classes), emptyText: "Any" })),
    section(
      "Range",
      `<label class="fld" style="margin:0;max-width:240px"><select id="f-range" data-act="set" data-f="range" class="mono" aria-label="Datatype">${ranges.map((r) => `<option${r === p.range ? " selected" : ""}>${e(r)}</option>`).join("")}</select></label>`,
      "Values are checked against this datatype",
    ),
    section("Usage", `<div class="none">${plural(values, "value")} recorded.</div>`),
  ].join("");
}

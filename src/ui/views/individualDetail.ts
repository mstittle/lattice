import { compareNames } from "../../model/queries.ts";
import type { Ontology } from "../../model/types.ts";
import type { Inferences } from "../../reasoner/reasoner.ts";
import { literal } from "../../turtle/serialize.ts";
import { entityHeader } from "../components/entityHeader.ts";
import { editableChips, entityLink, glyph, readOnlyChips, section } from "../components/primitives.ts";
import { escapeHtml as e } from "../html.ts";

const removeButton = (act: string, index: number, label: string) =>
  `<button class="chip-x" data-act="${act}" data-v="${index}" aria-label="${label}">×</button>`;

export function individualDetail(o: Ontology, id: string, inf: Inferences): string {
  const ind = o.individuals[id]!;
  const inferredTypes = [...inf.types[id]!]
    .filter(([, why]) => why)
    .map(([c, why]) => ({ id: c, why }))
    .sort((a, b) => compareNames(a.id, b.id));
  const problems = inf.problems.filter((p) => p.kind === "individuals" && p.id === id);

  const assertedObj = ind.obj
    .map(
      (a, i) =>
        `<div class="as">${glyph("objProps")}${entityLink("objProps", a.p)}<span class="arrow">→</span>${glyph("individuals")}${entityLink("individuals", a.o)}${removeButton("remove-obj", i, "Remove assertion")}</div>`,
    )
    .join("");
  const inferredObj = inf.triples
    .filter((t) => t.s === id && t.why)
    .sort((a, b) => compareNames(a.p + a.o, b.p + b.o))
    .map(
      (t) =>
        `<div class="as inf">${glyph("objProps")}${entityLink("objProps", t.p)}<span class="arrow">→</span>${glyph("individuals")}${entityLink("individuals", t.o)}<span class="why">Inferred: ${e(t.why)}</span></div>`,
    )
    .join("");
  const assertedData = ind.data
    .map(
      (a, i) =>
        `<div class="as">${glyph("dataProps")}${entityLink("dataProps", a.p)}<span class="arrow">=</span><span class="lit">${e(literal(a.v))}</span><span class="hint">${e(o.dataProps[a.p]?.range ?? "")}</span>${removeButton("remove-data", i, "Remove value")}</div>`,
    )
    .join("");

  const objProps = Object.keys(o.objProps).sort(compareNames);
  const dataProps = Object.keys(o.dataProps).sort(compareNames);
  const others = Object.keys(o.individuals).sort(compareNames).filter((x) => x !== id);
  const options = (names: string[]) => names.map((n) => `<option>${e(n)}</option>`).join("");

  const addObj = objProps.length
    ? `<div class="addrow"><select id="na-p" aria-label="Property">${options(objProps)}</select><input id="na-o" list="dl-inds" placeholder="Individual (new names are created)" autocomplete="off" aria-label="Target individual"><datalist id="dl-inds">${others.map((x) => `<option value="${e(x)}">`).join("")}</datalist><button class="btn" data-act="add-obj">Add</button></div>`
    : '<span class="none">Create an object property first.</span>';
  const addData = dataProps.length
    ? `<div class="addrow"><select id="nd-p" aria-label="Data property">${options(dataProps)}</select><input id="nd-v" placeholder="Value" autocomplete="off" aria-label="Value"><button class="btn" data-act="add-data">Add</button></div>`
    : '<span class="none">Create a data property first.</span>';

  return [
    entityHeader("individuals", id, ind, o.iri),
    problems.map((p) => `<div class="banner">${e(id)} ${e(p.message)}</div>`).join(""),
    section("Types", editableChips({ field: "types", values: ind.types, kind: "classes", candidates: Object.keys(o.classes), emptyText: "No asserted type" })),
    inferredTypes.length ? section("Inferred types", readOnlyChips(inferredTypes, "classes", ""), "Hover a type to see why") : "",
    section("Object property assertions", `<div class="asserts">${assertedObj || '<span class="none">None asserted</span>'}</div>${addObj}`),
    inferredObj ? section("Inferred assertions", `<div class="asserts">${inferredObj}</div>`) : "",
    section("Data property assertions", `<div class="asserts">${assertedData || '<span class="none">None asserted</span>'}</div>${addData}`),
  ].join("");
}

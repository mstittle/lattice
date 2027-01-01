import { axiomCount, compareNames } from "../../model/queries.ts";
import type { EntityKind } from "../../model/types.ts";
import type { Inferences } from "../../reasoner/reasoner.ts";
import { entityLink, glyph } from "../components/primitives.ts";
import { escapeHtml as e } from "../html.ts";
import type { AppState } from "../state.ts";

const metric = (n: number, label: string, kind?: EntityKind) =>
  `<div class="metric"><b>${n}</b><span>${kind ? glyph(kind) : ""}${label}</span></div>`;

const cellLink = (kind: EntityKind, id: string) => `<td class="m">${entityLink(kind, id, "")}</td>`;

function table(headers: string[], rows: string[]): string {
  return `<div class="facts-wrap"><table class="facts"><thead><tr>${headers.map((h) => `<th>${h}</th>`).join("")}</tr></thead><tbody>${rows.join("")}</tbody></table></div>`;
}

/** Consistency verdict, ontology metrics, problems, and every inferred fact with its reason. */
export function reasonerView(s: AppState, inf: Inferences): string {
  const o = s.ontology;
  const ok = !inf.problems.length;

  const inferredTypes: { i: string; c: string; why: string }[] = [];
  for (const i of Object.keys(inf.types).sort(compareNames)) for (const [c, why] of inf.types[i]!) if (why) inferredTypes.push({ i, c, why });
  const inferredTriples = inf.triples.filter((t) => t.why);

  const verdict = `<section class="verdict ${ok ? "ok" : "bad"}"><div class="big"><span class="dot"></span>${ok ? "Consistent" : `${inf.problems.length} problem${inf.problems.length > 1 ? "s" : ""} found`}</div>
    <p>The reasoner runs on every edit. It checks class satisfiability, disjoint memberships, functional properties and literal datatypes, and infers types and assertions from the hierarchy, domains, ranges, inverses, symmetry and transitivity.</p></section>`;

  const metrics = `<div class="metrics">${[
    metric(Object.keys(o.classes).length, "Classes", "classes"),
    metric(Object.keys(o.objProps).length, "Object properties", "objProps"),
    metric(Object.keys(o.dataProps).length, "Data properties", "dataProps"),
    metric(Object.keys(o.individuals).length, "Individuals", "individuals"),
    metric(axiomCount(o), "Asserted axioms"),
    metric(inferredTypes.length + inferredTriples.length, "Inferred facts"),
  ].join("")}</div>`;

  const problems = ok
    ? ""
    : `<section class="panel"><h2>Problems</h2>${inf.problems
        .map(
          (p) =>
            `<div class="prob"><span class="sev">${p.severity === "unsatisfiable" ? "Unsatisfiable" : "Inconsistent"}</span><div>${entityLink(p.kind, p.id)}${e(p.message)}</div></div>`,
        )
        .join("")}</section>`;

  const typesPanel = `<section class="panel"><h2>Inferred types <span class="hint">${inferredTypes.length}</span></h2>${
    inferredTypes.length
      ? table(
          ["Individual", "Type", "Because"],
          inferredTypes.map((x) => `<tr>${cellLink("individuals", x.i)}${cellLink("classes", x.c)}<td class="w">${e(x.why)}</td></tr>`),
        )
      : "<p>Nothing inferred yet.</p>"
  }</section>`;

  const triplesPanel = `<section class="panel"><h2>Inferred property assertions <span class="hint">${inferredTriples.length}</span></h2>${
    inferredTriples.length
      ? table(
          ["Subject", "Property", "Object", "Because"],
          inferredTriples.map(
            (t) => `<tr>${cellLink("individuals", t.s)}${cellLink("objProps", t.p)}${cellLink("individuals", t.o)}<td class="w">${e(t.why)}</td></tr>`,
          ),
        )
      : "<p>Nothing inferred yet.</p>"
  }</section>`;

  return verdict + metrics + problems + typesPanel + triplesPanel;
}

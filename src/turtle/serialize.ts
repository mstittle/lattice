import { compareNames } from "../model/queries.ts";
import type { Annotated, Ontology } from "../model/types.ts";
import { OWL, RDF, RDFS, XSD } from "../model/vocab.ts";

/** A Turtle string literal with escapes. */
export const literal = (s: string): string => `"${s.replace(/\\/g, "\\\\").replace(/"/g, '\\"').replace(/\n/g, "\\n")}"`;

type Pair = [predicate: string, object: string];

const annotations = (e: Annotated): Pair[] => [
  ...(e.label ? ([["rdfs:label", literal(e.label)]] as Pair[]) : []),
  ...(e.comment ? ([["rdfs:comment", literal(e.comment)]] as Pair[]) : []),
];

/** Serialize the ontology as Turtle, sorted by section and name so diffs stay small. */
export function toTurtle(o: Ontology): string {
  const out: string[] = [
    `@prefix : <${o.iri}> .`,
    `@prefix owl: <${OWL}> .`,
    `@prefix rdf: <${RDF}> .`,
    `@prefix rdfs: <${RDFS}> .`,
    `@prefix xsd: <${XSD}> .`,
    "",
    `<${o.iri.replace(/[#/]$/, "")}> a owl:Ontology .`,
    "",
  ];
  const block = (id: string, types: string[], pairs: Pair[]) => {
    const parts = [`a ${types.join(", ")}`, ...pairs.map(([p, v]) => `${p} ${v}`)];
    out.push(`:${id} ${parts.join(" ;\n    ")} .`, "");
  };
  const section = (title: string, ids: string[]) => {
    if (ids.length) out.push(`# ${title}`, "");
    return ids;
  };
  const sorted = (m: Record<string, unknown>) => Object.keys(m).sort(compareNames);

  for (const id of section("Classes", sorted(o.classes))) {
    const e = o.classes[id]!;
    block(id, ["owl:Class"], [
      ...annotations(e),
      ...e.parents.map((p): Pair => ["rdfs:subClassOf", `:${p}`]),
      // Disjointness is symmetric; write each pair once.
      ...e.disjoint.filter((d) => compareNames(id, d) < 0).map((d): Pair => ["owl:disjointWith", `:${d}`]),
    ]);
  }

  for (const id of section("Object properties", sorted(o.objProps))) {
    const e = o.objProps[id]!;
    const types = ["owl:ObjectProperty"];
    if (e.functional) types.push("owl:FunctionalProperty");
    if (e.transitive) types.push("owl:TransitiveProperty");
    if (e.symmetric) types.push("owl:SymmetricProperty");
    block(id, types, [
      ...annotations(e),
      ...e.parents.map((p): Pair => ["rdfs:subPropertyOf", `:${p}`]),
      ...(e.inverse && compareNames(id, e.inverse) < 0 ? ([["owl:inverseOf", `:${e.inverse}`]] as Pair[]) : []),
      ...e.domain.map((d): Pair => ["rdfs:domain", `:${d}`]),
      ...e.range.map((r): Pair => ["rdfs:range", `:${r}`]),
    ]);
  }

  for (const id of section("Data properties", sorted(o.dataProps))) {
    const e = o.dataProps[id]!;
    block(id, e.functional ? ["owl:DatatypeProperty", "owl:FunctionalProperty"] : ["owl:DatatypeProperty"], [
      ...annotations(e),
      ...e.domain.map((d): Pair => ["rdfs:domain", `:${d}`]),
      ["rdfs:range", e.range],
    ]);
  }

  for (const id of section("Individuals", sorted(o.individuals))) {
    const e = o.individuals[id]!;
    block(id, ["owl:NamedIndividual", ...e.types.map((t) => `:${t}`)], [
      ...annotations(e),
      ...e.obj.map((a): Pair => [`:${a.p}`, `:${a.o}`]),
      ...e.data.map((a): Pair => {
        const range = o.dataProps[a.p]?.range ?? "xsd:string";
        return [`:${a.p}`, range === "xsd:string" ? literal(a.v) : `${literal(a.v)}^^${range}`];
      }),
    ]);
  }

  return out.join("\n").trimEnd() + "\n";
}

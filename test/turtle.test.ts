import { describe, expect, test } from "bun:test";
import { pizzaOntology } from "../src/model/sample.ts";
import { importTurtle } from "../src/turtle/import.ts";
import { parseTurtle } from "../src/turtle/parse.ts";
import { toTurtle } from "../src/turtle/serialize.ts";

describe("Turtle round trip", () => {
  test("export then import reproduces the pizza ontology", () => {
    const original = pizzaOntology();
    const { ontology, skipped } = importTurtle(toTurtle(original));
    expect(skipped).toBe(0);
    expect(ontology.iri).toBe(original.iri);
    // Array order can differ (disjointness is written once per pair), so compare as sets.
    const canon = (o: unknown) =>
      JSON.parse(JSON.stringify(o, (_, v) => (Array.isArray(v) && v.every((x) => typeof x === "string") ? [...v].sort() : v)));
    expect(canon(ontology)).toEqual(canon(original));
  });

  test("export is deterministic", () => {
    expect(toTurtle(pizzaOntology())).toBe(toTurtle(pizzaOntology()));
  });
});

describe("Turtle import", () => {
  const zoo = `
    @prefix : <http://example.org/zoo#> .
    @prefix owl: <http://www.w3.org/2002/07/owl#> .
    @prefix rdfs: <http://www.w3.org/2000/01/rdf-schema#> .
    @prefix xsd: <http://www.w3.org/2001/XMLSchema#> .

    :Animal a owl:Class ; rdfs:label "Animal"@en .
    :Lion rdfs:subClassOf :Animal , [ a owl:Restriction ] .
    :eats a owl:ObjectProperty, owl:TransitiveProperty .
    :age a owl:DatatypeProperty ; rdfs:range xsd:integer .
    :leo a :Lion ; :eats :zebra1 ; :age 7 ; rdfs:comment """A very
      old lion""" .
  `;

  test("reads classes, properties, individuals and literals", () => {
    const { ontology: o, skipped } = importTurtle(zoo);
    expect(o.iri).toBe("http://example.org/zoo#");
    expect(o.classes.Animal!.label).toBe("Animal");
    expect(o.classes.Lion!.parents).toEqual(["Animal"]);
    expect(o.objProps.eats!.transitive).toBe(true);
    expect(o.dataProps.age!.range).toBe("xsd:integer");
    expect(o.individuals.leo!.types).toEqual(["Lion"]);
    expect(o.individuals.leo!.obj).toEqual([{ p: "eats", o: "zebra1" }]);
    expect(o.individuals.leo!.data).toEqual([{ p: "age", v: "7" }]);
    expect(o.individuals.leo!.comment).toContain("old lion");
    expect(o.individuals.zebra1).toBeDefined();
    expect(skipped).toBe(1);
  });

  test("handles a name glued to the final period", () => {
    const { triples } = parseTurtle("@prefix : <http://x#> . :a :b :c.");
    expect(triples).toEqual([["http://x#a", "http://x#b", "http://x#c"]]);
  });

  test("rejects text with no triples", () => {
    expect(() => importTurtle("hello world")).toThrow(/No triples found/);
  });
});

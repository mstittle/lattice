import { describe, expect, test } from "bun:test";
import { pizzaOntology } from "../src/model/sample.ts";
import { reason } from "../src/reasoner/reasoner.ts";
import { isValidLiteral } from "../src/reasoner/datatypes.ts";

describe("reasoner on the pizza sample", () => {
  test("is consistent", () => {
    expect(reason(pizzaOntology()).problems).toEqual([]);
  });

  test("infers an untyped topping's class from the range of hasTopping", () => {
    const types = reason(pizzaOntology()).types.pepperoni1!;
    expect(types.get("PizzaTopping")).toBe("range of hasTopping");
    expect(types.has("Food")).toBe(true);
  });

  test("lifts assertions to super-properties and adds inverses", () => {
    const { triples } = reason(pizzaOntology());
    const has = (s: string, p: string, o: string) => triples.some((t) => t.s === s && t.p === p && t.o === o);
    expect(has("margherita", "hasIngredient", "mozzarella1")).toBe(true);
    expect(has("mozzarella1", "isToppingOf", "margherita")).toBe(true);
    expect(has("thinBase1", "isIngredientOf", "margherita")).toBe(true);
  });

  test("infers superclass membership up the hierarchy", () => {
    const { types } = reason(pizzaOntology());
    expect(types.margherita!.get("NamedPizza")).toBeNull();
    expect(types.margherita!.get("Food")).toBe("domain of hasIngredient");
    expect(types.mozzarella1!.get("CheeseTopping")).toBe("MozzarellaTopping is a subclass of CheeseTopping");
  });
});

describe("consistency checks", () => {
  test("flags a member of two disjoint classes", () => {
    const o = pizzaOntology();
    o.individuals.american!.types.push("PizzaTopping");
    const problems = reason(o).problems;
    expect(problems).toHaveLength(1);
    expect(problems[0]).toMatchObject({ id: "american", severity: "inconsistent" });
  });

  test("flags an unsatisfiable class", () => {
    const o = pizzaOntology();
    o.classes.MozzarellaTopping!.parents.push("MeatTopping");
    const { unsatisfiable } = reason(o);
    expect(Object.keys(unsatisfiable)).toContain("MozzarellaTopping");
  });

  test("flags two values for a functional property", () => {
    const o = pizzaOntology();
    o.individuals.margherita!.obj.push({ p: "hasBase", o: "deepBase1" });
    expect(reason(o).problems.some((p) => p.message.includes("functional property hasBase"))).toBe(true);
  });

  test("flags a literal that doesn't match its datatype", () => {
    const o = pizzaOntology();
    o.individuals.margherita!.data[0]!.v = "lots";
    expect(reason(o).problems.some((p) => p.message.includes("not a valid xsd:integer"))).toBe(true);
  });

  test("closes transitive properties", () => {
    const o = pizzaOntology();
    o.objProps.partOf = { ...o.objProps.hasIngredient!, parents: [], domain: [], range: [], inverse: "", transitive: true };
    o.individuals.margherita!.obj.push({ p: "partOf", o: "tomato1" });
    o.individuals.tomato1!.obj.push({ p: "partOf", o: "Italy" });
    const t = reason(o).triples.find((x) => x.s === "margherita" && x.p === "partOf" && x.o === "Italy");
    expect(t?.why).toBe("partOf is transitive (via tomato1)");
  });
});

test("datatype validation", () => {
  expect(isValidLiteral("xsd:integer", "-12")).toBe(true);
  expect(isValidLiteral("xsd:integer", "1.5")).toBe(false);
  expect(isValidLiteral("xsd:decimal", ".5")).toBe(true);
  expect(isValidLiteral("xsd:boolean", "yes")).toBe(false);
  expect(isValidLiteral("xsd:dateTime", "2027-01-01T13:00:00Z")).toBe(true);
  expect(isValidLiteral("xsd:string", "anything")).toBe(true);
});

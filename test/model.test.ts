import { describe, expect, test } from "bun:test";
import { normalize } from "../src/model/factory.ts";
import { deleteEntity, renameEntity, setInverse } from "../src/model/mutations.ts";
import { axiomCount, inverseOf, uniqueName } from "../src/model/queries.ts";
import { pizzaOntology } from "../src/model/sample.ts";

describe("mutations", () => {
  test("rename updates every reference", () => {
    const o = pizzaOntology();
    renameEntity(o, "classes", "PizzaTopping", "Topping");
    expect(o.classes.PizzaTopping).toBeUndefined();
    expect(o.classes.CheeseTopping!.parents).toEqual(["Topping"]);
    expect(o.classes.Pizza!.disjoint).toContain("Topping");
    expect(o.objProps.hasTopping!.range).toEqual(["Topping"]);
  });

  test("renaming an individual updates assertions pointing at it", () => {
    const o = pizzaOntology();
    renameEntity(o, "individuals", "tomato1", "tomato");
    expect(o.individuals.margherita!.obj).toContainEqual({ p: "hasTopping", o: "tomato" });
  });

  test("deleting a class moves its children up", () => {
    const o = pizzaOntology();
    deleteEntity(o, "classes", "CheeseTopping");
    expect(o.classes.MozzarellaTopping!.parents).toEqual(["PizzaTopping"]);
    expect(o.classes.MeatTopping!.disjoint).not.toContain("CheeseTopping");
  });

  test("deleting an individual drops assertions that target it", () => {
    const o = pizzaOntology();
    deleteEntity(o, "individuals", "Italy");
    expect(o.individuals.margherita!.obj.some((a) => a.o === "Italy")).toBe(false);
  });

  test("setInverse keeps pairs one-to-one", () => {
    const o = pizzaOntology();
    setInverse(o, "hasTopping", "isBaseOf");
    expect(inverseOf(o, "hasTopping")).toBe("isBaseOf");
    expect(inverseOf(o, "isToppingOf")).toBeNull();
    expect(inverseOf(o, "hasBase")).toBeNull();
    setInverse(o, "hasTopping", "");
    expect(inverseOf(o, "isBaseOf")).toBeNull();
  });
});

describe("normalize", () => {
  test("fills defaults and drops dangling references", () => {
    const o = normalize({ classes: { A: { parents: ["Missing"], disjoint: ["B"] }, B: {} } });
    expect(o.iri).toBe("http://example.org/ontology#");
    expect(o.classes.A).toEqual({ label: "", comment: "", parents: [], disjoint: ["B"] });
    expect(o.classes.B!.disjoint).toEqual(["A"]);
  });

  test("tolerates garbage", () => {
    expect(normalize(null).classes).toEqual({});
    expect(normalize({ classes: [1, 2] }).classes).toEqual({});
  });
});

test("queries", () => {
  const o = pizzaOntology();
  expect(uniqueName(o, "NewClass")).toBe("NewClass1");
  expect(axiomCount(o)).toBeGreaterThan(80);
});

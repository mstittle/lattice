import { blank, emptyOntology, normalize } from "./factory.ts";
import type { DataProperty, ObjectProperty, Ontology } from "./types.ts";

/** The classic pizza tutorial ontology, trimmed to named classes. */
export function pizzaOntology(): Ontology {
  const o = emptyOntology("http://example.org/pizza#");

  const cls = (id: string, parents: string[] = [], comment = "") => {
    o.classes[id] = { ...blank("classes"), parents, comment };
  };
  cls("Food", [], "Anything that can be eaten.");
  cls("Pizza", ["Food"], "A baked flatbread with a base and toppings.");
  cls("NamedPizza", ["Pizza"], "A pizza from the menu, known by name.");
  cls("PizzaBase", ["Food"], "The dough a pizza is built on.");
  cls("ThinAndCrispyBase", ["PizzaBase"]);
  cls("DeepPanBase", ["PizzaBase"]);
  cls("PizzaTopping", ["Food"], "Something placed on top of a pizza base.");
  cls("CheeseTopping", ["PizzaTopping"]);
  cls("MozzarellaTopping", ["CheeseTopping"]);
  cls("ParmesanTopping", ["CheeseTopping"]);
  cls("MeatTopping", ["PizzaTopping"]);
  cls("PepperoniTopping", ["MeatTopping"]);
  cls("HamTopping", ["MeatTopping"]);
  cls("VegetableTopping", ["PizzaTopping"]);
  cls("TomatoTopping", ["VegetableTopping"]);
  cls("MushroomTopping", ["VegetableTopping"]);
  cls("OliveTopping", ["VegetableTopping"]);
  cls("SeafoodTopping", ["PizzaTopping"]);
  cls("AnchovyTopping", ["SeafoodTopping"]);
  cls("Country", [], "A nation, used for a pizza's country of origin.");

  const disjoint = (...ids: string[]) => {
    for (const a of ids) o.classes[a]!.disjoint.push(...ids.filter((b) => b !== a));
  };
  disjoint("Pizza", "PizzaBase", "PizzaTopping");
  disjoint("CheeseTopping", "MeatTopping", "VegetableTopping", "SeafoodTopping");
  disjoint("ThinAndCrispyBase", "DeepPanBase");
  disjoint("Food", "Country");

  const op = (id: string, p: Partial<ObjectProperty>) => {
    o.objProps[id] = { ...blank("objProps"), ...p };
  };
  op("hasIngredient", {
    transitive: true,
    domain: ["Food"],
    range: ["Food"],
    inverse: "isIngredientOf",
    comment: "Relates a food to something it is made from.",
  });
  op("isIngredientOf", { transitive: true });
  op("hasTopping", { parents: ["hasIngredient"], domain: ["Pizza"], range: ["PizzaTopping"], inverse: "isToppingOf" });
  op("isToppingOf", { parents: ["isIngredientOf"] });
  op("hasBase", { parents: ["hasIngredient"], functional: true, domain: ["Pizza"], range: ["PizzaBase"], inverse: "isBaseOf" });
  op("isBaseOf", { parents: ["isIngredientOf"] });
  op("hasCountryOfOrigin", { range: ["Country"], functional: true });

  const dp = (id: string, p: Partial<DataProperty>) => {
    o.dataProps[id] = { ...blank("dataProps"), ...p };
  };
  dp("hasCalorieContent", { domain: ["Food"], range: "xsd:integer", functional: true, comment: "Kilocalories per standard serving." });
  dp("isVegetarianFriendly", { domain: ["Food"], range: "xsd:boolean" });

  const ind = (id: string, types: string[], obj: [string, string][] = [], data: [string, string][] = [], comment = "") => {
    o.individuals[id] = {
      ...blank("individuals"),
      types,
      comment,
      obj: obj.map(([p, t]) => ({ p, o: t })),
      data: data.map(([p, v]) => ({ p, v })),
    };
  };
  ind("Italy", ["Country"]);
  ind("America", ["Country"]);
  ind(
    "margherita",
    ["NamedPizza"],
    [["hasTopping", "mozzarella1"], ["hasTopping", "tomato1"], ["hasBase", "thinBase1"], ["hasCountryOfOrigin", "Italy"]],
    [["hasCalorieContent", "263"], ["isVegetarianFriendly", "true"]],
  );
  ind(
    "american",
    ["NamedPizza"],
    [["hasTopping", "pepperoni1"], ["hasTopping", "mozzarella2"], ["hasBase", "deepBase1"], ["hasCountryOfOrigin", "America"]],
    [["hasCalorieContent", "310"]],
    "pepperoni1 has no asserted type. Open it to see what the reasoner infers from the range of hasTopping.",
  );
  ind("mozzarella1", ["MozzarellaTopping"]);
  ind("mozzarella2", ["MozzarellaTopping"]);
  ind("tomato1", ["TomatoTopping"]);
  ind("thinBase1", ["ThinAndCrispyBase"]);
  ind("deepBase1", ["DeepPanBase"]);
  ind("pepperoni1", []);

  return normalize(o);
}

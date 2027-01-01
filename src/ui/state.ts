import type { EntityKind, Ontology } from "../model/types.ts";

export type Tab = EntityKind | "reasoner" | "turtle";

export const TABS: readonly [Tab, string][] = [
  ["classes", "Classes"],
  ["objProps", "Object properties"],
  ["dataProps", "Data properties"],
  ["individuals", "Individuals"],
  ["reasoner", "Reasoner"],
  ["turtle", "Turtle"],
];

export const isEntityTab = (t: Tab): t is EntityKind => t !== "reasoner" && t !== "turtle";

/** Key for an expanded tree node. The hierarchy root uses ROOT as its id. */
export const ROOT = "__root";
export const nodeKey = (kind: EntityKind, id: string) => `${kind}:${id}`;

/** Destructive actions that need a second click. Entity ids are confirmed for delete. */
export type PendingConfirm = string | "__sample" | "__empty" | null;

export interface AppState {
  ontology: Ontology;
  tab: Tab;
  selection: Record<EntityKind, string | null>;
  /** Expanded tree nodes, as `nodeKey`s. */
  expanded: Set<string>;
  filter: string;
  /** On phones, whether the detail pane is showing instead of the list. */
  detailOpen: boolean;
  pendingConfirm: PendingConfirm;
  importMessage: { text: string; error: boolean } | null;
  importText: string;
}

export const SAMPLE_SELECTION: Record<EntityKind, string | null> = {
  classes: "Pizza",
  objProps: "hasTopping",
  dataProps: "hasCalorieContent",
  individuals: "american",
};

export const SAMPLE_EXPANDED = [
  "classes:__root",
  "classes:Food",
  "classes:Pizza",
  "classes:PizzaTopping",
  "objProps:__root",
  "objProps:hasIngredient",
  "objProps:isIngredientOf",
];

export function initialState(ontology: Ontology): AppState {
  return {
    ontology,
    tab: "classes",
    selection: { ...SAMPLE_SELECTION },
    expanded: new Set(SAMPLE_EXPANDED),
    filter: "",
    detailOpen: false,
    pendingConfirm: null,
    importMessage: null,
    importText: "",
  };
}

/** The selected entity on the current tab, if it still exists. */
export function currentId(s: AppState): string | null {
  if (!isEntityTab(s.tab)) return null;
  const id = s.selection[s.tab];
  return id && s.ontology[s.tab][id] ? id : null;
}

/** First entity of each kind by name, for after an import or reset. */
export function firstOfEach(o: Ontology): Record<EntityKind, string | null> {
  const first = (m: Record<string, unknown>) => Object.keys(m).sort((a, b) => a.localeCompare(b, undefined, { sensitivity: "base" }))[0] ?? null;
  return { classes: first(o.classes), objProps: first(o.objProps), dataProps: first(o.dataProps), individuals: first(o.individuals) };
}

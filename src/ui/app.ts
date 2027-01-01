import type { EntityKind } from "../model/types.ts";
import { reason, type Inferences } from "../reasoner/reasoner.ts";
import { saveOntology } from "../storage.ts";
import { tabBar } from "./components/tabs.ts";
import { entityTree } from "./components/tree.ts";
import { byId } from "./html.ts";
import { isEntityTab, nodeKey, ROOT, type AppState } from "./state.ts";
import { reasonerView } from "./views/reasonerView.ts";
import { turtleView } from "./views/turtleView.ts";
import { workspace } from "./views/workspace.ts";

/**
 * The app shell: owns the single AppState and redraws from it.
 * Rendering is a full re-render of #tabs and #main from pure view functions,
 * which is plenty fast for ontologies of a few thousand entities.
 */

let state: AppState;
export const getState = (): AppState => state;

export function mount(initial: AppState): void {
  state = initial;
  render();
}

/** Narrow layout, where the list and the editor take turns. */
export const isPhone = () => window.innerWidth <= 760;

export function render(): void {
  const inf = reason(state.ontology);
  byId("tabs")!.innerHTML = tabBar(state, inf);

  const iri = byId<HTMLInputElement>("iri")!;
  if (document.activeElement !== iri) iri.value = state.ontology.iri;

  const keepFilterFocus = document.activeElement?.id === "q";
  const main = byId("main")!;
  main.innerHTML = isEntityTab(state.tab) ? workspace(state, inf) : state.tab === "reasoner" ? reasonerView(state, inf) : turtleView(state);

  if (keepFilterFocus) {
    const q = byId<HTMLInputElement>("q");
    q?.focus();
    q?.setSelectionRange(q.value.length, q.value.length);
  }
}

/** Redraw only the list, e.g. while typing in the filter, so the input keeps focus. */
export function renderTree(): void {
  const tree = byId("tree");
  if (tree) tree.innerHTML = entityTree(state, reason(state.ontology));
}

let flashTimer: ReturnType<typeof setTimeout> | undefined;

/** A short status message in the header. */
export function flash(message: string, error = false): void {
  const el = byId("status")!;
  el.textContent = message;
  el.className = "status" + (error ? " bad" : "");
  clearTimeout(flashTimer);
  flashTimer = setTimeout(() => (el.textContent = ""), 3200);
}

/** Save, redraw, and optionally report. Call after any ontology change. */
export function commit(message?: string, error = false): void {
  saveOntology(state.ontology);
  render();
  if (message) flash(message, error);
}

/** Save without redrawing, for text fields where a redraw would steal focus. */
export const persist = (): void => saveOntology(state.ontology);

/** Open an entity's editor and expand the tree down to it. */
export function goTo(kind: EntityKind, id: string): void {
  state.tab = kind;
  state.selection[kind] = id;
  state.detailOpen = true;
  state.pendingConfirm = null;
  state.filter = "";
  if (kind === "classes" || kind === "objProps") {
    const inf: Inferences = reason(state.ontology);
    const lineage = kind === "classes" ? inf.classAncestors[id] : inf.propertyAncestors[id];
    state.expanded.add(nodeKey(kind, ROOT));
    for (const a of lineage ?? []) state.expanded.add(nodeKey(kind, a));
  }
  render();
  if (isPhone()) window.scrollTo(0, 0);
}

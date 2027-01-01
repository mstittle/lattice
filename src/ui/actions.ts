import { blank, emptyOntology } from "../model/factory.ts";
import { addDisjoint, deleteEntity, removeDisjoint, renameEntity, setInverse } from "../model/mutations.ts";
import { allNames, uniqueName } from "../model/queries.ts";
import { pizzaOntology } from "../model/sample.ts";
import type { EntityKind } from "../model/types.ts";
import { NAME_PATTERN } from "../model/vocab.ts";
import { importTurtle } from "../turtle/import.ts";
import { toTurtle } from "../turtle/serialize.ts";
import { commit, flash, getState, persist, render } from "./app.ts";
import { byId } from "./html.ts";
import { currentId, firstOfEach, isEntityTab, nodeKey, ROOT, SAMPLE_EXPANDED, SAMPLE_SELECTION } from "./state.ts";

/** Handlers for `data-act` buttons. `el` is the clicked element. */
type ClickAction = (el: HTMLElement) => void;
/** Handlers for `data-act` inputs, run on `change`. */
type ChangeAction = (el: HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement) => void;

const NEW_NAME_BASE: Record<EntityKind, string> = {
  classes: "NewClass",
  objProps: "newProperty",
  dataProps: "newDataProperty",
  individuals: "individual",
};

const BAD_NAME = "Names use letters, digits, _ or - and start with a letter or _.";

/** The selected entity on an entity tab, or null. */
function selected() {
  const s = getState();
  const id = currentId(s);
  if (!id || !isEntityTab(s.tab)) return null;
  return { s, kind: s.tab, id, o: s.ontology };
}

function createEntity(mode: "new" | "child" | "sibling"): void {
  const s = getState();
  if (!isEntityTab(s.tab)) return;
  const kind = s.tab;
  const parentId = currentId(s);
  const name = uniqueName(s.ontology, NEW_NAME_BASE[kind]);
  const entity = blank(kind);

  if ("parents" in entity) {
    if (mode === "child" && parentId) {
      entity.parents = [parentId];
      s.expanded.add(nodeKey(kind, parentId));
    }
    if (mode === "sibling" && parentId) entity.parents = [...(s.ontology[kind][parentId] as { parents: string[] }).parents];
  }
  (s.ontology[kind] as Record<string, unknown>)[name] = entity;
  s.selection[kind] = name;
  s.detailOpen = true;
  s.filter = "";
  s.expanded.add(nodeKey(kind, ROOT));
  commit(`Added ${name}. Rename it in the name field.`);
  const field = byId<HTMLInputElement>("f-name");
  field?.focus();
  field?.select();
}

function copyTurtle(): void {
  const text = toTurtle(getState().ontology);
  const selectInstead = () => {
    const pre = byId("ttl-out");
    if (!pre) return;
    const range = document.createRange();
    range.selectNodeContents(pre);
    const sel = getSelection();
    sel?.removeAllRanges();
    sel?.addRange(range);
    flash("Selected. Press Ctrl+C or ⌘C to copy.");
  };
  try {
    navigator.clipboard.writeText(text).then(() => flash("Turtle copied"), selectInstead);
  } catch {
    selectInstead();
  }
}

function runImport(): void {
  const s = getState();
  const text = byId<HTMLTextAreaElement>("ttl-in")?.value ?? "";
  s.importText = text;
  try {
    const { ontology, tripleCount, skipped } = importTurtle(text);
    s.ontology = ontology;
    s.selection = firstOfEach(ontology);
    s.expanded = new Set([nodeKey("classes", ROOT), nodeKey("objProps", ROOT)]);
    const n = (m: object) => Object.keys(m).length;
    s.importMessage = {
      error: false,
      text:
        `Imported ${tripleCount} triples: ${n(ontology.classes)} classes, ${n(ontology.objProps)} object properties, ` +
        `${n(ontology.dataProps)} data properties, ${n(ontology.individuals)} individuals.` +
        (skipped ? ` Skipped ${skipped} anonymous expression${skipped > 1 ? "s" : ""} (restrictions or lists).` : ""),
    };
    commit("Imported");
  } catch (err) {
    s.importMessage = { text: err instanceof Error ? err.message : String(err), error: true };
    render();
  }
}

function reset(which: "__sample" | "__empty"): void {
  const s = getState();
  if (s.pendingConfirm !== which) {
    s.pendingConfirm = which;
    render();
    return;
  }
  s.pendingConfirm = null;
  s.importMessage = null;
  if (which === "__sample") {
    s.ontology = pizzaOntology();
    s.selection = { ...SAMPLE_SELECTION };
    s.expanded = new Set(SAMPLE_EXPANDED);
    commit("Loaded the pizza sample");
  } else {
    s.ontology = emptyOntology();
    s.selection = { classes: null, objProps: null, dataProps: null, individuals: null };
    commit("Started an empty ontology");
  }
}

export const clickActions: Record<string, ClickAction> = {
  back: () => {
    getState().detailOpen = false;
    render();
  },
  new: () => createEntity("new"),
  "new-child": () => createEntity("child"),
  "new-sibling": () => createEntity("sibling"),

  delete: () => {
    const sel = selected();
    if (!sel) return;
    const { s, kind, id } = sel;
    if (s.pendingConfirm !== id) {
      s.pendingConfirm = id;
      render();
      return;
    }
    deleteEntity(s.ontology, kind, id);
    s.pendingConfirm = null;
    s.selection[kind] = firstOfEach(s.ontology)[kind];
    s.detailOpen = false;
    commit(`Deleted ${id}`);
  },

  remove: (el) => {
    const sel = selected();
    if (!sel) return;
    const { o, kind, id } = sel;
    const field = el.dataset.f!;
    const value = el.dataset.v!;
    if (kind === "classes" && field === "disjoint") removeDisjoint(o, id, value);
    else {
      const entity = o[kind][id] as unknown as Record<string, string[]>;
      entity[field] = entity[field]!.filter((x) => x !== value);
    }
    commit();
  },

  "remove-obj": (el) => {
    const sel = selected();
    if (sel?.kind !== "individuals") return;
    sel.o.individuals[sel.id]!.obj.splice(Number(el.dataset.v), 1);
    commit();
  },
  "remove-data": (el) => {
    const sel = selected();
    if (sel?.kind !== "individuals") return;
    sel.o.individuals[sel.id]!.data.splice(Number(el.dataset.v), 1);
    commit();
  },

  "add-obj": () => {
    const sel = selected();
    if (sel?.kind !== "individuals") return;
    const { o, id } = sel;
    const p = byId<HTMLSelectElement>("na-p")?.value ?? "";
    const target = byId<HTMLInputElement>("na-o")?.value.trim() ?? "";
    if (!p || !target) return flash("Pick a property and type an individual name.", true);
    if (!o.individuals[target]) {
      if (!NAME_PATTERN.test(target)) return flash(BAD_NAME, true);
      if (allNames(o).has(target)) return flash(`${target} is already used by another entity.`, true);
      o.individuals[target] = blank("individuals");
      flash(`Created individual ${target}`);
    }
    const ind = o.individuals[id]!;
    if (ind.obj.some((a) => a.p === p && a.o === target)) return flash("That assertion already exists.", true);
    ind.obj.push({ p, o: target });
    commit();
  },

  "add-data": () => {
    const sel = selected();
    if (sel?.kind !== "individuals") return;
    const p = byId<HTMLSelectElement>("nd-p")?.value ?? "";
    const v = byId<HTMLInputElement>("nd-v")?.value ?? "";
    if (!p || v === "") return flash("Enter a value first.", true);
    sel.o.individuals[sel.id]!.data.push({ p, v });
    commit();
  },

  copy: copyTurtle,
  import: runImport,
  "reset-sample": () => reset("__sample"),
  "reset-empty": () => reset("__empty"),
};

/** Actions that leave a pending confirmation in place (they manage it themselves). */
export const CONFIRMING_ACTIONS = new Set(["delete", "reset-sample", "reset-empty"]);

export const changeActions: Record<string, ChangeAction> = {
  rename: (el) => {
    const sel = selected();
    if (!sel) return;
    const { s, o, kind, id } = sel;
    const next = el.value.trim();
    if (next === id) return;
    if (!NAME_PATTERN.test(next)) {
      el.value = id;
      return flash(BAD_NAME, true);
    }
    if (allNames(o).has(next)) {
      el.value = id;
      return flash(`${next} is already used by another entity.`, true);
    }
    renameEntity(o, kind, id, next);
    if (s.expanded.delete(nodeKey(kind, id))) s.expanded.add(nodeKey(kind, next));
    s.selection[kind] = next;
    commit(`Renamed to ${next}`);
  },

  set: (el) => {
    const sel = selected();
    if (!sel) return;
    const { o, kind, id } = sel;
    const field = el.dataset.f!;
    if (kind === "objProps" && field === "inverse") {
      setInverse(o, id, el.value);
      return commit();
    }
    (o[kind][id] as unknown as Record<string, string>)[field] = el.value;
    // Label and comment don't affect the rest of the page; the datatype range does.
    if (field === "range") commit();
    else persist();
  },

  flag: (el) => {
    const sel = selected();
    if (!sel) return;
    (sel.o[sel.kind][sel.id] as unknown as Record<string, boolean>)[el.dataset.f!] = (el as HTMLInputElement).checked;
    commit();
  },

  add: (el) => {
    const sel = selected();
    if (!sel || !el.value) return;
    const { o, kind, id } = sel;
    const field = el.dataset.f!;
    if (kind === "classes" && field === "disjoint") addDisjoint(o, id, el.value);
    else {
      const list = (o[kind][id] as unknown as Record<string, string[]>)[field]!;
      if (!list.includes(el.value)) list.push(el.value);
    }
    commit();
  },
};

export function setOntologyIri(value: string): void {
  let iri = value.trim();
  if (!iri) return;
  if (!/[#/]$/.test(iri)) iri += "#";
  getState().ontology.iri = iri;
  commit("Ontology IRI updated");
}

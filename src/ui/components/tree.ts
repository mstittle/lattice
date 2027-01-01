import { childrenOf, compareNames, type HierarchyKind } from "../../model/queries.ts";
import type { EntityKind } from "../../model/types.ts";
import { KIND_LABELS } from "../../model/vocab.ts";
import type { Inferences } from "../../reasoner/reasoner.ts";
import { escapeHtml as e } from "../html.ts";
import { nodeKey, ROOT, type AppState } from "../state.ts";
import { glyph } from "./primitives.ts";

const ROOT_LABEL: Record<HierarchyKind, string> = { classes: "owl:Thing", objProps: "owl:topObjectProperty" };

const isHierarchy = (k: EntityKind): k is HierarchyKind => k === "classes" || k === "objProps";

function twisty(key: string, label: string, open: boolean): string {
  return `<button class="tw${open ? " open" : ""}" data-toggle="${e(key)}" aria-label="${open ? "Collapse" : "Expand"} ${e(label)}" aria-expanded="${open}"></button>`;
}

function subtitle(s: AppState, kind: EntityKind, id: string): string {
  if (kind === "individuals") return s.ontology.individuals[id]!.types.join(", ");
  if (kind === "dataProps") return s.ontology.dataProps[id]!.range;
  return "";
}

function row(s: AppState, inf: Inferences, kind: EntityKind, id: string, depth: number, hasChildren: boolean): string {
  const key = nodeKey(kind, id);
  const open = s.expanded.has(key);
  const classes = ["row"];
  if (s.selection[kind] === id) classes.push("sel");
  if (kind === "classes" && inf.unsatisfiable[id]) classes.push("unsat");
  const sub = subtitle(s, kind, id);
  return `<div class="${classes.join(" ")}" style="--d:${depth}">${hasChildren ? twisty(key, id, open) : '<span class="tw-sp"></span>'}<button class="row-main" data-sel="${e(id)}">${glyph(kind)}<span class="nm">${e(id)}</span>${sub ? `<span class="sub">${e(sub)}</span>` : ""}</button></div>`;
}

/** The entity list for the current tab: a hierarchy for classes and object properties, else a flat list. */
export function entityTree(s: AppState, inf: Inferences): string {
  const kind = s.tab as EntityKind;
  const bag = s.ontology[kind] as Record<string, { label: string }>;
  const ids = Object.keys(bag).sort(compareNames);
  const label = KIND_LABELS[kind].toLowerCase();

  if (!ids.length) return `<div class="empty-list">No ${label}s yet. Use the button above to add one.</div>`;

  const q = s.filter.trim().toLowerCase();
  if (q) {
    const hits = ids.filter((id) => id.toLowerCase().includes(q) || bag[id]!.label.toLowerCase().includes(q));
    return hits.length
      ? hits.map((id) => row(s, inf, kind, id, 0, false)).join("")
      : `<div class="empty-list">Nothing matches “${e(s.filter)}”.</div>`;
  }

  if (!isHierarchy(kind)) return ids.map((id) => row(s, inf, kind, id, 0, false)).join("");

  const rootKey = nodeKey(kind, ROOT);
  const rootOpen = s.expanded.has(rootKey);
  const rows = [
    `<div class="row root">${twisty(rootKey, "root", rootOpen)}<span class="row-main">${glyph("thing")}<span class="nm">${ROOT_LABEL[kind]}</span></span></div>`,
  ];
  // Depth-first; `path` guards against cycles in hand-edited data.
  const walk = (parent: string | null, depth: number, path: Set<string>) => {
    for (const c of childrenOf(s.ontology, kind, parent)) {
      if (path.has(c)) continue;
      const hasChildren = childrenOf(s.ontology, kind, c).length > 0;
      rows.push(row(s, inf, kind, c, depth, hasChildren));
      if (hasChildren && s.expanded.has(nodeKey(kind, c))) walk(c, depth + 1, new Set([...path, c]));
    }
  };
  if (rootOpen) walk(null, 1, new Set());
  return rows.join("");
}

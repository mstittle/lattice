import type { EntityKind } from "../../model/types.ts";
import { compareNames } from "../../model/queries.ts";
import { escapeHtml as e } from "../html.ts";

/**
 * Small presentational building blocks. Each returns an HTML string; clicks
 * are handled by the delegated listeners in events.ts via data-* attributes:
 *   data-goto + data-id   navigate to an entity
 *   data-act              run an action (see actions.ts)
 */

/** The shape-and-colour marker for an entity kind (circle, square, ring, diamond). */
export const glyph = (kind: EntityKind | "thing") => `<span class="glyph g-${kind}"></span>`;

export const section = (title: string, body: string, hint = "") =>
  `<section class="sec"><h3>${title}${hint ? `<span class="hint">${hint}</span>` : ""}</h3>${body}</section>`;

/** A link-like button that opens an entity. */
export const entityLink = (kind: EntityKind, id: string, cls = "link") =>
  `<button class="${cls}" data-goto="${kind}" data-id="${e(id)}">${e(id)}</button>`;

export interface EditableChipsProps {
  /** Entity field the chips edit, e.g. "parents". */
  field: string;
  values: string[];
  kind: EntityKind;
  candidates: string[];
  /** Shown when there are no values. */
  emptyText?: string;
}

/** Removable chips plus an "+ Add" picker of the remaining candidates. */
export function editableChips({ field, values, kind, candidates, emptyText = "" }: EditableChipsProps): string {
  const chips = values
    .map(
      (v) =>
        `<span class="chip">${glyph(kind)}${entityLink(kind, v, "chip-go")}<button class="chip-x" data-act="remove" data-f="${field}" data-v="${e(v)}" aria-label="Remove ${e(v)}">×</button></span>`,
    )
    .join("");
  const options = candidates
    .filter((c) => !values.includes(c))
    .sort(compareNames)
    .map((c) => `<option value="${e(c)}">${e(c)}</option>`)
    .join("");
  const picker = options
    ? `<select class="adder" id="add-${field}" data-act="add" data-f="${field}" aria-label="Add to ${field}"><option value="">+ Add</option>${options}</select>`
    : "";
  return `<div class="chips">${chips || (emptyText ? `<span class="none">${emptyText}</span>` : "")}${picker}</div>`;
}

export interface ReadOnlyChip {
  id: string;
  /** If set, the chip is drawn dashed as inferred, with this as its tooltip. */
  why?: string | null;
}

export function readOnlyChips(items: ReadOnlyChip[], kind: EntityKind, emptyText: string): string {
  if (!items.length) return `<div class="chips"><span class="none">${emptyText}</span></div>`;
  return `<div class="chips">${items
    .map(
      ({ id, why }) =>
        `<span class="chip ro${why ? " inf" : ""}"${why ? ` title="Inferred: ${e(why)}"` : ""}>${glyph(kind)}${entityLink(kind, id, "chip-go")}</span>`,
    )
    .join("")}</div>`;
}

export const checkbox = (field: string, label: string, checked: boolean, title = "") =>
  `<label class="chk"${title ? ` title="${e(title)}"` : ""}><input type="checkbox" id="f-${field}" data-act="flag" data-f="${field}"${checked ? " checked" : ""}>${label}</label>`;

export const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;

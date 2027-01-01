import type { EntityKind } from "../../model/types.ts";
import { KIND_LABELS } from "../../model/vocab.ts";
import type { Inferences } from "../../reasoner/reasoner.ts";
import { entityTree } from "../components/tree.ts";
import { escapeHtml as e } from "../html.ts";
import { currentId, type AppState } from "../state.ts";
import { classDetail } from "./classDetail.ts";
import { individualDetail } from "./individualDetail.ts";
import { dataPropertyDetail, objectPropertyDetail } from "./propertyDetail.ts";

function toolbar(kind: EntityKind, id: string | null, confirming: boolean): string {
  const del = `<button class="btn ${confirming ? "confirm" : "danger"}" data-act="delete"${id ? "" : " disabled"}>${confirming ? "Confirm delete" : "Delete"}</button>`;
  switch (kind) {
    case "classes":
      return `<button class="btn primary" data-act="new-child">+ Subclass</button><button class="btn" data-act="new-sibling"${id ? "" : " disabled"}>+ Sibling</button>${del}`;
    case "objProps":
      return `<button class="btn primary" data-act="new">+ Property</button><button class="btn" data-act="new-child">+ Sub-property</button>${del}`;
    case "dataProps":
      return `<button class="btn primary" data-act="new">+ Property</button>${del}`;
    case "individuals":
      return `<button class="btn primary" data-act="new">+ Individual</button>${del}`;
  }
}

function detail(s: AppState, kind: EntityKind, id: string | null, inf: Inferences): string {
  if (!id) return `<div class="empty">Select a ${KIND_LABELS[kind].toLowerCase()} from the list, or add a new one.</div>`;
  switch (kind) {
    case "classes":
      return classDetail(s.ontology, id, inf);
    case "objProps":
      return objectPropertyDetail(s.ontology, id, inf);
    case "dataProps":
      return dataPropertyDetail(s.ontology, id);
    case "individuals":
      return individualDetail(s.ontology, id, inf);
  }
}

/** List on the left, editor on the right. On phones one shows at a time. */
export function workspace(s: AppState, inf: Inferences): string {
  const kind = s.tab as EntityKind;
  const id = currentId(s);
  const label = KIND_LABELS[kind];
  return `<div class="ws${s.detailOpen && id ? " open" : ""}">
    <section class="list" aria-label="${label} list">
      <div class="toolbar">${toolbar(kind, id, !!id && s.pendingConfirm === id)}</div>
      <input id="q" class="search" placeholder="Filter ${label.toLowerCase()}s" value="${e(s.filter)}" autocomplete="off" aria-label="Filter">
      <div class="tree" id="tree">${entityTree(s, inf)}</div>
    </section>
    <section class="detail">${detail(s, kind, id, inf)}</section>
  </div>`;
}

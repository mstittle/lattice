import type { EntityKind } from "../model/types.ts";
import { changeActions, clickActions, CONFIRMING_ACTIONS, setOntologyIri } from "./actions.ts";
import { flash, getState, goTo, isPhone, render, renderTree } from "./app.ts";
import { byId } from "./html.ts";
import type { Tab } from "./state.ts";

/**
 * One set of delegated listeners on the document. Views stay pure HTML;
 * behaviour is wired through data attributes:
 *   data-goto/data-id  data-tab  data-toggle  data-sel  data-act
 */
export function bindEvents(): void {
  document.addEventListener("click", (ev) => {
    const target = ev.target as HTMLElement;
    const s = getState();

    const link = target.closest<HTMLElement>("[data-goto]");
    if (link) return goTo(link.dataset.goto as EntityKind, link.dataset.id!);

    const tab = target.closest<HTMLElement>("[data-tab]");
    if (tab) {
      s.tab = tab.dataset.tab as Tab;
      s.pendingConfirm = null;
      s.filter = "";
      return render();
    }

    const toggle = target.closest<HTMLElement>("[data-toggle]");
    if (toggle) {
      const key = toggle.dataset.toggle!;
      if (!s.expanded.delete(key)) s.expanded.add(key);
      return renderTree();
    }

    const rowButton = target.closest<HTMLElement>("[data-sel]");
    if (rowButton && s.tab !== "reasoner" && s.tab !== "turtle") {
      s.selection[s.tab] = rowButton.dataset.sel!;
      s.detailOpen = true;
      s.pendingConfirm = null;
      render();
      if (isPhone()) window.scrollTo(0, 0);
      return;
    }

    const button = target.closest<HTMLButtonElement>("button[data-act]");
    const action = button && clickActions[button.dataset.act!];
    if (button && action) {
      if (!CONFIRMING_ACTIONS.has(button.dataset.act!)) s.pendingConfirm = null;
      action(button);
    }
  });

  document.addEventListener("change", (ev) => {
    const el = ev.target as HTMLInputElement;

    if (el.id === "ttl-file") {
      const file = el.files?.[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => {
        getState().importText = String(reader.result);
        const ta = byId<HTMLTextAreaElement>("ttl-in");
        if (ta) ta.value = getState().importText;
        flash(`Loaded ${file.name}. Press Import to use it.`);
      };
      reader.readAsText(file);
      return;
    }

    if (el.id === "iri") {
      setOntologyIri(el.value);
      el.value = getState().ontology.iri;
      return;
    }

    const field = el.closest<HTMLInputElement>("input[data-act], select[data-act], textarea[data-act]");
    const action = field && changeActions[field.dataset.act!];
    if (field && action) action(field);
  });

  document.addEventListener("input", (ev) => {
    const el = ev.target as HTMLInputElement;
    if (el.id === "q") {
      getState().filter = el.value;
      renderTree();
    }
    if (el.id === "ttl-in") getState().importText = el.value;
  });

  document.addEventListener("keydown", (ev) => {
    if (ev.key !== "Enter") return;
    const el = ev.target as HTMLElement;
    if (el.id === "f-name" || el.id === "iri" || el.id === "f-label") {
      ev.preventDefault();
      el.blur();
    }
    if (el.id === "na-o") {
      ev.preventDefault();
      clickActions["add-obj"]!(el);
    }
    if (el.id === "nd-v") {
      ev.preventDefault();
      clickActions["add-data"]!(el);
    }
  });
}

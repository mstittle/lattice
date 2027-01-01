import type { Inferences } from "../../reasoner/reasoner.ts";
import { isEntityTab, TABS, type AppState } from "../state.ts";
import { glyph } from "./primitives.ts";

/** The view switcher, with entity counts and the reasoner's problem badge. */
export function tabBar(s: AppState, inf: Inferences): string {
  return TABS.map(([tab, label]) => {
    let extra = "";
    if (isEntityTab(tab)) extra = `<span class="n">${Object.keys(s.ontology[tab]).length}</span>`;
    if (tab === "reasoner")
      extra = inf.problems.length ? `<span class="badge">${inf.problems.length}</span>` : `<span class="badge ok">✓</span>`;
    return `<button class="tab" role="tab" data-tab="${tab}" aria-selected="${s.tab === tab}">${isEntityTab(tab) ? glyph(tab) : ""}${label}${extra}</button>`;
  }).join("");
}

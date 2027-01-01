import { normalize } from "./model/factory.ts";
import type { Ontology } from "./model/types.ts";

/** Same key as the single-file version, so existing work carries over. */
const KEY = "lattice-ontology-v1";

/** The saved ontology, or null if there is none or storage is unavailable. */
export function loadOntology(): Ontology | null {
  try {
    const text = localStorage.getItem(KEY);
    if (!text) return null;
    const parsed: unknown = JSON.parse(text);
    return parsed && typeof parsed === "object" && "classes" in parsed ? normalize(parsed) : null;
  } catch {
    return null;
  }
}

export function saveOntology(o: Ontology): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(o));
  } catch {
    // Private mode or quota exceeded: the editor keeps working in memory.
  }
}

import type { Annotated, EntityKind } from "../../model/types.ts";
import { KIND_LABELS } from "../../model/vocab.ts";
import { escapeHtml as e } from "../html.ts";
import { glyph } from "./primitives.ts";

/** Name (editable, renames on change), full IRI, rdfs:label and rdfs:comment. */
export function entityHeader(kind: EntityKind, id: string, entity: Annotated, iri: string): string {
  return `<div class="dhead"><button class="btn back" data-act="back">← List</button>${glyph(kind)}<input id="f-name" class="name" value="${e(id)}" data-act="rename" aria-label="Name" spellcheck="false" autocomplete="off"><span class="kindtag">${KIND_LABELS[kind]}</span></div>
  <div class="iriline mono">${e(iri + id)}</div>
  <div class="grid2"><label class="fld"><span>rdfs:label</span><input id="f-label" data-act="set" data-f="label" value="${e(entity.label)}" placeholder="Human-readable name"></label></div>
  <label class="fld"><span>rdfs:comment</span><textarea id="f-comment" data-act="set" data-f="comment" rows="2" placeholder="What this entity means">${e(entity.comment)}</textarea></label>`;
}

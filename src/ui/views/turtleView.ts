import { highlightTurtle } from "../highlightTurtle.ts";
import { toTurtle } from "../../turtle/serialize.ts";
import { escapeHtml as e } from "../html.ts";
import type { AppState } from "../state.ts";

export function turtleView(s: AppState): string {
  const msg = s.importMessage ? `<div class="msg ${s.importMessage.error ? "bad" : "ok"}">${e(s.importMessage.text)}</div>` : "";
  const confirmSample = s.pendingConfirm === "__sample";
  const confirmEmpty = s.pendingConfirm === "__empty";

  return `<div class="ttl-grid">
  <section class="panel"><div class="ph"><h2>Export</h2><button class="btn primary" data-act="copy">Copy Turtle</button></div><pre class="ttl mono" id="ttl-out">${highlightTurtle(toTurtle(s.ontology))}</pre></section>
  <section>
    <section class="panel"><h2>Import</h2><p>Paste Turtle or choose a .ttl file. Importing replaces the current ontology. Named classes, properties, individuals and their axioms come through; restrictions and lists are skipped.</p>
      <textarea id="ttl-in" class="mono" rows="10" placeholder="@prefix : &lt;http://example.org/zoo#&gt; .&#10;:Animal a owl:Class .">${e(s.importText)}</textarea>
      <div class="actions"><label class="btn" for="ttl-file">Choose file</label><input type="file" id="ttl-file" class="vh" accept=".ttl,.n3,.nt,.txt,text/turtle"><button class="btn primary" data-act="import">Import</button></div>${msg}
    </section>
    <section class="panel"><h2>Start over</h2><p>Your work is saved in this browser. These replace it.</p><div class="actions">
      <button class="btn${confirmSample ? " confirm" : ""}" data-act="reset-sample">${confirmSample ? "Confirm: load sample" : "Load pizza sample"}</button>
      <button class="btn${confirmEmpty ? " confirm" : ""}" data-act="reset-empty">${confirmEmpty ? "Confirm: start empty" : "New empty ontology"}</button>
    </div></section>
  </section>
</div>`;
}

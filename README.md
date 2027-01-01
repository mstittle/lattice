# Lattice

A browser-based OWL ontology editor in the spirit of [Protégé](https://protege.stanford.edu/), written in TypeScript and built with [Bun](https://bun.sh). It has no framework and no server: the build is a static page you can host anywhere.

## Getting started

```sh
bun install
bun run dev        # dev server with hot reload
bun test           # unit tests
bun run typecheck  # tsc --noEmit, strict mode
bun run build      # static site in dist/
```

Pushing to `main` runs the tests and deploys `dist/` to GitHub Pages through `.github/workflows/ci.yml`. To turn this on, go to Settings → Pages and set the source to **GitHub Actions**.

## Features

- **Classes**: a collapsible hierarchy under `owl:Thing`, with subclass and disjointness axioms.
- **Object properties**: sub-properties, domain, range, inverses, and the functional, transitive and symmetric flags.
- **Data properties**: domain, XSD datatype range and a functional flag.
- **Individuals**: types, object property assertions and data property assertions.
- **Reasoner**: runs on every edit.
  - Infers types from the class hierarchy and from domains and ranges.
  - Infers assertions from sub-property, inverse, symmetric and transitive axioms.
  - Flags unsatisfiable classes, members of disjoint classes, functional-property violations and literals that don't match their datatype.
- **Turtle**: exports the ontology as Turtle and imports pasted text or `.ttl` files.
- **Persistence**: saves your work to the browser's `localStorage`.

It ships with the classic pizza ontology as sample data.

## Project layout

```
index.html                 App shell; Bun bundles it and everything it imports
src/
  main.ts                  Entry point: load the saved ontology, bind events, first render
  storage.ts               localStorage load/save
  styles.css               Design tokens (light and dark) and component styles
  model/                   Pure domain model, no DOM
    types.ts               Ontology, OwlClass, ObjectProperty, DataProperty, Individual
    vocab.ts               OWL/RDF/RDFS/XSD namespaces, labels, name rules
    factory.ts             Blank entities, empty ontology, normalize()
    queries.ts             Ancestors, children, inverses, unique names, metrics
    mutations.ts           Rename, delete, disjointness, inverses; keep references valid
    sample.ts              Pizza sample ontology
  reasoner/                Pure, no DOM
    reasoner.ts            Forward-chaining inference and consistency checks
    datatypes.ts           XSD literal validation
  turtle/                  Pure, no DOM
    serialize.ts           Ontology → Turtle
    parse.ts               Turtle tokenizer and triple reader
    import.ts              Triples → Ontology, inferring entity kinds
  ui/
    state.ts               AppState and tab definitions
    app.ts                 Owns state; render(), commit(), flash(), goTo()
    actions.ts             What each button and field does
    events.ts              Delegated DOM listeners (data-act, data-goto, …)
    html.ts                escapeHtml, byId
    highlightTurtle.ts     Turtle syntax colouring
    components/            Reusable pieces: tabs, tree, chips, entity header
    views/                 One file per screen: workspace, class/property/individual
                           editors, reasoner report, Turtle import/export
test/                      bun test suites for model, reasoner and Turtle
```

The model, reasoner and Turtle modules never touch the DOM, so they are unit-tested directly and can be reused elsewhere, for example in a CLI or on a server. Components and views are pure functions from state to HTML strings. `events.ts` is the one place where DOM events are wired to actions.

## Limitations

- Anonymous class expressions such as `hasTopping some CheeseTopping`, restrictions and RDF lists are not supported. Import skips them.
- The reasoner is a rule-based approximation. It is not a complete OWL 2 DL reasoner like HermiT or Pellet.

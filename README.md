# Lattice

A browser-based OWL ontology editor in the spirit of [Protégé](https://protege.stanford.edu/). It's a single HTML file with no build step and no server.

Open `index.html` in a browser, or serve the folder with GitHub Pages.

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

## Limitations

- Anonymous class expressions such as `hasTopping some CheeseTopping`, restrictions and RDF lists are not supported. Import skips them.
- The reasoner is a rule-based approximation. It is not a complete OWL 2 DL reasoner like HermiT or Pellet.

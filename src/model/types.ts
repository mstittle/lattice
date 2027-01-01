/** The four kinds of named entity Lattice edits. Keys double as storage keys. */
export type EntityKind = "classes" | "objProps" | "dataProps" | "individuals";

export interface Annotated {
  /** rdfs:label */
  label: string;
  /** rdfs:comment */
  comment: string;
}

export interface OwlClass extends Annotated {
  /** Direct superclasses (rdfs:subClassOf). */
  parents: string[];
  /** owl:disjointWith. Kept symmetric by `normalize` and the mutations. */
  disjoint: string[];
}

export interface ObjectProperty extends Annotated {
  /** Direct super-properties (rdfs:subPropertyOf). */
  parents: string[];
  domain: string[];
  range: string[];
  /** owl:inverseOf, or "" for none. */
  inverse: string;
  functional: boolean;
  transitive: boolean;
  symmetric: boolean;
}

export interface DataProperty extends Annotated {
  domain: string[];
  /** A prefixed XSD datatype such as "xsd:integer". */
  range: string;
  functional: boolean;
}

export interface ObjectAssertion {
  /** Object property name. */
  p: string;
  /** Target individual name. */
  o: string;
}

export interface DataAssertion {
  /** Data property name. */
  p: string;
  /** Lexical form of the literal. */
  v: string;
}

export interface Individual extends Annotated {
  types: string[];
  obj: ObjectAssertion[];
  data: DataAssertion[];
}

export interface EntityMap {
  classes: Record<string, OwlClass>;
  objProps: Record<string, ObjectProperty>;
  dataProps: Record<string, DataProperty>;
  individuals: Record<string, Individual>;
}

/** The entity type stored under a given kind. */
export type EntityOf<K extends EntityKind> = EntityMap[K][string];

export interface Ontology extends EntityMap {
  /** Namespace IRI; always ends in "#" or "/". Entity IRIs are `iri + name`. */
  iri: string;
}

export const ENTITY_KINDS: readonly EntityKind[] = ["classes", "objProps", "dataProps", "individuals"];

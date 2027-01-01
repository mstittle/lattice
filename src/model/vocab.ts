import type { EntityKind } from "./types.ts";

export const OWL = "http://www.w3.org/2002/07/owl#";
export const RDF = "http://www.w3.org/1999/02/22-rdf-syntax-ns#";
export const RDFS = "http://www.w3.org/2000/01/rdf-schema#";
export const XSD = "http://www.w3.org/2001/XMLSchema#";

/** Datatypes offered in the data property range picker. */
export const XSD_TYPES = ["xsd:string", "xsd:integer", "xsd:decimal", "xsd:boolean", "xsd:dateTime"] as const;

export const KIND_LABELS: Record<EntityKind, string> = {
  classes: "Class",
  objProps: "Object property",
  dataProps: "Data property",
  individuals: "Individual",
};

/** Local names Lattice accepts: a letter or underscore, then letters, digits, `_` or `-`. */
export const NAME_PATTERN = /^[A-Za-z_][\w-]*$/;

export const isBuiltinIri = (iri: string): boolean => [OWL, RDF, RDFS, XSD].some((ns) => iri.startsWith(ns));

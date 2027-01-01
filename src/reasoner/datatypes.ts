/** Is `value` a valid lexical form for the prefixed XSD datatype? Unknown datatypes accept anything. */
export function isValidLiteral(datatype: string, value: string): boolean {
  switch (datatype) {
    case "xsd:integer":
      return /^[+-]?\d+$/.test(value);
    case "xsd:decimal":
      return /^[+-]?(\d+\.?\d*|\.\d+)$/.test(value);
    case "xsd:boolean":
      return /^(true|false|1|0)$/.test(value);
    case "xsd:dateTime":
      return /^\d{4}-\d\d-\d\dT\d\d:\d\d/.test(value) && !Number.isNaN(Date.parse(value));
    default:
      return true;
  }
}

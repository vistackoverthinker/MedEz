import { CSV_FIELD_SPECS, type CsvCanonicalField } from "../schemas/csvImport.js";

function normalizeHeader(value: string): string {
  return value
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "");
}

export function suggestColumnMapping(headers: string[]): Partial<Record<CsvCanonicalField, string>> {
  const normalizedToRaw = new Map<string, string>();
  for (const h of headers) {
    const norm = normalizeHeader(h);
    if (norm && !normalizedToRaw.has(norm)) {
      normalizedToRaw.set(norm, h);
    }
  }

  const mapping: Partial<Record<CsvCanonicalField, string>> = {};
  for (const spec of CSV_FIELD_SPECS) {
    const candidates = [normalizeHeader(spec.key), ...spec.aliases.map(normalizeHeader)];
    for (const candidate of candidates) {
      const matchedHeader = normalizedToRaw.get(candidate);
      if (matchedHeader) {
        mapping[spec.key] = matchedHeader;
        break;
      }
    }
  }

  return mapping;
}

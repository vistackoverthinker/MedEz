import Papa from "papaparse";
import {
  CSV_CANONICAL_FIELDS,
  CSV_FIELD_SPECS,
  csvImportRowSchema,
  type CsvCanonicalField,
  type CsvDuplicateStrategy,
  type CsvImportNormalizedRow,
  type CsvValidationErrorItem,
  type CsvValidationRowPreview
} from "@medez/shared";

export interface ParsedCsvDocument {
  headers: string[];
  rows: Record<string, string>[];
}

export interface StagedValidRow {
  rowNumber: number;
  data: CsvImportNormalizedRow;
  reusesExistingMedicine: boolean;
}

export interface CsvValidationSummary {
  totalRows: number;
  validRows: StagedValidRow[];
  duplicateErrors: CsvValidationErrorItem[];
  validationErrors: CsvValidationErrorItem[];
  previews: CsvValidationRowPreview[];
}

export function parseCsvContent(csvText: string): ParsedCsvDocument {
  const result = Papa.parse<Record<string, string>>(csvText, {
    header: true,
    skipEmptyLines: "greedy",
    transformHeader: (header) => header.trim()
  });

  const headers = (result.meta.fields ?? []).map((h) => h.trim()).filter(Boolean);
  const rows = result.data.filter((row) =>
    Object.values(row).some((val) => typeof val === "string" && val.trim().length > 0)
  );

  return { headers, rows };
}

export function validateColumnMappingCompleteness(
  columnMapping: Record<string, string>,
  availableHeaders: string[]
): string[] {
  const headerSet = new Set(availableHeaders);
  const missing: string[] = [];

  for (const spec of CSV_FIELD_SPECS) {
    if (!spec.required) continue;
    const mappedHeader = columnMapping[spec.key];
    if (!mappedHeader || !headerSet.has(mappedHeader)) {
      missing.push(spec.label);
    }
  }

  return missing;
}

export function buildBatchCompositeKey(sku: string, batchNumber: string): string {
  return `${sku.trim().toUpperCase()}::${batchNumber.trim().toUpperCase()}`;
}

export function validateMappedCsvRows(params: {
  rows: Record<string, string>[];
  columnMapping: Record<string, string>;
  duplicateStrategy: CsvDuplicateStrategy;
  existingSkus: Set<string>;
  existingBatchKeys: Set<string>;
}): CsvValidationSummary {
  const validRows: StagedValidRow[] = [];
  const duplicateErrors: CsvValidationErrorItem[] = [];
  const validationErrors: CsvValidationErrorItem[] = [];
  const previews: CsvValidationRowPreview[] = [];
  const seenKeysInFile = new Set<string>();

  params.rows.forEach((rawRow, idx) => {
    const rowNumber = idx + 2; // 1-indexed + header row
    const mappedInput: Record<string, unknown> = {};

    for (const field of CSV_CANONICAL_FIELDS) {
      const header = params.columnMapping[field as CsvCanonicalField];
      if (header && header in rawRow) {
        mappedInput[field] = rawRow[header];
      }
    }

    const parsed = csvImportRowSchema.safeParse(mappedInput);
    if (!parsed.success) {
      const rawSku = String(mappedInput.sku ?? "").trim().toUpperCase();
      const rawBatch = String(mappedInput.batchNumber ?? "").trim().toUpperCase();

      const firstIssue = parsed.error.issues[0];
      for (const issue of parsed.error.issues) {
        validationErrors.push({
          rowNumber,
          sku: rawSku,
          batchNumber: rawBatch,
          field: issue.path.join(".") || "row",
          message: issue.message
        });
      }

      previews.push({
        rowNumber,
        sku: rawSku || "—",
        medicineName: String(mappedInput.medicineName ?? "—"),
        batchNumber: rawBatch || "—",
        expiryDate: String(mappedInput.expiryDate ?? "—"),
        quantityReceived: Number(mappedInput.quantityReceived) || 0,
        salePrice: Number(mappedInput.salePrice) || 0,
        rowStatus: "error",
        reusesExistingMedicine: false,
        message: firstIssue?.message ?? "Invalid row"
      });
      return;
    }

    const row = parsed.data;
    const compositeKey = buildBatchCompositeKey(row.sku, row.batchNumber);
    const isDuplicateInFile = seenKeysInFile.has(compositeKey);
    const isDuplicateInDb = params.existingBatchKeys.has(compositeKey);

    if (isDuplicateInFile || isDuplicateInDb) {
      const dupReason = isDuplicateInFile
        ? "Duplicate SKU + Batch inside CSV file"
        : "Batch already exists in database (existing stock/price will not be overwritten)";

      duplicateErrors.push({
        rowNumber,
        sku: row.sku,
        batchNumber: row.batchNumber,
        field: "batchNumber",
        message: dupReason
      });

      if (params.duplicateStrategy === "reject") {
        validationErrors.push({
          rowNumber,
          sku: row.sku,
          batchNumber: row.batchNumber,
          field: "batchNumber",
          message: dupReason
        });
      }

      previews.push({
        rowNumber,
        sku: row.sku,
        medicineName: row.medicineName,
        batchNumber: row.batchNumber,
        expiryDate: row.expiryDate,
        quantityReceived: row.quantityReceived,
        salePrice: row.salePrice,
        rowStatus: "duplicate_batch",
        reusesExistingMedicine: params.existingSkus.has(row.sku),
        message: dupReason
      });
      return;
    }

    seenKeysInFile.add(compositeKey);
    const reusesExistingMedicine = params.existingSkus.has(row.sku);

    validRows.push({
      rowNumber,
      data: row,
      reusesExistingMedicine
    });

    previews.push({
      rowNumber,
      sku: row.sku,
      medicineName: row.medicineName,
      batchNumber: row.batchNumber,
      expiryDate: row.expiryDate,
      quantityReceived: row.quantityReceived,
      salePrice: row.salePrice,
      rowStatus: "valid",
      reusesExistingMedicine,
      message: reusesExistingMedicine ? "Adds new batch to existing medicine SKU" : "Creates medicine & batch"
    });
  });

  return {
    totalRows: params.rows.length,
    validRows,
    duplicateErrors,
    validationErrors,
    previews
  };
}

export function buildErrorReportCsv(errors: CsvValidationErrorItem[]): string {
  return Papa.unparse(
    errors.map((e) => ({
      rowNumber: e.rowNumber,
      sku: e.sku,
      batchNumber: e.batchNumber,
      field: e.field,
      message: e.message
    }))
  );
}

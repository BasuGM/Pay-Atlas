import Papa from "papaparse";
import { z } from "zod";
import { columnNames, type Posting, type PreparedDataset, type SourceColumn } from "./source";

export const monthSchema = z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/);
const idSchema = z.string().regex(/^[a-f0-9]{12}$/i);
const textSchema = z.string().transform((value) => value.replace(/\s+/gu, " ").trim() || null);
const salarySchema = z.string().trim().regex(/^\d+(\.\d+)?$/).transform(Number).pipe(z.number().nonnegative());
const salaryColumns = ["salary_min_inr", "salary_max_inr", "salary_mid_inr"] as const;

const fieldCounts = () => Object.fromEntries(columnNames.map((column) => [column, 0])) as Record<SourceColumn, number>;

export function prepareDataset(csv: string): PreparedDataset {
  const parsed = Papa.parse<Record<SourceColumn, string>>(csv, { header: true, skipEmptyLines: "greedy" });
  if (parsed.errors.length || parsed.meta.fields?.join(",") !== columnNames.join(",")) {
    throw new Error("Unexpected Fliar CSV columns or malformed CSV records.");
  }
  const quality = { missing: fieldCounts(), invalid: fieldCounts(), invalidRanges: 0, maskedCompanies: 0 };
  const ids = new Set<string>();
  const rows = parsed.data.map((source, index) => {
    const id = idSchema.safeParse(source.posting_id);
    const month = monthSchema.safeParse(source.posted_month);
    if (!id.success || !month.success || ids.has(id.data)) {
      throw new Error(`Invalid month, invalid ID, or duplicate ID in source record ${index + 1}.`);
    }
    ids.add(id.data);

    const record = Object.fromEntries(columnNames.map((column) => {
      const value = textSchema.parse(source[column]);
      if (value === null) quality.missing[column]++;
      return [column, value];
    })) as Posting;
    for (const column of salaryColumns) {
      const raw = source[column].trim();
      const result = raw ? salarySchema.safeParse(raw) : null;
      record[column] = result?.success ? result.data : null;
      if (result && !result.success) quality.invalid[column]++;
    }

    const { salary_min_inr: minimum, salary_max_inr: maximum, salary_mid_inr: midpoint } = record;
    if (minimum !== null && maximum !== null && minimum > maximum) {
      quality.invalidRanges++;
      quality.invalid.salary_min_inr++;
      quality.invalid.salary_max_inr++;
      record.salary_min_inr = null;
      record.salary_max_inr = null;
    } else if (midpoint !== null && ((minimum !== null && midpoint < minimum) || (maximum !== null && midpoint > maximum))) {
      quality.invalid.salary_mid_inr++;
      record.salary_mid_inr = null;
    }
    if (record.company && /^\*+$/u.test(record.company)) {
      quality.maskedCompanies++;
      record.company = null;
    }
    return record;
  });
  if (!rows.length) throw new Error("The Fliar CSV has no data rows.");
  const months = rows.map((row) => row.posted_month).sort();
  return { rows, quality, firstMonth: months[0], lastMonth: months[months.length - 1] };
}

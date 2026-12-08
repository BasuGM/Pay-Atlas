import { z } from "zod";
import { categoricalFilters, categoryKey, type CategoryFilter } from "./dimensions";
import type { Posting } from "./source";

const month = z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/).nullable();
const salary = z.number().nonnegative().nullable();

export const filtersSchema = z.object({
  categories: z.partialRecord(z.enum(categoricalFilters), z.array(z.string().min(1).max(250)).max(500)),
  title: z.string().max(200),
  from: month,
  to: month,
  minSalary: salary,
  maxSalary: salary,
}).refine((value) => (
  (!value.from || !value.to || value.from <= value.to) &&
  (value.minSalary === null || value.maxSalary === null || value.minSalary <= value.maxSalary)
));

export type Filters = z.infer<typeof filtersSchema>;
export const emptyFilters: Filters = { categories: {}, title: "", from: null, to: null, minSalary: null, maxSalary: null };

export function filterPostings(rows: Posting[], filters: Filters) {
  const categories = Object.entries(filters.categories)
    .filter(([, keys]) => keys.length)
    .map(([dimension, keys]) => [dimension as CategoryFilter, new Set(keys)] as const);
  const { from, to, minSalary, maxSalary } = filters;
  const title = filters.title.trim().normalize("NFKC").toLowerCase();
  if (!categories.length && !from && !to && minSalary === null && maxSalary === null && !title) return rows;
  return rows.filter((row) => {
    if (from && row.posted_month < from) return false;
    if (to && row.posted_month > to) return false;
    if ((minSalary !== null || maxSalary !== null) && row.salary_mid_inr === null) return false;
    if (minSalary !== null && row.salary_mid_inr! < minSalary) return false;
    if (maxSalary !== null && row.salary_mid_inr! > maxSalary) return false;
    if (title && !categoryKey(row.job_title).includes(title)) return false;
    return categories.every(([dimension, keys]) => keys.has(categoryKey(row[dimension])));
  });
}

import type { Posting } from "./source";

export const dimensions = {
  role_family: "Role family",
  job_title: "Job title",
  experience_band: "Experience range",
  seniority: "Seniority",
  city: "City",
  company: "Company",
  industry_category: "Industry",
  posted_month: "Posting month",
} as const;
export const dimensionKeys = Object.keys(dimensions) as Dimension[];
export type Dimension = keyof typeof dimensions;

export const categoricalFilters = ["role_family", "experience_band", "seniority", "city", "company", "industry_category", "job_title"] as const;
export type CategoryFilter = typeof categoricalFilters[number];
export const missingCategory = "~missing";
export const experienceOrder = ["0-1 yrs", "2-3 yrs", "4-6 yrs", "7-10 yrs", "11-15 yrs", "16+ yrs"];
const seniorityOrder = ["intern", "entry", "mid", "senior", "lead", "manager", "director", "executive"];
const roleLabels: Record<string, string> = {
  admin: "Administration",
  construction: "Construction & trades",
  "customer-service": "Customer service",
  data: "Data & analytics",
  design: "Design",
  "devops-cloud": "DevOps & cloud",
  education: "Education",
  finance: "Finance & accounting",
  healthcare: "Healthcare",
  hr: "Human resources",
  "it-support": "IT support",
  legal: "Legal",
  logistics: "Logistics & delivery",
  manufacturing: "Manufacturing & maintenance",
  marketing: "Marketing",
  operations: "Operations",
  other: "Other",
  product: "Product & project management",
  "retail-hospitality": "Retail & hospitality",
  sales: "Sales",
  "science-research": "Science & research",
  security: "Security",
  "software-eng": "Software engineering",
};

export const categoryKey = (value: string | null) => value?.normalize("NFKC").toLowerCase() ?? missingCategory;
export const orderedDimension = (dimension: Dimension) => dimension === "posted_month" || dimension === "experience_band";
export const categoryDimensions = ["role_family", "experience_band", "seniority", "city", "company", "industry_category"] as const;

const monthFormat = new Intl.DateTimeFormat("en-IN", { month: "short", year: "numeric", timeZone: "UTC" });
export function formatMonth(month: string) {
  return monthFormat.format(new Date(`${month}-01T00:00:00Z`));
}

export function dimensionLabel(dimension: Dimension, value: string | null): string {
  if (value === null) return "Not stated";
  if (dimension === "posted_month") return formatMonth(value);
  if (dimension === "role_family") return roleLabels[value] ?? value;
  if (dimension === "experience_band") return value.replace("-", "–");
  if (dimension === "seniority") return value.charAt(0).toUpperCase() + value.slice(1);
  return value;
}

export type Category = { key: string; label: string; count: number };
export type CategoryIndex = Record<Dimension, Map<string, Category>>;

export function buildCategories(rows: Posting[]): CategoryIndex {
  const index = Object.fromEntries(dimensionKeys.map((key) => [key, new Map<string, Category>()])) as CategoryIndex;
  for (const row of rows) {
    for (const dimension of dimensionKeys) {
      const key = categoryKey(row[dimension]);
      const entry = index[dimension].get(key);
      if (entry) entry.count++;
      else index[dimension].set(key, { key, label: dimensionLabel(dimension, row[dimension]), count: 1 });
    }
  }
  return index;
}

export function categoryOrder(dimension: Dimension, a: Category, b: Category) {
  if (a.key === missingCategory) return Number(b.key !== missingCategory);
  if (b.key === missingCategory) return -1;
  if (dimension === "posted_month") return a.key.localeCompare(b.key);
  const order = dimension === "experience_band" ? experienceOrder : dimension === "seniority" ? seniorityOrder : [];
  if (order.length) {
    const rank = (key: string) => order.includes(key) ? order.indexOf(key) : order.length;
    const difference = rank(a.key) - rank(b.key);
    if (difference) return difference;
  }
  return a.label.localeCompare(b.label, "en-IN", { numeric: true });
}

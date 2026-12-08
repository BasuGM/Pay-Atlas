import { defaultExplorer, type ExplorerConfig } from "./configuration";
import { emptyFilters } from "./filters";

type Preset = { id: string; label: string; question?: string; config: ExplorerConfig };
function preset(id: string, label: string, changes: Partial<ExplorerConfig>, question?: string): Preset {
  return { id, label, question, config: { ...defaultExplorer, ...changes } };
}

export const presets: Preset[] = [
  preset("experience", "Salary by experience", { dimension: "experience_band", chart: "line" },
    "How does compensation vary with experience?"),
  preset("highest-roles", "Highest-paying professions", {}, "Which professions have the highest advertised salaries?"),
  preset("cities", "Compensation across major cities", { dimension: "city", top: 10, minimum: 100 },
    "Which cities offer the highest compensation?"),
  preset("frequent-roles", "Most frequently advertised professions", { metric: "postings" },
    "Which professions appear most frequently in the sample?"),
  preset("industries", "Industry compensation comparison", { dimension: "industry_category" },
    "How do advertised salaries differ across industries?"),
  preset("volume", "Salary versus posting volume", { chart: "scatter", top: 20 },
    "Which roles combine high pay with substantial posting volumes?"),
  preset("monthly", "Monthly advertised salary trends", { dimension: "posted_month", chart: "line", minimum: 10 },
    "How have advertised salaries changed over time?"),
  preset("software", "Software engineering salary by experience", {
    dimension: "experience_band", chart: "line", filters: { ...emptyFilters, categories: { role_family: ["software-eng"] } },
  }),
  preset("data-engineering", "Data engineering salary by experience", {
    dimension: "experience_band", chart: "line", minimum: 5, filters: { ...emptyFilters, title: "data engineer" },
  }),
  preset("companies", "Highest-paying companies", { dimension: "company" }),
  preset("seniority", "Salary distribution by seniority", { dimension: "seniority", chart: "box" }),
  preset("widest", "Companies with the widest advertised salary ranges", { dimension: "company", metric: "rangeMedian" }),
  preset("experience-distribution", "Compensation distribution across experience levels", { dimension: "experience_band", chart: "box" }),
];

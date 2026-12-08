export const SOURCE_URL = "https://fliarbi.com/datasets/india-salary-benchmarks-2026/";
export const LICENCE_URL = "https://creativecommons.org/licenses/by-nc/4.0/";
export const CSV_FILE = "india_salary_benchmarks_2026.csv";
export const CSV_SHA256 = "e63de7a3036643a3e6ba1abf84f73d0ca1edcf9060f1a810ffc72982834b0a81";
export const EXPECTED_ROWS = 12958;

export const columns = [
  ["posting_id", "Posting ID", "Stable identifier supplied by Fliar."],
  ["posted_month", "Posting month", "Publication month, in YYYY-MM."],
  ["company", "Company", "Employer as advertised. Masked names count as unknown."],
  ["company_domain", "Company domain", "Website domain where Fliar found a unique company match."],
  ["job_title", "Job title", "Title as advertised."],
  ["role_family", "Role family", "Fliar’s role classification, supplied or inferred from the source posting."],
  ["seniority", "Seniority", "Level derived by Fliar from titles or experience requirements."],
  ["experience_band", "Experience range", "Band for the minimum experience requested."],
  ["city", "City", "Location supplied by Fliar. Some records have no city."],
  ["industry_category", "Industry", "Fliar’s industry or functional category."],
  ["salary_min_inr", "Salary minimum", "Lower advertised bound in annual INR. It can be absent for a single posted figure."],
  ["salary_max_inr", "Salary maximum", "Upper bound or single posted figure in annual INR."],
  ["salary_mid_inr", "Salary midpoint", "Fliar’s midpoint or single posted figure in annual INR."],
  ["fliar_profile_url", "Fliar company profile", "Company profile URL supplied by Fliar when available."],
] as const;

export type SourceColumn = typeof columns[number][0];
export const columnNames = columns.map(([name]) => name);
export type Posting = Record<SourceColumn, string | number | null> & {
  posting_id: string;
  posted_month: string;
  company: string | null;
  job_title: string | null;
  role_family: string | null;
  seniority: string | null;
  experience_band: string | null;
  city: string | null;
  industry_category: string | null;
  salary_min_inr: number | null;
  salary_max_inr: number | null;
  salary_mid_inr: number | null;
};
export type DataQuality = {
  missing: Record<SourceColumn, number>;
  invalid: Record<SourceColumn, number>;
  invalidRanges: number;
  maskedCompanies: number;
};
export type PreparedDataset = {
  rows: Posting[];
  quality: DataQuality;
  firstMonth: string;
  lastMonth: string;
};

export type DatasetFile = Omit<PreparedDataset, "rows"> & {
  rows: (string | number | null)[][];
};

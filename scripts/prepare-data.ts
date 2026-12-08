import { createHash } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";
import { prepareDataset } from "../lib/prepare";
import { columnNames, CSV_FILE, CSV_SHA256, EXPECTED_ROWS, type DatasetFile } from "../lib/source";

const bytes = readFileSync(new URL(`../public/data/${CSV_FILE}`, import.meta.url));
if (createHash("sha256").update(bytes).digest("hex") !== CSV_SHA256) {
  throw new Error("The CSV does not match the pinned Fliar release.");
}
const data = prepareDataset(bytes.toString("utf-8"));
if (data.rows.length !== EXPECTED_ROWS || data.firstMonth !== "2024-01" || data.lastMonth !== "2026-06") {
  throw new Error("The Fliar release has unexpected coverage or posting count.");
}
const datasetFile: DatasetFile = { ...data, rows: data.rows.map((row) => columnNames.map((column) => row[column])) };
writeFileSync(new URL("../public/data/postings.json", import.meta.url), JSON.stringify(datasetFile));
console.log(`Validated ${data.rows.length.toLocaleString("en-IN")} postings (${data.firstMonth} to ${data.lastMonth}).`);

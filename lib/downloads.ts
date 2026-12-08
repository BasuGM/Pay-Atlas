import Papa from "papaparse";

export function saveBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  saveUrl(url, filename);
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function saveUrl(url: string, filename: string) {
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.append(link);
  link.click();
  link.remove();
}

export function saveCsv(filename: string, headers: string[], rows: (string | number | null)[][]) {
  const csv = Papa.unparse({ fields: headers, data: rows }, { escapeFormulae: true });
  saveBlob(new Blob(["\uFEFF", csv], { type: "text/csv;charset=utf-8" }), filename);
}

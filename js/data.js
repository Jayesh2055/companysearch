import { prepareCompanies } from "./search.js";

const fields = ["company_number", "name", "old_name", "state", "incorporated", "status", "paid_up_capital_inr"];

// Treat a missing or malformed directory differently from a search with no hits.
export function readDirectory(text) {
  const { data, errors, meta } = window.Papa.parse(text, {
    header: true, skipEmptyLines: "greedy", transform: value => value.trim()
  });
  if (errors.length || !data.length || fields.some(key => !meta.fields.includes(key))) {
    throw new Error("Invalid directory format");
  }

  const seen = new Set();
  for (const row of data) {
    const date = new Date(row.incorporated);
    if (seen.has(row.company_number) || fields.some(key => key !== "old_name" && !row[key])
        || !/^\d+$/.test(row.paid_up_capital_inr)
        || isNaN(date.valueOf()) || date.toISOString().slice(0, 10) !== row.incorporated) {
      throw new Error("Invalid company record");
    }
    seen.add(row.company_number);
  }
  const options = key => [...new Set(data.map(row => row[key]))].sort();
  return {
    prepared: prepareCompanies(data),
    states: options("state"),
    statuses: options("status")
  };
}

export async function loadDirectory(signal) {
  const response = await fetch(new URL("../data/companies.csv", import.meta.url), { signal });
  if (!response.ok) throw new Error("Directory request failed");
  return readDirectory(await response.text());
}

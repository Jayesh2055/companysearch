import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

// This specific fixture has no quoted fields. Fail loudly if that changes.
const csv = readFileSync(new URL("../data/companies.csv", import.meta.url), "utf8");
assert.doesNotMatch(csv, /"/, "Use a CSV parser for a fixture with quoted fields");
const [header, ...lines] = csv.trimEnd().split(/\r?\n/);
const columns = header.split(",");
export const rows = lines.map(line => {
  const cells = line.split(",");
  assert.equal(cells.length, columns.length);
  return Object.fromEntries(columns.map((column, i) => [column, cells[i]]));
});
assert.equal(rows.length, 600);

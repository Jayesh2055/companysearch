// Optional slower integration check. Search all 600 rows for every omission.
// Reuse the rankings for identical queries, including those from near-twins.
import assert from "node:assert/strict";
import { rows } from "./fixture.mjs";
import { prepareCompanies, searchCompanies } from "../js/search.js";

const directory = prepareCompanies(rows);
for (const field of ["name", "old_name"]) {
  const queries = new Map();
  let cases = 0, worstRank = 0;
  for (const row of rows) {
    const value = row[field];
    if (!value) continue;
    for (let i = 0; i < value.length; i++) {
      if (!/[a-z]/i.test(value[i])) continue;
      const query = value.slice(0, i) + value.slice(i + 1);
      if (!queries.has(query)) queries.set(query, []);
      queries.get(query).push(row);
    }
  }
  for (const [query, expected] of queries) {
    const hits = searchCompanies(directory, query);
    for (const row of expected) {
      const rank = hits.findIndex(hit => hit.company === row) + 1;
      assert.ok(rank > 0 && rank <= 20, query + " missed " + row.company_number + " on page one");
      worstRank = Math.max(worstRank, rank);
      cases++;
    }
  }
  console.log({ field, uniqueQueries: queries.size, omissionsChecked: cases, worstRank });
}

const formerNames = new Set(rows.map(row => row.old_name).filter(Boolean));
for (const name of formerNames) {
  const rank = q => searchCompanies(directory, q).findIndex(hit => hit.company.old_name === name);
  const typo = name.slice(0, 3) + name.slice(4);
  const position = rank(typo);
  assert.ok(position >= 0 && position <= rank(name), "Former name lost rank for " + typo);
}
console.log("PASS", formerNames.size, "distinct former names held their rank with the fourth letter removed.");

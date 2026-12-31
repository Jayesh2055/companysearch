import test from "node:test";
import assert from "node:assert/strict";
import { prepareCompanies, searchCompanies } from "../js/search.js";
import { explain } from "../js/directory.js";
import { rows } from "./fixture.mjs";

const directory = prepareCompanies(rows);
const search = q => searchCompanies(directory, q);
const ids = q => search(q).map(hit => hit.company.company_number).sort();

test("A corrected full former name outranks five companies with an extra legal term", () => {
  const results = search("Devgri Chemicals Limited");
  assert.equal(results.length, 6);
  assert.equal(results[0].company.company_number, "U79601GJ1996PLC163431");
  assert.equal(results[0].match.field, "old_name");
  assert.equal(results[0].match.kind, "fuzzy");
  assert.equal(results[0].match.value, "Devgiri Chemicals Limited");
  assert.equal(results[0].company.name, "Lotusfield Chemicals (India) Limited");
  // A missing initial is also a literal fragment of the word.
  assert.equal(search("Devgiri Chemicals imited")[0].company, results[0].company);
});

test("Incomplete misspellings stay searchable as the user types", () => {
  const expected = ids("Manthan Logistics");
  assert.equal(expected.length, 7);
  for (const part of ["log", "logs", "logst", "logsti", "logstic", "logstics"]) {
    assert.deepEqual(ids("Manthan " + part), expected, part);
    assert.deepEqual(ids("Manthn " + part), expected, part);
  }
});

test("Short words can be corrected in context without suggesting unrelated companies", () => {
  assert.deepEqual(ids("Aarohan Ago"), ids("Aarohan Agro"));
  assert.deepEqual(ids("Yashodeep Aro"), ids("Yashodeep Agro"));
  assert.deepEqual(ids("Everline Fod"), ["U91543WB1991PTC100411"]);
  for (const q of ["Age", "Agra", "India", "Ptv Ltd", "Manthan xx", "Manthan yyy", "zzzzzz"]) {
    assert.deepEqual(ids(q), [], q);
  }
});

test("Two edits can correct a distinctive word or a shorter word in context", () => {
  assert.deepEqual(ids("Yashdep"), ids("Yashodeep"));
  assert.deepEqual(ids("Everline Fodss"), ["U91543WB1991PTC100411"]);
  assert.deepEqual(ids("Manthan Logstics Privt Ltd"), ids("Manthan Logistics Private Limited"));
});

test("Each of the 25 first words works alone with any single letter omitted", () => {
  const words = new Set(directory.flatMap(entry => entry.names.map(name => name.words[0])));
  assert.equal(words.size, 25);
  for (const word of words) {
    const expected = ids(word);
    for (let i = 0; i < word.length; i++) {
      const q = word.slice(0, i) + word.slice(i + 1);
      assert.deepEqual(ids(q), expected, q);
    }
  }
});

test("Typing and transposing legal suffixes preserves former names and match reasons", () => {
  for (const suffix of ["P", "Pv", "Pvt", "Pvt L", "Pvt Lt", "Pvt Ltd", "Ptv Ltd", "Pvt Ldt", "Pvy Ltd"]) {
    assert.deepEqual(ids("Everline Foods " + suffix), ["U91543WB1991PTC100411"], suffix);
  }
  assert.match(explain(search("Everline Foods Ptv Ltd")[0].match), /former name.*ptv → pvt/);
  assert.deepEqual(ids("Manthan Logistics Pvy Ltd"), ids("Manthan Logistics Pvt Ltd"));
});

test("Missing or extra spaces can coincide with spelling mistakes", () => {
  for (const [input, corrected] of [
    ["ManthnLogistics", "Manthan Logistics"],
    ["ManthanLogstics", "Manthan Logistics"],
    ["Blue Paek Infra", "Bluepeak Infra"],
    ["EverlneFoods", "Everline Foods"]
  ]) {
    const hits = search(input);
    assert.ok(hits.length > 0);
    assert.deepEqual(ids(input), ids(corrected));
    assert.ok(hits.every(hit => hit.match.kind === "fuzzy" && hit.match.ignoredSpaces));
  }
});

test("All 690 names retrieve their record among 600 companies with the fourth letter removed", () => {
  for (const row of rows) {
    for (const name of [row.name, row.old_name].filter(Boolean)) {
      const typo = name.slice(0, 3) + name.slice(4);
      const found = search(typo).findIndex(hit => hit.company === row);
      assert.ok(found >= 0 && found < 20, typo);
    }
  }
});

test("Every single-letter deletion, sample insertion, replacement and adjacent swap can retrieve the source", () => {
  // Isolate each record for the position sweep. The tests above check ranking
  // and unwanted matches against the entire directory.
  for (const entry of directory) {
    for (const { value } of entry.names) {
      const check = q => assert.equal(searchCompanies([entry], q).length, 1, q);
      for (let i = 0; i < value.length; i++) {
        if (!/[a-z]/i.test(value[i])) continue;
        const left = value.slice(0, i), right = value.slice(i + 1);
        check(left + right);
        check(left + "x" + value[i] + right);
        check(left + (value[i].toLowerCase() === "x" ? "z" : "x") + right);
        if (/^[a-z]/i.test(right) && value[i].toLowerCase() !== right[0].toLowerCase()) {
          check(left + right[0] + value[i] + right.slice(1));
        }
      }
    }
  }
});

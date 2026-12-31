import test from "node:test";
import assert from "node:assert/strict";
import { rows } from "./fixture.mjs";
import { prepareCompanies, searchCompanies } from "../js/search.js";

const index = prepareCompanies(rows);
const search = (query, filters) => searchCompanies(index, query, filters);
const ids = results => results.map(result => result.company.company_number).sort();
const cin = "U16488TG1997PTC100685";
const twin = "U98736TG2000PTC157129";
const privateTwins = [
  cin, twin, "U41667KA1994PTC104110", "U36240MH2012PTC125756",
  "U10578RJ2006PTC147813"
].sort();
const manthan = [
  ...privateTwins, "U10105KL2018PLC137675", "U42931RJ2008PTC175761"
].sort();

test("All 600 current names and 90 former names retrieve their source rows exactly", () => {
  let count = 0;
  for (const row of rows) {
    for (const field of ["name", "old_name"]) {
      if (!row[field]) continue;
      const hit = search(row[field]).find(result => result.company === row);
      assert.equal(hit?.match.kind, "exact", row[field]);
      assert.equal(hit.match.field, field);
      count++;
    }
  }
  assert.equal(count, 690);
});

test("Five identical registered names stay separate and outrank the India variant", () => {
  const hits = search("Manthan Logistics Private Limited");
  assert.equal(hits.length, 6);
  assert.deepEqual(ids(hits.slice(0, 5)), privateTwins);
  assert.ok(hits.slice(0, 5).every(hit => hit.match.kind === "exact"));
  assert.equal(hits[5].company.name, "Manthan Logistics India Private Limited");
  assert.equal(hits[5].match.kind, "words");
});

test("Case, whitespace and Pvt. Ltd. normalize without changing displayed names", () => {
  const hits = search("  mANThan    LOGISTICS  pvt.ltd.  ");
  assert.deepEqual(hits, search("Manthan Logistics Private Limited"));
  assert.deepEqual(hits, search("Manthan Logistics PvtLtd"));
  assert.equal(hits[0].match.value, "Manthan Logistics Private Limited");
});

test("Parenthesized and plain India both match the full registered name", () => {
  const hits = search("Indrayani Packaging India Pvt Ltd");
  assert.deepEqual(ids(hits), ["U80723TN2002PTC165623", "U89691DL2001PTC106302"]);
  assert.ok(hits.every(hit => hit.match.kind === "exact"));
  assert.ok(hits.some(hit => hit.match.value.includes("(India)")));
});

test("Word prefixes, reordered words and internal fragments find all seven near-twins", () => {
  for (const [query, kind] of [
    ["manthan logistics", "prefix"], ["mant logi", "prefix"],
    ["logistics manthan", "words"], ["antha gisti", "contains"]
  ]) {
    const hits = search(query);
    assert.deepEqual(ids(hits), manthan, query);
    assert.ok(hits.every(hit => hit.match.kind === kind), query);
  }
});

test("A short prefix cannot steal a word needed by a longer term", () => {
  const hits = search("ind indrayani packaging");
  assert.equal(hits.length, 2);
  assert.deepEqual(hits[0].match.matched.map(m => m.word), ["india", "indrayani", "packaging"]);
});

test("Missing and extra spaces work for full names and prefixes", () => {
  const hits = search("ManthanLogisticsPrivateLimited");
  assert.deepEqual(ids(hits), privateTwins);
  assert.ok(hits.every(hit => hit.match.ignoredSpaces && hit.match.kind === "exact"));
  assert.deepEqual(ids(search("ManthanLogistics")), manthan);
  assert.deepEqual(ids(search("Blue Peak Infra")), [
    "U20298TN2003PTC150690", "U26441RJ1988PLC100137", "U86225WB2009PTC173706"
  ]);
});

test("A former name explains why Quillon Agro appears for Everline Foods", () => {
  const hits = search("Everline Foods Private Limited");
  assert.deepEqual(ids(hits), ["U91543WB1991PTC100411"]);
  const { company, match } = hits[0];
  assert.equal(company.name, "Quillon Agro India Private Limited");
  assert.equal(match.field, "old_name");
  assert.equal(match.value, "Everline Foods Pvt Ltd");
  assert.equal(match.kind, "exact");
  assert.equal(search("Everl Foo")[0].match.kind, "prefix");
  assert.equal(search("Everlne foods")[0].match.matched[0].word, "everline");
});

test("Harbourly ranks the current exact name, then two exact aliases, then a looser match", () => {
  const hits = search("Harbourly Electricals Pvt Ltd");
  assert.equal(hits[0].company.company_number, "U78609RJ2019PTC145210");
  assert.deepEqual(ids(hits.slice(1, 3)), [cin, "U80635KL2019PTC169733"]);
  assert.deepEqual(hits.map(h => [h.match.field, h.match.kind]), [
    ["name", "exact"], ["old_name", "exact"], ["old_name", "exact"], ["name", "words"]
  ]);
});

test("One row matching both names appears once with its strongest reason", () => {
  const both = search("Nilgirica").filter(hit => hit.company.company_number === "U89543RJ2020PTC122468");
  assert.equal(both.length, 1);
  assert.equal(both[0].match.field, "name");
  assert.equal(search("Nilgirica Foods Pvt Ltd").find(hit =>
    hit.company.company_number === "U89543RJ2020PTC122468").match.field, "old_name");
});

test("Adjacent swap, missing, extra and substituted letters each cost one edit", () => {
  for (const typo of ["Manhtan", "Manthn", "Manthaan", "Manthon", "Manth4n"]) {
    const hits = search(typo + " logistics");
    assert.deepEqual(ids(hits), manthan, typo);
    assert.ok(hits.every(h => h.match.kind === "fuzzy" && h.match.edits === 1));
    assert.deepEqual(hits[0].match.matched[0], {
      term: typo.toLowerCase(), word: "manthan", edits: 1, kind: "fuzzy"
    });
  }
});

test("Spelling corrections have a two-edit budget across the whole name", () => {
  const hits = search("manthn logstics");
  assert.deepEqual(ids(hits), manthan);
  assert.equal(hits[0].match.edits, 2);
  assert.deepEqual(ids(search("manthan logstcis")), manthan);
  assert.deepEqual(search("manthn logstcis"), []);
});

test("Agra alone does not suggest Agro companies, but Yashodeep Agor has context", () => {
  assert.deepEqual(search("Agra"), []);
  const hits = search("Yashodeep Agor");
  assert.equal(hits.length, 7);
  assert.ok(hits.every(hit => hit.match.value.startsWith("Yashodeep Agro")));
});

test("All 600 complete company numbers find their own row first", () => {
  for (const row of rows) {
    const [first] = search(row.company_number);
    assert.equal(first.company, row);
    assert.deepEqual(first.match, {
      field: "company_number", value: row.company_number, kind: "exact", edits: 0
    });
  }
});

test("A company number accepts case, spacing and hyphens", () => {
  const hits = search(" u16488 tg 1997-ptc-100685 ");
  assert.deepEqual(ids(hits), [cin]);
  assert.equal(hits[0].match.kind, "exact");
});

test("Number prefixes, internal fragments and suffixes match literally", () => {
  for (const [query, kind] of [
    ["u16488", "prefix"], ["TG1997PTC1006", "contains"], ["100685", "contains"]
  ]) {
    const hits = search(query);
    assert.deepEqual(ids(hits), [cin]);
    assert.equal(hits[0].match.kind, kind);
    assert.equal(hits[0].match.field, "company_number");
  }
  assert.deepEqual(search("100684"), []);
});

test("A common CIN type plus one digit is too broad, but a specific fragment works", () => {
  assert.deepEqual(search("PTC1"), []);
  assert.deepEqual(search("PLC1"), []);
  assert.deepEqual(ids(search("PTC100685")), [cin]);
});

test("One wrong CIN character is a possible match, never exact", () => {
  for (const query of [
    "U16488TG1997PTC100684", "U16488TX1997PTC100685", "U16488TG1997PC100685",
    "U16488TG1997PTCC100685", "U16488GT1997PTC100685", "U16488TG1997PTC10068?"
  ]) {
    const hits = search(query);
    assert.deepEqual(ids(hits), [cin], query);
    assert.deepEqual(hits[0].match, { field: "company_number", value: cin, kind: "fuzzy", edits: 1 });
  }
  assert.deepEqual(search("U16488TX1997PTC100684"), []);
});

test("State and status together retain both active Telangana twins", () => {
  const hits = search("Manthan Logistics", { state: "Telangana", status: "Active" });
  assert.deepEqual(ids(hits), [cin, twin]);
  assert.deepEqual(hits.map(h => h.company.incorporated).sort(), ["1997-10-23", "2000-12-05"]);
  assert.deepEqual(search("Manthan Logistics", { state: "Telangana", status: "Amalgamated" }), []);
  assert.deepEqual(search(cin, { state: "Kerala" }), []);
  assert.deepEqual(search("Everline Foods", { status: "Strike Off" }), []);
});

test("Invalid, short, generic, nonsense and oversized queries return no hits", () => {
  for (const query of [
    undefined, null, {}, 123, [], "", "    ", "?", "%.*(", "🐘", "a", "ma", "u1", "123",
    "pvt ltd", "private", "limited", "india", "and", "priv", "zzzzqqq", "xyz", "qwerty",
    "manthan zzzzz", "logistics logistics", "Manthan Harbourly", "Manthan" + " ".repeat(10000)
  ]) assert.deepEqual(search(query), [], String(query).slice(0, 30));
});

test("Ties are deterministic when the CSV order changes", () => {
  const reverse = prepareCompanies([...rows].reverse());
  assert.deepEqual(searchCompanies(reverse, "manthan logistics"), search("manthan logistics"));
});

// No real name contains a standalone "and" or "&". These test-only names
// also put three different match strengths in competition for a single query.
test("Synthetic names only: & equals and, and exact outranks prefix then fuzzy", () => {
  const examples = prepareCompanies([
    { company_number: "TEST1", name: "Asha & Sona" },
    { company_number: "TEST2", name: "Asha and Sons Trading" },
    { company_number: "TEST3", name: "Asha & Sons" }
  ]);
  const hits = searchCompanies(examples, "Asha and Sons");
  assert.deepEqual(hits, searchCompanies(examples, "Asha&Sons"));
  assert.deepEqual(hits.map(h => h.match.kind), ["exact", "prefix", "fuzzy"]);
  assert.deepEqual(hits.map(h => h.company.company_number), ["TEST3", "TEST2", "TEST1"]);
});

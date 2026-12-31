import test from "node:test";
import assert from "node:assert/strict";
import { rows } from "./fixture.mjs";
import { prepareCompanies } from "../js/search.js";
import { readView, viewURL, getResults, explain, queryIssue } from "../js/directory.js";

const directory = {
  prepared: prepareCompanies(rows),
  states: [...new Set(rows.map(row => row.state))],
  statuses: [...new Set(rows.map(row => row.status))]
};
const start = new URL("https://example.org/projects/filesure/?lang=en");
const show = options => getResults(directory, { ...readView(start), ...options });

test("The blank directory is alphabetical, paginated and filterable", () => {
  const browse = show({});
  assert.equal(browse.count, 600);
  assert.equal(browse.pages, 30);
  assert.equal(browse.hits.length, 20);
  assert.equal(browse.hits[0].company.name, "Aarohan Agro Limited");
  assert.equal(show({ status: "Active" }).count, 339);
});

test("Links preserve subfolders, unrelated parameters and special characters", () => {
  const view = { q: "A & B + C", state: "West Bengal", status: "Strike Off", sort: "newest", page: 2 };
  const url = viewURL(start, view);
  assert.equal(url.pathname, start.pathname);
  assert.equal(url.searchParams.get("lang"), "en");
  assert.deepEqual(readView(url), view);
  assert.equal(viewURL(url, readView(start)).href, start.href);
});

test("An unknown filter or invalid page in a link cannot hide valid results", () => {
  const view = readView(new URL("?q=Manthan+Logistics&state=Atlantis&status=missing&page=999&sort=bad", start));
  const results = show(view);
  assert.equal(results.count, 7);
  assert.equal(results.view.page, 1);
  assert.equal(results.filtered, false);
  assert.equal(results.view.sort, "");
});

test("Hidden matches retain the total, while a true miss has no matches anywhere", () => {
  const filters = { state: "Telangana", status: "Amalgamated" };
  const hidden = show({ q: "Manthan Logistics", ...filters });
  assert.equal(hidden.count, 0);
  assert.equal(hidden.unfiltered, 7);
  assert.equal(show({ q: "zzzzzq", ...filters }).unfiltered, 0);
  assert.equal(show({ q: "Everline Foods", ...filters }).unfiltered, 1);
});

test("The page describes rejected queries and keeps oversized pastes out of links", () => {
  assert.equal(queryIssue("!@#"), "invalid");
  assert.equal(queryIssue("a"), "shortName");
  assert.equal(queryIssue("12"), "shortNumber");
  assert.equal(queryIssue("a".repeat(200)), "");
  const result = show({ q: "X".repeat(10000), state: "Kerala" });
  assert.equal(result.issue, "long");
  assert.equal(result.count, 0);
  const link = viewURL(start, result.view);
  assert.equal(link.searchParams.get("state"), "Kerala");
  assert.equal(link.searchParams.has("q"), false);
});

test("Match reasons distinguish a former name, spelling correction and uncertain CIN", () => {
  const why = q => explain(show({ q }).hits[0].match);
  assert.match(why("Everline Foods Pvt Ltd"), /former name/);
  assert.match(why("Everlne foods"), /everlne → everline/);
  assert.match(why("U16488TG1997PTC100684"), /Possible CIN/);
  assert.equal(why("U16488TG1997PTC100685"), "Exact CIN");
});

test("Date and numeric capital sorts run before pagination", () => {
  assert.equal(show({ sort: "newest" }).hits[0].company.incorporated, "2024-12-17");
  assert.equal(show({ sort: "oldest" }).hits[0].company.incorporated, "1985-01-05");
  assert.equal(show({ sort: "capital" }).hits[0].company.paid_up_capital_inr, "49900000");
  const last = show({ status: "Active", page: 999 });
  assert.equal(last.view.page, 17);
  assert.equal(last.hits.length, 19);
});

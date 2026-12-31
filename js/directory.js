import {
  searchCompanies, matchesFilters, MIN_NAME, MIN_FRAGMENT, MAX_QUERY, compactNumber, isNumberQuery
} from "./search.js";

export const PAGE_SIZE = 20;
export const sorts = {
  name: "Name (A–Z)", newest: "Newest first", oldest: "Oldest first", capital: "Highest capital"
};

export function readView(url) {
  const params = url.searchParams;
  const page = Number(params.get("page"));
  const sort = params.get("sort");
  return {
    q: params.get("q") || "",
    state: params.get("state") || "",
    status: params.get("status") || "",
    sort: Object.hasOwn(sorts, sort) ? sort : "",
    page: Number.isSafeInteger(page) && page > 0 ? page : 1
  };
}

export function viewURL(url, view) {
  const next = new URL(url);
  // Preserve the hosting path and any parameters that don't belong to this page.
  for (const key of ["q", "state", "status", "sort", "page"]) {
    const value = view[key];
    if (!value || (key === "page" && value === 1) || (key === "q" && value.length > MAX_QUERY)) {
      next.searchParams.delete(key);
    } else {
      next.searchParams.set(key, value);
    }
  }
  return next;
}

export function queryIssue(q) {
  if (q.length > MAX_QUERY) return "long";
  const text = q.trim();
  if (!text) return "";
  if (!/[\p{L}\p{N}]/u.test(text)) return "invalid";
  if (isNumberQuery(text)) return compactNumber(text).length < MIN_FRAGMENT ? "shortNumber" : "";
  return text.length < MIN_NAME ? "shortName" : "";
}

function order(sort) {
  return (a, b) => {
    const left = a.company, right = b.company;
    if (sort === "capital") return right.paid_up_capital_inr - left.paid_up_capital_inr;
    if (sort === "newest") return right.incorporated.localeCompare(left.incorporated);
    if (sort === "oldest") return left.incorporated.localeCompare(right.incorporated);
    return left.name.localeCompare(right.name) || left.company_number.localeCompare(right.company_number);
  };
}

export function getResults(directory, view) {
  const { prepared, states, statuses } = directory;
  const q = view.q.trim();
  const issue = queryIssue(view.q);
  const state = states.includes(view.state) ? view.state : "";
  const status = statuses.includes(view.status) ? view.status : "";
  const filters = { state, status };

  // Search once before filtering so the empty state knows how many matches are hidden.
  let all = [];
  if (!issue) {
    all = q ? searchCompanies(prepared, q) : prepared.map(({ company }) => ({ company }));
  }
  const hits = all.filter(hit => matchesFilters(hit.company, filters));
  // Keep the engine's relevance order unless the user explicitly sorts.
  if (view.sort || !q) hits.sort(order(view.sort));
  const pages = Math.max(1, Math.ceil(hits.length / PAGE_SIZE));
  const page = Math.min(view.page, pages);
  const start = (page - 1) * PAGE_SIZE;
  return {
    view: { ...view, ...filters, page },
    hits: hits.slice(start, start + PAGE_SIZE),
    count: hits.length, unfiltered: all.length, pages, issue,
    filtered: Boolean(state || status), searching: Boolean(q)
  };
}

export function explain(match) {
  if (!match) return "";
  const { field, kind, matched } = match;
  if (field === "company_number") {
    return { exact: "Exact CIN", prefix: "CIN starts with your search", contains: "Partial CIN",
      fuzzy: "Possible CIN match — one edit away" }[kind];
  }
  const name = field === "old_name" ? "former name" : "name";
  if (kind === "fuzzy") {
    const changes = matched.filter(m => m.edits).map(m => m.term + " → " + (m.correction || m.word));
    return "Similar " + name + " · " + changes.join(", ");
  }
  const reason = { exact: "Exact " + name, prefix: "Matched " + name + " prefix",
    words: "Matched words in " + name, contains: "Partial " + name }[kind];
  return match.ignoredSpaces ? reason + " · spacing ignored" : reason;
}

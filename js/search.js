// Search rules live here so they can be tuned without changing the UI.
export const MIN_NAME = 3;
export const MIN_FRAGMENT = 4;
const MIN_SOLO_TYPO = 5;
export const MAX_QUERY = 200;
const MAX_NAME_EDITS = 2;
const COMMON_WORDS = new Set(["and", "india", "private", "limited", "llp"]);
const SHORT_FORM = new Map([["private", "pvt"], ["limited", "ltd"]]);
const RANK = { exact: 0, prefix: 1, words: 2, contains: 3, fuzzy: 4 };

function nameWords(text) {
  return text.normalize("NFKC").toLowerCase()
    .replaceAll("&", " and ")
    .replace(/[^\p{L}\p{M}\p{N}]+/gu, " ")
    .replace(/\bpvtltd\b/g, "pvt ltd")
    .trim()
    .split(/ +/)
    .filter(Boolean)
    .map(word => word === "pvt" ? "private" : word === "ltd" ? "limited" : word);
}

export function compactNumber(text) {
  return text.toUpperCase().replace(/[\s-]/g, "");
}

// "PTC1" alone occurs in 506 identifiers. Require two digits for a
// number lookup. A single digit may be a typo in a name like "Manth4n".
export function isNumberQuery(text) {
  return /\d\D*\d/.test(text);
}

export function matchesFilters(company, { state, status }) {
  return (!state || state === company.state) && (!status || status === company.status);
}

/** Prepare once after parsing the CSV. Preserve the source rows for display. */
export function prepareCompanies(rows) {
  return rows.map(company => ({
    company,
    number: compactNumber(company.company_number),
    names: ["name", "old_name"]
      .filter(field => company[field]?.trim())
      .map(field => ({ field, value: company[field], words: nameWords(company[field]) }))
  }));
}

// Optimal string alignment distance. Each cell compares two prefixes.
// Insertion, deletion, replacement and an adjacent swap each cost one edit.
function distance(a, b, limit, allowPrefix = false) {
  // For an unfinished word, compare only as far as the user could have typed.
  if (allowPrefix) b = b.slice(0, a.length + limit);
  if (Math.abs(a.length - b.length) > limit) return Infinity;
  const table = [Array.from({ length: b.length + 1 }, (_, j) => j)];
  for (let i = 1; i <= a.length; i++) {
    table[i] = [i];
    let smallest = i;
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      table[i][j] = Math.min(
        table[i - 1][j] + 1,
        table[i][j - 1] + 1,
        table[i - 1][j - 1] + cost
      );
      if (i >= 2 && j >= 2 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) {
        table[i][j] = Math.min(table[i][j], table[i - 2][j - 2] + 1);
      }
      smallest = Math.min(smallest, table[i][j]);
    }
    // Stop as soon as every possible prefix costs more than the budget.
    if (smallest > limit) return Infinity;
  }
  return allowPrefix ? Math.min(...table[a.length].slice(MIN_NAME)) : table[a.length][b.length];
}

function matchNumber(query, number, original) {
  const match = { field: "company_number", value: original, edits: 0 };
  if (number === query) return { ...match, kind: "exact" };
  if (number.startsWith(query)) return { ...match, kind: "prefix" };
  if (number.includes(query)) return { ...match, kind: "contains" };

  // Only correct a near-full identifier. A short fragment must match literally.
  if (distance(query, number, 1) === 1) {
    return { ...match, kind: "fuzzy", edits: 1 };
  }
  return null;
}

function compareWord(term, word, hasContext) {
  if (term === word) return { kind: "exact", edits: 0 };
  if (word.startsWith(term)) return { kind: "prefix", edits: 0 };
  if (term.length >= MIN_FRAGMENT && word.includes(term)) {
    return { kind: "contains", edits: 0 };
  }

  // The stored words are expanded. Keep their short forms searchable while
  // someone types "Pv", "Ptv" or "Lt" after a distinctive name.
  const short = SHORT_FORM.get(word);
  if (short && term.length >= 2 && term.length <= 4) {
    if (short.startsWith(term)) return { kind: "prefix", edits: 0 };
    if (distance(term, short, 1) === 1) return { kind: "fuzzy", edits: 1, correction: short };
  }

  // "Ago" can mean Agro next to "Yashodeep". Alone it's too ambiguous.
  if (term.length < (hasContext ? MIN_NAME : MIN_SOLO_TYPO)) return null;
  // Do not turn "Infra" into the very common "India" on unrelated records.
  const minForTwo = hasContext && !COMMON_WORDS.has(word) && !COMMON_WORDS.has(term) ? 5 : 7;
  const allowTwo = Math.min(term.length, word.length) >= minForTwo;
  const limit = allowTwo ? MAX_NAME_EDITS : 1;
  const edits = distance(term, word, limit);

  // "logst" is one missing letter from the prefix "logist" of "logistics".
  if (edits > 1 && term.length < word.length && !COMMON_WORDS.has(term)
      && distance(term, word, 1, true) === 1) {
    return { kind: "fuzzy", edits: 1, partial: true };
  }
  return edits <= limit ? { kind: "fuzzy", edits } : null;
}

function byQuality(a, b) {
  return RANK[a.kind] - RANK[b.kind] || a.edits - b.edits;
}

function matchName(terms, name, compare) {
  const { field, value, words } = name;
  if (terms.length > words.length) return null;

  // The whole query must match one name. Never borrow words from an alias
  // or let two query terms claim the same word.
  const remaining = [...words];
  const matched = [];
  for (const { term, position } of terms) {
    let best = null;
    for (const word of remaining) {
      const candidate = compare(term, word);
      if (candidate && (!best || byQuality(candidate, best) < 0)) {
        best = { ...candidate, term, word };
      }
    }
    if (!best) return null;
    matched[position] = best;
    remaining.splice(remaining.indexOf(best.word), 1);
  }

  // A legal ending, a connector or "India" alone tells us too little.
  if (!matched.some(m => m.term.length >= MIN_NAME && !COMMON_WORDS.has(m.word))) return null;
  const edits = matched.reduce((sum, m) => sum + m.edits, 0);
  if (edits > MAX_NAME_EDITS) return null;

  let kind = "words";
  if (edits) kind = "fuzzy";
  else if (matched.some(m => m.kind === "contains")) kind = "contains";
  else if (matched.length === words.length && matched.every((m, i) => m.term === words[i])) kind = "exact";
  else if (matched.every((m, i) => words[i].startsWith(m.term))) kind = "prefix";

  return { field, value, kind, edits, matched, extraWords: remaining.length };
}

// Only combine spacing and spelling correction across a changed word
// boundary. Compare complete words so an unrelated tail cannot be discarded.
function matchJoined(name, words, compact) {
  const joined = name.words.join("");
  const { field, value } = name;
  if (joined.startsWith(compact)) {
    const kind = joined === compact ? "exact" : "prefix";
    return { field, value, kind, edits: 0, ignoredSpaces: true };
  }
  if (words.some(word => word.length === 1)) return null;
  const limit = compact.length >= 10 ? MAX_NAME_EDITS : 1;
  let length = 0;
  for (let i = 0; i < name.words.length; i++) {
    length += name.words[i].length;
    if (length > compact.length + limit) break;
    if (i + 1 === words.length || length < compact.length - limit) continue;
    // "Manthan xx" must not match by deleting the complete second word.
    if (i + 1 < words.length && words.slice(0, i + 1).join("") === joined.slice(0, length)) continue;
    const edits = distance(compact, joined.slice(0, length), limit);
    if (edits <= limit) {
      const word = name.words.slice(0, i + 1).join(" ");
      const matched = [{ term: words.join(" "), word, kind: "fuzzy", edits }];
      return { field, value, kind: "fuzzy", edits, matched, ignoredSpaces: true,
        extraWords: name.words.length - i - 1 };
    }
  }
  return null;
}

function createNameMatcher(text) {
  const words = nameWords(text);
  const compact = words.join("");
  // Reserve longer terms first so "ind" cannot steal "Indrayani" from
  // "ind indrayani packaging". Keep positions for ranking and explanations.
  const terms = words
    .map((term, position) => ({ term, position }))
    .sort((a, b) => b.term.length - a.term.length || a.term.localeCompare(b.term));
  const context = words.filter(word => word.length >= MIN_NAME && !COMMON_WORDS.has(word));
  if (!context.length) return null;

  // Many companies share words. Compute each word comparison once per search.
  const cache = new Map();
  function compare(term, word) {
    const key = term + " " + word;
    if (!cache.has(key)) cache.set(key, compareWord(term, word, context.length >= 2));
    return cache.get(key);
  }

  return name => {
    const match = matchName(terms, name, compare);
    if (match && match.kind !== "fuzzy") return match;

    if (compact.length >= 6) {
      const joined = matchJoined(name, words, compact);
      if (joined && (!match || compareMatches(joined, match) < 0)) return joined;
    }
    return match;
  };
}

function compareMatches(a, b) {
  // A complete corrected former name beats a current name with extra words.
  return byQuality(a, b)
    || (a.extraWords ?? 0) - (b.extraWords ?? 0)
    || Number(a.field === "old_name") - Number(b.field === "old_name")
    || a.value.length - b.value.length;
}

/**
 * Return one { company, match } per matching row. match identifies the
 * original field, its value, the match kind, edit count and name word pairs.
 * Empty, invalid or overly broad queries return []. Filters use CSV labels.
 */
export function searchCompanies(prepared, query, filters = {}) {
  if (typeof query !== "string" || query.length > MAX_QUERY) return [];
  const text = query.trim();
  if (text.length < MIN_NAME) return [];

  const isNumber = isNumberQuery(text);
  const number = isNumber ? compactNumber(text) : null;
  const findName = isNumber ? null : createNameMatcher(text);
  if (isNumber ? number.length < MIN_FRAGMENT : !findName) return [];

  const results = [];
  for (const row of prepared) {
    const { company } = row;
    if (!matchesFilters(company, filters)) continue;

    let match = null;
    if (isNumber) {
      match = matchNumber(number, row.number, company.company_number);
    } else {
      for (const name of row.names) {
        const candidate = findName(name);
        if (candidate && (!match || compareMatches(candidate, match) < 0)) match = candidate;
      }
    }
    if (match) results.push({ company, match });
  }

  return results.sort((a, b) => compareMatches(a.match, b.match)
    || a.company.name.localeCompare(b.company.name)
    || a.company.company_number.localeCompare(b.company.company_number));
}

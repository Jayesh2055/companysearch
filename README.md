# FileSure company search

This static React page searches 600 fictional Indian companies. The browser downloads one CSV, prepares the names once and searches locally. The app uses native JavaScript modules and plain CSS. No build step, sign-in, API or CDN is needed.

## Run locally

From the folder containing `index.html`, start any static HTTP server. With Python 3 installed, run the following command.

```sh
python3 -m http.server 4173 --bind 127.0.0.1
```

Open [the directory](http://127.0.0.1:4173/). Browsers restrict CSV fetches and JavaScript modules on `file://`, so serve the folder over HTTP. To host it, copy `index.html`, `styles.css`, `Antigravity.css`, `SplitFlapText.css`, `assets/`, `data/`, `js/` and `vendor/` together. All paths are relative. A subfolder works without routing rules.

## Appearance

The page follows the device's colour scheme until you use the sun or moon button in the header. The browser saves your choice in local storage when available. The Mumbai illustration follows the same theme.

The heading rises into view one letter at a time on the first visit to the top of the page. The search field types out “Find it in a blink.” while empty and unfocused. Focusing the field shows the normal placeholder. With reduced motion enabled, the heading, placeholder, directory counts and background all stay still.

## Optional Antigravity background

The supplied particle effect runs in a separate React root. The fixed canvas sits behind the page, with opaque result rows and form controls. Pointer events pass through the canvas. Without WebGL 2, or with reduced motion enabled, the page uses the static background.

`js/Antigravity.js` adapts the component to local React without JSX. Its last function exposes the particle count, three hex colours, opacity, ambient size, particle size and pixel ratio. `js/particles.js` draws each capsule and its soft glow in one pass and handles the repel field, colour flow and four overlapping press ripples. The background runs at about 30 frames per second, pauses in hidden tabs and caps the canvas at 2.4 million pixels.

## Useful demo searches

| Try | What to check |
| --- | --- |
| `Manthan Logistics` | Seven records. Filter to Telangana and Active to compare the two identically named companies incorporated in 1997 and 2000. |
| Telangana and Amalgamated with the same search | The page reports seven hidden matches. Clear filters to recover all seven. |
| `Everlne Foods` | One spelling correction matches a former name. The current name is Quillon Agro India Private Limited. |
| `Devgri Chemicals Limited` | The first result is Lotusfield Chemicals (India) Limited. Its former name fits all three words. Five current names include the extra word “Private”. |
| `Manthan logst` | The matcher corrects an unfinished word and still shows all seven companies. |
| `U16488TG1997PTC100684` | The CIN ending in 685 is a possible match. The number in the search box stays as typed. |
| `zzzzqqq` | No company matches. The page suggests shorter names and CIN fragments. |

Press `/` to focus the search box. Use Tab to move between controls, Enter to open a company, and Escape to close the dialog or clear a focused search. The name, CIN, state, status, incorporation date and capital stay visible in the list. Sector icons are decorative hints inferred from words in the names.

## Where to make a change

| File | Responsibility |
| --- | --- |
| `js/search.js` | Pure matching, thresholds, edit distance, ranking and structured reasons |
| `js/data.js` | Fetch and validate the CSV, prepare records and derive filter options |
| `js/directory.js` | URL parameters, input feedback, filter counts, sorting, pagination and match descriptions |
| `js/app.js` | React state, browser history, loading, retry, keyboard focus and clipboard fallback |
| `js/controls.js` | Header, theme switch, search form, examples, tips and empty states |
| `js/SplitText.js` | One-time letter rise for the company search heading |
| `js/TextType.js` | Typing, blinking cursor and backspacing in the search placeholder |
| `js/SplitFlapText.js` and `SplitFlapText.css` | One-time split-flap animation for the directory counts when motion is enabled |
| `js/results.js` | Table, company details, date and rupee formatting |
| `styles.css` | Light and dark palettes, typography and responsive layouts. The table changes to cards at 960 px. |

The first visit shows 20 alphabetical records. A nonempty query uses search relevance by default. Counting hits before applying filters distinguishes a true miss from hidden results. The app then sorts the matching records and slices the current page. Try changing `PAGE_SIZE` in `js/directory.js` or modifying the ranking order in `js/search.js`.

**Share search** copies a URL containing the current `q`, `state`, `status`, `sort` and `page` when relevant. Recipients need access to the same hosted directory. Edits to a query reuse one history entry. Filters, sorting and page changes create new ones. Searches longer than 200 characters stay editable, and sharing is disabled until the query is shortened. Search terms in the URL are visible in browser history and can appear in the static host's logs.

The pinned browser libraries are React and ReactDOM 18.3.1 and Papa Parse 5.5.3. The local Inter font comes from Fontsource Variable 5.2.8. Their licenses are in `vendor/`. Components use `React.createElement`, abbreviated to `h`, so the browser runs the source directly.

## Run the tests

Run `npm test` with Node.js 20 or newer. No package installation is needed. Run `node --test tests/spelling.test.mjs` to check just the spelling cases.

The spelling tests check the 25 distinct first words and all 690 current or former name entries against the directory. A separate test isolates each record and deletes, inserts or replaces a letter at each position, then swaps distinct adjacent letters within words. Insertions use “x” and replacements use “x” or “z”. Run `npm run audit:spelling` for the slower check that searches all 600 records for every single-letter omission and reports the lowest rank of an intended result.

The tests read the supplied CSV. The test fixture checks that there are no quoted fields before splitting rows. The browser uses Papa Parse to support quoted CSV. Only the test for `&` and `and` creates synthetic names, since the CSV has neither form.

To check error recovery, block the CSV request in the browser's Network panel and reload. Unblock it and click **Try again**. The original search should return. To check long input, paste more than 200 characters, correct the input and verify the list updates.

## Call the module

```js
import { prepareCompanies, searchCompanies } from "./js/search.js";

// Pass parsed CSV rows once. Keep company_number as a string.
const companies = prepareCompanies(rows);
const results = searchCompanies(companies, "Everlne Foods", {
  state: "West Bengal",
  status: "Active"
});

const { company, match } = results[0];
// company.name  → "Quillon Agro India Private Limited"
// match.field   → "old_name"
// match.value   → "Everline Foods Pvt Ltd"
// match.kind    → "fuzzy"
// match.edits   → 1
// match.matched[0] records "everlne" matching "everline".
```

Both filters are optional. Each result keeps the original row and its best match. Look at `match.field` to distinguish a current name, former name or number. For word matches, `match.matched` gives the individual comparisons in query order. A match found by joining words has `ignoredSpaces: true`.

## Explain or change the rules

1. **Normalize once.** `nameWords` handles case, punctuation, `&`, `Pvt` and `Ltd`. The original display values stay intact. The same function processes each query.
2. **Require evidence.** A name needs a distinctive term of at least three characters. Match longer terms first and use each word in a current or former name at most once. For missing or extra spaces, compare the joined text from six letters onward. A spelling correction across a changed boundary must end at a complete word, as in `ManthnLogistics`.
3. **Limit corrections.** `distance` counts adjacent swaps, insertions, deletions and replacements. A single term needs five characters for correction. A second distinctive term lowers the threshold to three, so `Yashodeep Ago` finds Agro. Two edits in one word require seven letters on each side, or five for distinctive words in context. The whole query allows at most two edits. An unfinished word can match a prefix one edit away. Short forms such as `Ptv` and `Ldt` can also be corrected alongside a company name.
4. **Keep numbers strict.** Queries with at least two digits use number search. Spaces and hyphens are ignored. Fragments need four characters. One edit is allowed only within one character of the full identifier length. Treat a fuzzy number as a suggestion.
5. **Order results.** `RANK` orders exact names, ordered prefixes, other word matches, internal fragments and fuzzy matches. Ties favor fewer edits and fewer unmatched words before preferring current names. The remaining tie-breakers are matched name length, company name and company number. Filters require exact CSV labels.

Blank, invalid and over-200-character queries return an empty array. A caller can handle browsing separately. The matcher scans the prepared rows and caches repeated word comparisons for one query.

## Limitations

Short, ambiguous words and heavy misspellings can still miss. For example, `Agra` alone does not suggest every Agro business, and `Manthn logstcis` needs three edits. A name shared by several companies cannot identify a single CIN. Compare the state, incorporation date and number. The two-digit routing rule assumes the supplied data, where no company names contain digits. If that changes, consider searching both fields.

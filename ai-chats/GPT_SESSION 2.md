**You:**

I am building a take-home project for FileSure (filesure.in), which holds official records of Indian companies and LLPs. Act as a senior front-end engineer and product designer working with me. I have to understand and defend every decision, and change the code live in an interview.  
Task  
A company search page over a CSV of 600 made-up companies (attached). People rarely type a name the way it is registered, so it must find the right company anyway.  
Must do  
1. Search by current name, old name or company number, tolerating spelling mistakes.  
2. Show enough in each result to tell near-identical companies apart.  
3. Filter by state and status.  
4. When nothing matches, say so and suggest what to try next.  
5. Handle empty, wrong and very long input gracefully.  
6. Work well on a phone and a laptop, with no instructions.  
Constraints  
Static site, no backend. I will do the hosting myself, so don't deploy; use relative paths so any static host works.  
Plain React , CSS and JavaScript modules, no build step. Tell me if you think this is wrong.  
Keep search logic separate from the page, so it can be tested on its own.  
Then First Step  
1. Inspect the CSV: columns, missing values, inconsistent formats, duplicates, and groups of similar names. Show real examples.  
2. Propose the file structure, how search and ranking will work, and what each result will show.  
3. List your assumptions and ask me about anything the data or brief leaves open.  
Wait for my go-ahead.

Show less

* * *

**ChatGPT:**

I’ll use the Spreadsheets skill to inspect the CSV, then ground the search and result design in real examples from the data. I’ll wait for your go-ahead before writing any app code.

* * *

**ChatGPT:**

**Could you reattach the CSV or share a direct link?** I checked the chat attachments and workspace, and the file isn’t available. I can outline the design now, but I need the file to verify the columns, counts, and real examples. Wednesday 7:41 PM

* * *

**You:**

companies.csv

* * *

**ChatGPT:**

I have the CSV now. I’ll check how it stores former names and company numbers, then look for records that would be easy to confuse in search results.

* * *

**ChatGPT:**

I found eight pairs that share the same current name, state, and status. The incorporation year distinguishes every pair in this file, so I’d show it alongside the full company number even on a phone. I’m checking how often former names also match another company’s current name.

* * *

**ChatGPT:**

# FileSure — First step: data audit and design proposal

My recommendation is to build a **small, explainable search engine in plain JavaScript**, with React responsible for displaying results and managing user interactions.

The CSV contains some particularly interesting search problems that should influence our design.

## 1. CSV inspection

I inspected all 600 records in companies.csv.

### Columns and missing values

| Column | Example | Missing | Distinct non-empty values |
| --- | --- | --: | --: |
| company_number | U63241UP2023PTC100000 | 0 | 600 |
| name | Chandika Textiles Private Limited | 0 | 424 |
| old_name | Everline Foods Pvt Ltd | 510 | 86 |
| state | Uttar Pradesh | 0 | 10 |
| incorporated | 2023-07-22 | 0 | 584 |
| status | Strike Off | 0 | 4 |
| paid_up_capital_inr | 14200000 | 0 | 346 |

The dataset is structurally clean. Every row has seven columns, all dates are valid, and all capital values are positive integers.

* **90 companies (15%)** have a former name.
* Incorporation dates range from 1985 to 2024.
* Paid-up capital ranges from ₹2 lakh to ₹4.99 crore.
* All company numbers are 21 characters long and follow a consistent CIN-style format.
* There are **no LLP records** in this dataset.

### Status distribution

| Status | Companies |
| --- | --: |
| Active | 339 |
| Amalgamated | 91 |
| Strike Off | 85 |
| Under Liquidation | 85 |
| **Total** | **600** |

The ten states are Delhi, Gujarat, Karnataka, Kerala, Maharashtra, Rajasthan, Tamil Nadu, Telangana, Uttar Pradesh and West Bengal.

Both filter dropdowns should derive their options from the CSV.

### Finding A — Identical names belong to different companies

There are no duplicate rows or duplicate company numbers.

However, **308 of the 600 records share their exact current name with another record.** There are 132 such groups.

For example, all five of these companies are registered as **Manthan Logistics Private Limited**.

| State | Incorporated | Status | Company number |
| --- | --- | --- | --- |
| Telangana | 1997 | Active | U16488TG1997PTC100685 |
| Karnataka | 1994 | Active | U41667KA1994PTC104110 |
| Maharashtra | 2012 | Amalgamated | U36240MH2012PTC125756 |
| Rajasthan | 2006 | Active | U10578RJ2006PTC147813 |
| Telangana | 2000 | Active | U98736TG2000PTC157129 |

Even state and status cannot distinguish the two Telangana companies.

I found eight pairs across the dataset with identical names, states and statuses. The incorporation year distinguishes every one of those pairs.

**Design decision:** Always display the company number and incorporation year. Use the company number as the unique React key and record identifier.

### Finding B — Inconsistent naming conventions

These are actual registered names in the CSV.

| Name | Variation |
| --- | --- |
| Indrayani Packaging (India) Private Limited | Indrayani Packaging India Private Limited |
| Aarohan Infra India Private Limited | Aarohan Infra (India) Private Limited |
| Manthan Logistics Private Limited | Manthan Logistics Limited |
| Manthan Logistics Private Limited | Manthan Logistics India Private Limited |

Additionally, 35 former names use Pvt Ltd instead of Private Limited.

Twenty current names contain (India).

We should normalize punctuation, spacing and common abbreviations for searching while preserving the original registered names for display.

We should also retain the distinction between Limited and Private Limited when ranking results.

### Finding C — Former names create ambiguity

This is probably the most interesting problem in the assignment.

Consider someone searching for Harbourly Electricals Pvt Ltd.

| Current registered name | Former name | State |
| --- | --- | --- |
| Harbourly Electricals Private Limited | — | Rajasthan |
| Manthan Logistics Private Limited | Harbourly Electricals Private Limited | Telangana |
| Vasundhra Healthcare Private Limited | Harbourly Electricals Pvt Ltd | Kerala |

All three are legitimate matches.

After normalizing abbreviations and punctuation, **49 distinct former names also occur as current names** elsewhere in the dataset.

Another example is Everline Foods Pvt Ltd, which is the former name of **Quillon Agro India Private Limited**.

**Design decision:** A former-name match must explain why the company appeared. Otherwise, users may assume the search is broken.

* * *

## 2. Proposed technical architecture

### Is plain React with no build step the right choice?

**Yes, for this assignment.**

The CSV is approximately 61 KB. Searching 600 records locally is entirely reasonable.

We don't need a backend, database, bundler, routing library or state management library.

The trade-off is that browsers cannot execute JSX directly. I recommend using native JavaScript modules with React's createElement, keeping components small enough to remain readable.

I'd avoid adding a browser-based Babel compiler.

### File structure

Add to chat

filesure-search/ │ ├── index.html ├── styles.css │ ├── data/ │ └── companies.csv │ ├── js/ │ ├── app.js │ ├── components.js │ ├── data.js │ └── search.js │ ├── vendor/ │ ├── react.js │ ├── react-dom.js │ └── papaparse.js │ ├── tests/ │ └── search.test.mjs │ └── README.md

| File | Responsibility |
| --- | --- |
| index.html | Page shell and script loading |
| app.js | React state, data loading and interactions |
| components.js | Search input, filters, results and empty states |
| data.js | CSV parsing, validation and data preparation |
| search.js | Normalization, matching, ranking and filtering |
| styles.css | Responsive layout and visual styling |
| search.test.mjs | Independent search tests |
| README.md | Running instructions, decisions and trade-offs |

I recommend keeping dependencies locally in vendor/ so the project works without relying on a CDN. Papa Parse would handle CSV-specific edge cases such as quoted commas.

All paths would be relative.

The site would run on any ordinary static HTTP server. Opening index.html directly through file:// can cause browser restrictions around modules and CSV fetching.

* * *

## 3. How search should work

I would use an explicit ranking algorithm that you can explain and modify during the interview.

### Step 1 — Prepare the records once

When the CSV loads, create searchable versions of the current name, former name and company number.

Preserve the original values separately.

### Step 2 — Normalize the search query

| User types | Normalized version |
| --- | --- |
| MANTHAN Logistics | manthan logistics |
| Manthan Logistics | manthan logistics |
| Manthan Logistics Pvt. Ltd. | manthan logistics private limited |
| Indrayani Packaging (India) | indrayani packaging india |
| u16488tg1997ptc100685 | U16488TG1997PTC100685 |

We would also compare names without their legal suffixes so someone can search using just the distinctive part of a company name.

### Step 3 — Rank matches

I propose the following order, from strongest to weakest.

| Priority | Match type | Example query |
| --: | --- | --- |
| 1 | Exact company number | U16488TG1997PTC100685 |
| 2 | Exact normalized current name | Manthan Logistics Pvt Ltd |
| 3 | Exact normalized former name | Everline Foods Pvt Ltd |
| 4 | Exact name without legal suffix | Manthan Logistics |
| 5 | Complete words, including different word order | Logistics Manthan |
| 6 | Partial words or prefixes | Manth Logis |
| 7 | Typo-tolerant matches | Manthan Logstics |

Partial company numbers would be supported through literal matching, including the final six digits.

Within equivalent matches, prefer current names, fewer unmatched words and fewer spelling corrections. Resolve remaining ties consistently using the registered name and company number.

I would avoid automatically promoting Active companies. Someone may specifically be looking for a company that has been struck off.

### Step 4 — Handle spelling mistakes

I recommend **Damerau–Levenshtein distance** for individual words.

It measures how many small edits are needed to turn one word into another, including swapped adjacent letters.

| Input | Intended word | Mistake |
| --- | --- | --- |
| Manthn | Manthan | Missing letter |
| Manthaan | Manthan | Extra letter |
| Manthon | Manthan | Wrong letter |
| Manhtan | Manthan | Swapped letters |

Proposed starting thresholds:

| Word length | Allowed edits |
| --- | --: |
| 1–3 characters | 0 |
| 4–7 characters | 1 |
| 8+ characters | 2 |

Short words need stricter matching because a single incorrect letter can make them match too many unrelated records.

For company numbers, I'd use a stricter rule. A near-complete number with one mistake could produce a clearly labelled possible match. An exact number should always take priority.

### Step 5 — Apply filters

State and status operate together using AND logic.

For example, using the actual dataset:

| Search and filters | Matching records |
| --- | --: |
| Manthan Logistics | 7 |
| Manthan Logistics + Telangana | 2 |
| Manthan Logistics + Telangana + Active | 2 |
| Manthan Logistics + Telangana + Amalgamated | 0 |

The search engine would expose two main functions.

```
prepareCompanies(records)

searchCompanies(companies, query, filters)
```

Neither function would depend on React, HTML or browser APIs. This makes them independently testable.

* * *

## 4. Proposed user experience

I'd design this as a focused company lookup tool with a prominent search field, two filters and a readable results list.

### Desktop layout

Add to chat

FileSure Find a company ┌─────────────────────────────────────────────────────────┐ │ Search by company name, former name or CIN × │ └─────────────────────────────────────────────────────────┘ [ All states ▾ ] [ All statuses ▾ ] Clear filters 7 companies found ─────────────────────────────────────────────────────────── Manthan Logistics Private Limited Active U16488TG1997PTC100685 Telangana Incorporated 23 Oct 1997 Formerly Harbourly Electricals Private Limited ─────────────────────────────────────────────────────────── Manthan Logistics Private Limited Active U98736TG2000PTC157129 Telangana Incorporated 5 Dec 2000 Formerly Harbourly Trading Pvt Ltd ───────────────────────────────────────────────────────────

### What each result should display

| Information | Reason |
| --- | --- |
| **Registered name** | Primary identity |
| Status | Immediate information about company standing |
| Full company number | Unique identification |
| State | Geographic distinction |
| Incorporation date | Distinguishes otherwise identical companies |
| Former name, when available | Explains historical matches |

I would initially leave paid-up capital out of the main results. The existing fields already distinguish every record in this dataset. Capital can be added later if it proves useful.

On mobile, the same information would stack vertically, with readable company numbers, wrapping names and touch-friendly filters. Status would always have a text label alongside its colour.

### Empty and unusual input

| Situation | Proposed behaviour |
| --- | --- |
| Empty search | Show all companies alphabetically, 20 at a time |
| Only spaces | Treat as empty |
| One or two characters | Literal prefix matching only |
| Only punctuation | Ask for letters or numbers |
| Misspelling | Show ranked close matches |
| Very long input | Limit to 200 characters with clear feedback |
| No matching company | Suggest a shorter name, former name or CIN |
| Filters exclude matches | Explain this and offer to clear filters |
| CSV fails to load | Show a loading error and retry action |

For example, when filters are responsible for zero results, we can give a useful, specific message.

> **No companies match these filters**
> 
> We found 7 companies matching “Manthan Logistics” across all states and statuses.
> 
> **Clear filters**

That is more helpful than a generic empty screen.

* * *

## 5. How we will test it

I'd turn actual CSV examples into regression tests so you can demonstrate correctness in the interview.

| Test query | Expected behaviour |
| --- | --- |
| Manthan Logistics | All seven related companies |
| Manthan Logstics | Finds the intended logistics companies |
| Everline Foods Pvt Ltd | Finds Quillon Agro India Private Limited |
| Harbourly Electricals Pvt Ltd | Current and former-name matches |
| Indrayani Packaging India | Finds both parenthesis variations |
| U16488TG1997PTC100685 | One exact record |
| 100685 | Finds the corresponding company |
| zzzzqqq | Useful no-results state |
| 10,000-character paste | Remains responsive with input feedback |

We can use Node's built-in test runner without introducing a build step or testing framework.

* * *

## 6. Assumptions and questions

These are the decisions I would make unless you prefer otherwise.

| Decision | My recommendation |
| --- | --- |
| Initial screen | Browse all 600 companies, 20 at a time |
| Search interaction | Live search as the user types |
| Filters | Single-select state and status |
| Dependencies | Local React, ReactDOM and Papa Parse |
| Fuzzy matching | Our own small, documented implementation |
| Company details | Search results only, no separate detail page |
| Visual direction | Clean, restrained, professional financial-records interface |
| LLP support | Keep the data model flexible, with no invented LLP records |

Before we build, I'd like your input on four things.

1. **Are third-party libraries allowed?** I recommend Papa Parse for CSV handling and writing the search algorithm ourselves.
2. **How should we handle mistyped company numbers?** I recommend showing clearly labelled possible matches for one-character mistakes.
3. **Should we follow FileSure's existing visual identity?** Or do you have freedom to propose an original design?
4. **Does the assignment include any additional evaluation criteria?** A time limit, restrictions on libraries, accessibility expectations or a required submission format could influence our decisions.

My strongest recommendation for the interview is to keep the search implementation transparent. You should be able to explain why one company appears above another, change the typo threshold live, and demonstrate the difference with a test.

**No application code has been written, and nothing has been deployed.** I'll wait for your go-ahead.

* * *

**You:**

Build only the search logic, no page yet. Cover: exact and partial names, old names, company numbers (full, partial, one wrong character), swapped, missing or extra letters, word order, "&" against "and", and Pvt Ltd against Private Limited.  
Rank exact above prefix above fuzzy, and record why each result matched. Very short or nonsense input must not return junk.  
Write tests using real rows from the CSV, including near-twins. Run them, show me the output, and tell me which cases are still weak.

* * *

**ChatGPT:**

I’ll build the search module and tests only. I’ll use the CSV’s near-twins to check ranking and match explanations, then run the tests and report any weak spots.

* * *

**ChatGPT:**

The CSV has no company names containing & or the word and. I’ll use a clearly marked test fixture for that case and run the rest against the supplied records. I’ll also keep number corrections separate from exact matches so a mistyped CIN can be labelled as a possibility.

* * *

**ChatGPT:**

The first checks found all seven Manthan Logistics records and both Indrayani Packaging variants. I also caught an ordering bug where ind could take the word Indrayani before the full word was checked. I’ll fix that and add a regression test.

* * *

**ChatGPT:**

All 18 tests passed, including a check that each of the 600 complete company numbers returns its own record first. I’ll now test every current and former name and probe short queries for false positives.

* * *

**ChatGPT:**

All 600 current names and 90 populated former names returned their own records as exact matches. One probe exposed a false positive. Agra suggested 59 Agro companies, so I tightened typo matching for short words typed alone. Yashodeep Agor still finds the seven relevant records.

* * *

**ChatGPT:**

The expanded suite passes 21 tests. I found one more broad match to guard against. PTC1 occurs in 506 company numbers, so I’ll require at least two digits in a number fragment and keep the four-character minimum.

* * *

**ChatGPT:**

Built the standalone search engine. **All 22 tests pass.** No page, backend, deployment or external dependencies.

## Files

Download the complete project ZIP (/workspace/filesure-search.zip)

* search.js (/workspace/filesure-search/js/search.js) — search logic
* search.test.mjs (/workspace/filesure-search/tests/search.test.mjs) — automated tests
* README.md (/workspace/filesure-search/README.md) — usage, algorithms and design decisions
* Full test output (/workspace/test-output.txt)

The ZIP includes your original CSV.

## 1. Test results

I ran npm test using Node.js 24.22.3.

Add to chat

ℹ tests 22 ℹ suites 0 ℹ pass 22 ℹ fail 0 ℹ cancelled 0 ℹ skipped 0 ℹ todo 0 ℹ duration_ms 4382.311557

The tests verify **every one of the 600 current names, 90 former names and 600 company numbers** against its original record.

### Examples from the test run

| Query | Result | Test |
| --- | --- | --- |
| Manthan Logistics | 7 related companies | Pass |
| Mant Logi | 7 related companies | Pass |
| Logistics Manthan | Same 7 companies | Pass |
| Manhtan Logistics | Swapped letters corrected | Pass |
| Manthn Logistics | Missing letter corrected | Pass |
| Manthaan Logistics | Extra letter corrected | Pass |
| Manthn Logstics | Two spelling mistakes corrected | Pass |
| Everline Foods Private Limited | Quillon Agro India Private Limited | Pass |
| Indrayani Packaging India Pvt Ltd | Both punctuation variants | Pass |
| Blue Peak Infra | 3 Bluepeak companies | Pass |
| U16488TG1997PTC100685 | Exact company | Pass |
| 100685 | Correct partial CIN match | Pass |
| U16488TG1997PTC100684 | Correct possible CIN match | Pass |
| zzzzqqq | No results | Pass |
| ma | No results | Pass |
| 10,000-character input | Safely rejected | Pass |

The CSV contains no names with & or the standalone word and. I used three clearly identified synthetic records to test that equivalence and the ranking order.

## 2. How the algorithm works

There are two exported functions.

```
const companies = prepareCompanies(rows);

const results = searchCompanies(
  companies,
  "Manthn Logistics",
  { state: "Telangana", status: "Active" }
);
```

prepareCompanies() normalizes the data once.

searchCompanies() handles matching, filtering, ranking and explanations. It has no dependency on React or the DOM.

### Ranking

The ranking is controlled by one object near the top of the file.

```
const RANK = {
  exact: 0,
  prefix: 1,
  words: 2,
  contains: 3,
  fuzzy: 4
};
```

Lower values rank higher.

| Rank | Match type | Example |
| --: | --- | --- |
| 1 | Exact normalized name | Manthan Logistics Pvt Ltd |
| 2 | Prefix | Manth Logi |
| 3 | Matching words in different positions | Logistics Manthan |
| 4 | Internal fragments | antha gisti |
| 5 | Spelling correction | Manthn Logstics |

Equivalent matches favor current names over former names. Further ties resolve consistently using the matched name's length, company name and company number.

### Spelling tolerance

I implemented **Optimal String Alignment distance**, a restricted form of Damerau–Levenshtein distance that supports adjacent letter swaps.

| Input | Allowed corrections |
| --- | --: |
| Under 3 characters | No search |
| 3 characters | Literal matching only |
| 4 characters | One edit with another meaningful word |
| 5–7 characters | One edit |
| 8+ characters | Two edits |
| Full company number | One edit |
| Short company number fragment | Literal matching only |

A complete name has a maximum budget of two spelling corrections.

I also cache repeated word comparisons within each search because many companies share words such as Logistics, Trading and Textiles.

## 3. Every result explains why it matched

For example, searching Everlne Foods produces a result containing the following information.

```
{
  company: {
    company_number: "U91543WB1991PTC100411",
    name: "Quillon Agro India Private Limited",
    old_name: "Everline Foods Pvt Ltd",
    state: "West Bengal",
    status: "Active"
    // Remaining original CSV fields
  },
  match: {
    field: "old_name",
    value: "Everline Foods Pvt Ltd",
    kind: "fuzzy",
    edits: 1,
    matched: [
      {
        term: "everlne",
        word: "everline",
        kind: "fuzzy",
        edits: 1
      },
      {
        term: "foods",
        word: "foods",
        kind: "exact",
        edits: 0
      }
    ]
  }
}
```

This gives the future interface enough information to explain a historical name or spelling correction without repeating the search logic.

## 4. Weak cases and deliberate trade-offs

I found and corrected two false positives during testing.

* Agra initially returned 59 companies containing Agro. Short standalone words now have stricter spelling tolerance.
* PTC1 initially returned 506 companies. Number fragments now require at least four characters and two digits.

These limitations remain.

| Weak case | Current behaviour |
| --- | --- |
| Manthan logst | Can miss because the word is both incomplete and misspelled |
| ManthanLogstics | Combined spacing and spelling mistakes can fail |
| Agor alone | Four-letter standalone typos are deliberately restricted |
| foo | Returns 49 legitimate Foods matches, which may still feel broad |
| Phonetic spellings | No dedicated phonetic matching |
| Company names containing multiple digits | Could be interpreted as company numbers |

I'd keep these limitations for now. Adding more tolerance increases the risk of suggesting unrelated legal entities.

## 5. How to change it live in an interview

The important thresholds are grouped at the beginning of search.js.

```
const MIN_NAME = 3;
const MIN_FRAGMENT = 4;
const MIN_SOLO_TYPO = 5;
const MAX_QUERY = 200;
const MAX_NAME_EDITS = 2;
```

For example, you can change MIN_SOLO_TYPO from 5 to 4, rerun the tests and demonstrate exactly why the Agra regression test exists.

To run everything locally, extract the ZIP and execute:

```
cd filesure-search
npm test
```

No npm install or build step is required.

**The search logic is complete and independently testable.** I'll leave the interface untouched until you're ready for the next step.

* * *

**You:**

Now build the page on the tested search logic. One clear search box, filters for state and status, and results a CA can scan quickly. Each result shows the fields that separate similar companies, why it matched, and old names where relevant.  
Design these states: first visit (with example searches from the real data), results, no match, filters hiding all matches (say how many, with one tap to clear), very long input, and data failing to load.  
Make it Mobile comptible , keyboard friendly, readable contrast. Calm and trustworthy, decoration is also must for looking website good . Keep the search and filters in the URL so a result list can be shared.Also make sure you continue when the credit gets refresh

* * *

**ChatGPT:**

I’ll build the page around the tested search module, keeping it static and using relative paths. I’ll use the Cloud Environment skill to check the workspace, then verify the page on phone and laptop sizes, including keyboard navigation, shared URLs and error states.

* * *

**ChatGPT:**

I’m using a searchable directory for the first visit, with real examples for a current name, a former name and a CIN. On larger screens I’ll align the comparison fields in columns. On phones, each record will keep its full CIN, status and incorporation date together.

* * *

**You:**

continue

* * *

**ChatGPT:**

I’ll pick up from the saved files and check what carried over. Then I’ll connect the search controls, results and shareable URLs, and test the page end to end.

* * *

**ChatGPT:**

The search controls and empty states are in place. The page counts matches before applying filters, so it can explain when filters hide a company and clear both filters without losing the search. I’ll wire up the comparison table and company details next.

* * *

**ChatGPT:**

The page now reads and writes the search, filters, sort order and page number in the URL. I’ve also added quick CIN copying and a details dialog for comparing records. I’ll check the layout in Chromium next, including the longest names and status labels.

* * *

**ChatGPT:**

I checked the desktop, tablet and phone layouts. Both active Telangana companies named Manthan Logistics Private Limited remain easy to distinguish by CIN, date and former name. I’ll now test shared links, keyboard navigation, clipboard actions and recovery from a failed CSV load.

* * *

**ChatGPT:**

The browser checks passed for shared links, Back and Forward, keyboard focus, and retrying a failed CSV load. I spotted a clipped “Under Liquidation” label on narrower laptops and an illustration that extended past its container. I’ve adjusted both and am rerunning the layout checks at 25 widths.

* * *

**ChatGPT:**

All 29 automated tests now pass, including the original 22 search tests. The browser checks also passed at all 25 widths, and the automated accessibility scan found no violations in the four views tested. I’ll package the static site and add a short README covering setup and where to change the code.

* * *

**ChatGPT:**

The FileSure search page is complete. **All 29 automated tests pass**, and the site is ready for you to host.

Download the complete project ZIP (/workspace/filesure-company-search.zip)

### Preview

[FileSure desktop search page]

Mobile preview (/workspace/filesure-screenshots/FileSure-mobile.png) · Filtered results preview (/workspace/filesure-screenshots/FileSure-results.png)

### What's included

* Live search using the previously tested search engine.
* State and status filters, sorting and pagination.
* Match explanations, former names and one-click CIN copying.
* Responsive company cards and a desktop comparison table.
* Shareable URLs preserving searches, filters, sorting and pagination.
* All requested empty, invalid-input and loading-error states.
* Keyboard navigation and a custom Mumbai skyline illustration.

### Verification

| Check | Result |
| --- | --- |
| Automated tests | 29/29 passed |
| Screen widths from 320px to 1920px | Passed |
| Keyboard navigation | Passed |
| URL sharing and browser history | Passed |
| CSV failure and recovery | Passed |
| Automated accessibility scans | No violations in four tested views |

Testing used Chromium with simulated screen sizes. Physical-device and Safari testing remain unverified.

### Run locally

Extract the ZIP and run:

```
python3 -m http.server 4173
```

Open http://localhost:4173.

README and interview notes (/workspace/filesure-search/README.md) · Full test output (/workspace/filesure-verification.txt)

Everything uses plain React, CSS and JavaScript modules with locally bundled dependencies and relative paths. No build step, backend or deployment.

Web preview

* * *

**You:**

i am not able to see preview

* * *

**ChatGPT:**

I’ll start a private preview of the page and check that it loads before sharing the link. Your project will stay undeployed.

* * *

**ChatGPT:**

The live preview is running now.

**[Open FileSure Live Preview](https://50d8eb721ce481918b3856ff824eca15--3000--preview.chatgpt.site/)**

I verified that all 600 companies load and search works. You can open it on your phone or laptop.

The preview is private and will restart automatically when the workspace wakes. Nothing has been publicly deployed.

Web preview

* * *

**You:**

Review this as a strict FileSure assessor who will search misspelt names, old names and near-twins, on a phone. Do not praise. List what fails or confuses, ordered by how much it hurts a user, with the input that reproduces each one. Don't change code until I choose what to fix. I noticed myself that the  
company finding even with a spelling mistake feature is not working i need you to look into it solve the issue also i want you to add a component into full background of the website i will give you the code for the component ask when needed

* * *

**ChatGPT:**

I’ll reproduce the spelling failures against the CSV and test the page at phone sizes. I’ll rank the findings by user impact and leave the code unchanged until you choose the fixes.

* * *

**ChatGPT:**

Please paste or attach the background component with any CSS and dependencies when ready. I’ll keep it separate from the search review. 12:07 AM

* * *

**ChatGPT:**

I reproduced two separate problems. Everline Foods Ptv Ltd returns nothing, and Devgri Chemicals Limited pushes the intended former-name match from first to sixth. I’m checking how often these failures occur and what a phone user sees when comparing near-twins.

* * *

**ChatGPT:**

# Strict assessment

**The spelling-tolerance requirement is only partially met.** I reproduced failures using the actual CSV and tested the page in Chromium with simulated phone screens from 320px to 414px wide.

I also systematically removed one letter at a time from every current and former name.

| Test | Searches attempted | Failed to retrieve the intended record |
| --- | --: | --: |
| Current names | 18,312 | 162 |
| Former names | 2,331 | 231 |

The failures are concentrated in short words and legal abbreviations.

## Issues ordered by severity

### 1. Critical — A spelling mistake can promote the wrong company

**Reproduce:** [Devgri Chemicals Limited](https://50d8eb721ce481918b3856ff824eca15--3000--preview.chatgpt.site/?q=Devgri+Chemicals+Limited)

| Search | Position of the intended company |
| --- | --: |
| Devgiri Chemicals Limited | 1st |
| Devgri Chemicals Limited | 6th |

The intended record is **Lotusfield Chemicals (India) Limited**, formerly Devgiri Chemicals Limited.

Five companies containing the additional word Private appear above it after one letter is omitted.

A CA could select the wrong legal entity. On a 360px phone, the intended result begins approximately 1,700 pixels down the page.

**Root cause:** All fuzzy matches receive the same general classification. Current names then receive priority even when a former name matches the complete corrected query more closely.

### 2. Critical — Spelling mistakes in short words return zero results

| Input | Actual results | Expected |
| --- | --: | --: |
| Aarohan Ago | 0 | 3 |
| Yashodeep Ago | 0 | 7 |
| Everline Foods Ptv Ltd | 0 | 1 |
| Manthan Logistics Pvy Ltd | 0 | 6 |

**Root cause:** The algorithm refuses fuzzy matching for words shorter than four characters, even when the rest of the company name matches perfectly.

This is one of the failures behind the behaviour you reported.

### 3. High — Results disappear while typing

Type the following progressively.

| Input | Results |
| --- | --: |
| Manthan log | 7 |
| Manthan logs | 0 |
| Manthan logst | 0 |
| Manthan logstic | 0 |
| Manthan logstics | 7 |

Users see **No companies found** before finishing their search.

The same problem occurs without spelling mistakes when entering abbreviations.

Everline Foods Pvt → 1 result  
Everline Foods Pvt Lt → 0 results  
Everline Foods Pvt Ltd → 1 result

The algorithm needs typo-tolerant prefix matching.

### 4. High — Combined spacing and spelling mistakes fail

| Input | Actual | Expected |
| --- | --: | --: |
| ManthnLogistics | 0 | 7 |
| EverlneFoods | 0 | 1 |
| Blue Paek Infra | 0 | 3 |

Spacing correction currently requires a literal match. It cannot recover when a spelling mistake occurs simultaneously.

### 5. High — Near-twins require unnecessary scrolling on mobile

**Reproduce:** Search Manthan Logistics, select Telangana and Active.

On a 360 × 800 screen:

* The first company's incorporation date appears around pixel 720.
* The second company's CIN appears around pixel 834.
* Its incorporation date appears around pixel 991.

The user must scroll to compare the two most important distinguishing fields.

The decorative skyline and large search area continue occupying space after searching. I would compact the header once results appear.

### 6. Medium — Pasting a labelled CIN fails

| Input | Results |
| --- | --: |
| U16488TG1997PTC100685 | 1 |
| CIN: U16488TG1997PTC100685 | 0 |

A CA copying an identifier from another document could encounter this frequently.

### 7. Medium — Browser Back changes filters behind an open dialog

**Reproduce:**

1. Search Manthan Logistics.
2. Select Telangana and Active.
3. Open a company.
4. Use browser Back.

The details dialog remains open while the URL and underlying filters change. Back should dismiss the dialog first.

### 8. Medium — Small mobile touch targets

The CIN copy button measures **30 × 30px**, and the search-clear button measures **30 × 34px**.

I would increase their touch areas to approximately 44 × 44px to reduce accidental taps.

* * *

## What I recommend fixing first

| Priority | Change |
| --- | --- |
| P0 | Improve fuzzy ranking to prevent incorrect company selection |
| P0 | Correct short-word and abbreviation spelling mistakes using surrounding context |
| P0 | Support incomplete misspelled words and combined spacing errors |
| P1 | Compact mobile search results and improve near-twin comparison |
| P1 | Handle pasted CIN labels |
| P2 | Fix browser Back behaviour and touch targets |

I would keep the existing search engine and improve its matching rules. Simply increasing the permitted spelling distance everywhere would introduce irrelevant results.

## Background component

Please send me the **background component code**, including its CSS and any dependencies. I'll check its compatibility with the existing no-build React architecture and mobile performance.

Also send me the exact misspelling you personally tried, if you remember it.

**No code has been changed.** I've preserved the current version as requested. You can confirm **“Fix P0 only”** or **“Fix all eight issues”**, and I'll proceed with the selected changes.

Web preview

* * *

**You:**

You asked me to wait for your choice and also to solve the spelling issue. Should I apply the spelling fix after reproducing it, or stop at the review?

Fix spelling only and report the other issues

What exact misspelling did you try and which company did you expect? I’ll check it alongside my own test cases.

no companies misspelling are working check all and solve the issue means if i type wrong spelling for any comany it is not showing any result solve the issue

Please paste or attach the background component with any CSS and dependencies when ready. I’ll keep it separate from the search review.

'use client';

import { useEffect, useRef, useState } from 'react';  
import './Antigravity.css';

// Inspired by the particle field at [https://antigravity.google/](https://antigravity.google/)  
const PIXEL_BUDGET = 2.4e6;  
const WORLD_HEIGHT = 31.5;  
const PALETTE_SIZE = 256;  
const RIPPLE_COUNT = 4;  
const DEFAULT_COLORS = ['#2C64ED', '#F84240', '#FFD200'];  
const SHAPES = { capsule: 0, sphere: 1, box: 2, tetrahedron: 3 };  
const COLOR_MODES = { conic: 0, radial: 1, random: 2, flow: 3 };

const VERTEX = `#version 300 es  
precision highp float;  
layout(location = 0) in vec2 aCorner;  
layout(location = 1) in vec4 aSeed;  
uniform vec2 uSize;  
uniform vec2 uCursor;  
uniform vec3 uWave;  
uniform float uPixel;  
uniform float uRing;  
uniform float uMagnet;  
uniform float uStrength;  
uniform bool uAttract;  
uniform float uParticle;  
uniform float uAmbient;  
uniform float uTime;  
uniform float uSpin;  
uniform int uLayer;  
uniform float uPulse;  
uniform float uVariance;  
uniform float uDepth;  
uniform float uShape;  
uniform float uColorMode;  
uniform float uStops;  
uniform float uHue;  
uniform float uReveal;  
uniform float uCharge;  
uniform vec3 uBurst;  
uniform vec3 uRipples[${RIPPLE_COUNT}];  
out vec2 vLocal;  
out vec2 vBounds;  
out float vU;  
out float vAlpha;  
out float vSoft;

const float TAU = 6.28318530718;

float flow(vec2 p, float t) {  
vec2 q = p * 6.7;  
q += 0.48 * sin(q.yx * 0.8 + vec2(1.1, -0.75) * t);  
float field = sin(q.x + t) + cos(q.y - 1.23 * t);  
field += 0.65 * sin(dot(q, vec2(0.7, 0.96)) - 1.47 * t);  
field += 0.36 * cos(dot(q, vec2(-1.3, 0.52)) + t * 1.8);  
return smoothstep(-1.40, 2.74, field);  
}

void main() {  
float scale = clamp(uSize.x, 0.76 * uSize.y, uSize.y);  
vec2 span = vec2(max(uSize.x, 1.54 * scale), uSize.y);  
vec2 home = (aSeed.xy - 0.5) * span * 1.12;  
if (!uAttract) {  
vec2 p = home / scale;  
home *= 1.02 + 0.5 * dot(p, p) / (1.0 + dot(p, p));  
}  
vec2 uv = home / scale;  
float z = aSeed.z * 2.0 - 1.0;  
float phase = aSeed.w * TAU;  
float t = uWave.x;  
vec2 drift = sin(uv.yx * 6.2 + vec2(t, -0.88 * t) + sin(uv * 4.4 - t * 0.76));  
drift += 0.5 * cos(uv * 10.1 + uv.yx * 5.0 + 1.5 * t);  
home += scale * (0.021 * drift + 0.004 * vec2(sin(t + phase), cos(phase - t)));

vec2 focus = (uCursor - 0.5 * uSize) * (1.0 - z * uDepth * 0.06);  
vec2 delta = home - focus;  
float radius = length(delta);  
vec2 dir = radius > 0.001 ? delta / radius : vec2(1.0, 0.0);  
float angle = atan(dir.y, dir.x);  
float reach = max(1.0, uMagnet);  
float dist, influence, grow;  
if (uAttract) {  
influence = 1.0 - smoothstep(0.82, 1.18, radius / reach);  
float ripple = 0.6 * sin(angle * uWave.z - t) + 0.4 * sin(phase + t * 0.65);  
// Keep some of the original spacing so the dashes gather in a soft band.  
float pull = smoothstep(0.0, 0.35, radius / reach) * uStrength / (uStrength + 9.0);  
float target = uRing + scale * 0.016 * uWave.y * ripple;  
dist = mix(radius, max(0.0, target), influence * pull);  
float offset = (dist - uRing) / (scale * 0.19);  
float band = exp(-offset * offset * (offset < 0.0 ? 2.8 : 1.0));  
grow = mix(uAmbient, 1.0, band);  
} else {  
// The width of the moving front changes more slowly than its local ripples.  
float beat = 0.15 * sin(t * 0.92 + 0.5) + 0.105 * cos(t * 1.83);  
float bend = 0.10 * sin(angle * uWave.z + t * 1.35) + 0.075 * sin(angle * 2.0 - t);  
bend += 0.044 * sin(angle * (uWave.z + 2.0) - 1.76 * t + 0.7);  
float amplitude = min(uWave.y, 1.0) + max(0.0, uWave.y - 1.0) * 0.3;  
float wave = max(0.24, 1.0 + amplitude * (beat + bend * min(uWave.z, 1.0)));  
influence = 1.0 - smoothstep(0.56, 1.14, radius / (reach * wave));  
float push = 0.29 * influence * smoothstep(0.0, 10.0, uStrength);  
dist = radius * (1.0 + push);  
float ring = uRing * wave;  
float width = max(ring, scale * 0.12) * sqrt(10.0 / max(0.5, uStrength));  
float offset = (dist - ring) / width;  
float band = exp(-offset * offset * (offset < 0.0 ? 5.1 : 83.0));  
float base = mix(0.18 + 1.4 * aSeed.z, 1.52, influence);  
grow = mix(min(1.0, uAmbient * base), 0.92, band);  
}

float opacity = 1.0;  
if (uLayer != 0) {  
opacity = uLayer == 1 ? 1.0 - influence : influence;  
if (uLayer == 2) angle += uSpin;  
}  
angle += uCharge * influence * 1.8;  
dir = vec2(cos(angle), sin(angle));  
vec2 world = 0.5 * uSize + focus + dir * dist;  
vec2 away = world - uBurst.xy;  
world += away * uBurst.z * exp(-dot(away, away) / (reach * reach));

// Each press sends a soft wave through the existing field, anchored at the press.  
vec2 displacement = vec2(0.0);  
float lift = 0.0;  
for (int i = 0; i < uRipples.length(); i++) {  
float age = uTime - uRipples[i].z;  
if (age >= 1.2) continue;  
vec2 radial = (world - uRipples[i].xy * uSize) / scale;  
float d = length(radial);  
float front = age * (1.55 - 0.5 * age);  
float crest = 1.0 - smoothstep(0.0, 0.12 + 0.06 * age, abs(d - front));  
float strength = crest * smoothstep(0.0, 0.06, age) * (1.0 - smoothstep(0.18, 1.2, age));  
displacement += radial / max(0.07, d) * strength;  
lift += strength;  
}  
if (lift > 0.0) {  
vec2 push = displacement / (1.0 + 0.4 * lift);  
world += push * (scale * 0.078);  
dir = normalize(dir + push * dot(dir, push) * 3.0);  
grow += (1.16 - grow) * min(lift, 1.0) * 0.85;  
}  
float pulse = 1.0 + uVariance * (0.32 * sin(uTime * uPulse + phase) + 0.5 * (aSeed.w - 0.5));  
float size = uParticle * grow * pulse * max(0.1, 1.0 + z * 0.32 * uDepth);  
size *= smoothstep(0.0, 1.0, uReveal) * (1.0 + uCharge * 0.25 * influence);

vec2 bounds;  
if (uShape < 0.5) {  
bounds = vec2(0.5 + 0.23 * min(lift, 1.0), uAttract ? 0.17 : 0.23) * size;  
} else if (uShape < 1.5) {  
bounds = vec2(0.36 * size);  
} else {  
bounds = vec2(0.34 * size);  
}  
float soft = 1.0 + max(-z, 0.0) * max(0.0, uDepth - 0.25);  
vec2 local = aCorner * (bounds + soft * 1.5 / uPixel);  
world += dir * local.x + vec2(-dir.y, dir.x) * local.y;  
gl_Position = vec4(world.x / uSize.x * 2.0 - 1.0, 1.0 - world.y / uSize.y * 2.0, 0.0, 1.0);  
vLocal = local * uPixel;  
vBounds = bounds * uPixel;  
vSoft = soft;  
if (uColorMode < 0.5) {  
vU = angle / TAU + uHue;  
} else if (uColorMode < 1.5) {  
vU = clamp(dist / max(uRing * 1.45, 1.0), 0.0, 1.0);  
} else if (uColorMode < 2.5) {  
vU = floor(aSeed.w * uStops) / max(uStops - 1.0, 1.0);  
} else {  
vU = flow(uv, uHue * 38.0);  
}  
vAlpha = opacity * min(1.0, size * uPixel * 1.1);  
}`;

const FRAGMENT = `#version 300 es  
precision highp float;  
uniform sampler2D uPalette;  
uniform float uShape;  
uniform float uColorMode;  
uniform float uOpacity;  
in vec2 vLocal;  
in vec2 vBounds;  
in float vU;  
in float vAlpha;  
in float vSoft;  
out vec4 fragColor;

void main() {  
vec2 p = vLocal;  
float d;  
if (uShape < 0.5) {  
float r = vBounds.y;  
d = length(vec2(max(abs(p.x) - max(vBounds.x - r, 0.0), 0.0), p.y)) - r;  
} else if (uShape < 1.5) {  
d = length(p) - vBounds.x;  
} else if (uShape < 2.5) {  
float r = vBounds.x * 0.28;  
vec2 q = abs(p) - (vBounds - r);  
d = length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;  
} else {  
float r = vBounds.x * 1.15;  
vec2 q = vec2(r * 0.5774 - p.x, abs(p.y));  
d = max(dot(q, vec2(0.5, 0.8660254)) - r * 0.5, -q.x - r * 0.5) * 1.2;  
}  
float alpha = clamp(0.5 - d / vSoft, 0.0, 1.0) * vAlpha * uOpacity;  
if (alpha < 0.002) discard;  
float width = float(textureSize(uPalette, 0).x);  
float x = uColorMode < 0.5 ? fract(vU) : (0.5 + vU * (width - 1.0)) / width;  
vec3 color = texture(uPalette, vec2(x, 0.5)).rgb;  
fragColor = vec4(color * alpha, alpha);  
}`;

const clamp = (value, min, max) => Math.min(max, Math.max(min, value));

const parseColor = value => {  
const text = String(value || '').trim();  
const hex = /^#?([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(text);  
if (hex) {  
const full = hex[1].length === 3 ? hex[1].replace(/./g, digit => digit + digit) : hex[1];  
return [0, 2, 4].map(index => parseInt(full.slice(index, index + 2), 16) / 255);  
}  
const rgb = /^rgba?(\s*([\d.]+)[\s,]+([\d.]+)[\s,]+([\d.]+)/i.exec(text);  
if (rgb) return [rgb[1], rgb[2], rgb[3]].map(channel => clamp(parseFloat(channel) / 255, 0, 1));  
return null;  
};

const toLinear = channel => (channel <= 0.04045 ? channel / 12.92 : Math.pow((channel + 0.055) / 1.055, 2.4));  
const toSrgb = channel =>  
channel <= 0.0031308 ? channel * 12.92 : 1.055 * Math.pow(Math.max(channel, 0), 1 / 2.4) - 0.055;

const toOklab = color => {  
const [r, g, b] = color.map(toLinear);  
const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);  
const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);  
const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);  
return [  
0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,  
1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,  
0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s  
];  
};

const fromOklab = ([L, a, b]) => {  
const l = Math.pow(L + 0.3963377774 * a + 0.2158037573 * b, 3);  
const m = Math.pow(L - 0.1055613458 * a - 0.0638541728 * b, 3);  
const s = Math.pow(L - 0.0894841775 * a - 1.291485548 * b, 3);  
return [  
4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,  
-1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,  
-0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s  
].map(channel => clamp(toSrgb(channel), 0, 1));  
};

const buildPalette = (colors, light, mode) => {  
const flow = mode === COLOR_MODES.flow;  
const conic = mode === COLOR_MODES.conic;  
const stops = [];  
colors.forEach(color => {  
const parsed = parseColor(color);  
if (!parsed) return;  
const lab = toOklab(parsed);  
if (light) {  
const hue = (Math.atan2(lab[2], lab[1]) * 180) / Math.PI;  
const warmth = clamp(1 - Math.abs(hue - 85) / 40, 0, 1);  
const ceiling = 0.62 + (flow ? 0.29 : 0.14) * warmth * warmth * (3 - 2 * warmth);  
if (lab[0] > ceiling) {  
const boost = 1 + (lab[0] - ceiling) * 1.6;  
lab[0] = ceiling;  
lab[1] *= boost;  
lab[2] *= boost;  
}  
}  
stops.push(flow ? fromOklab(lab) : lab);  
});  
if (!stops.length) {  
const fallback = light ? [0.1, 0.1, 0.12] : [1, 1, 1];  
stops.

Show more

* * *

**ChatGPT:**

I’ll fix spelling across current and former names, including the ranking bug, and rerun the checks against all 600 records. I’ll leave the other review findings untouched and keep your Antigravity component separate so you can compare versions.

* * *

**ChatGPT:**

The reproduced searches now return matches, and Devgri Chemicals Limited puts the former-name record first. The wider matching also exposed a regression where India alone suggested Indrayani. I’ll tighten that rule before running the full spelling sweep.

* * *

**ChatGPT:**

All 36 tests passed, including checks for missing, extra, replaced and swapped letters. I’m now testing each one-letter omission against the full directory to see whether the intended company stays on the first page among near-twins.

* * *

**ChatGPT:**

The first full-directory sweep found every intended company in the top five. I also caught a false positive when testing two-letter mistakes. Bluepeak Infra pulled in unrelated companies because the matcher treated Infra as India. I’ve tightened that rule and am rerunning the checks.

* * *

**ChatGPT:**

The final audit passed all 20,643 one-letter omissions. The intended record ranked fifth or better for current names and fourth or better for former names. I also verified the fixes in Chromium at phone and laptop widths. I’ll package the spelling-only project and keep the background version in a separate download.

* * *

**ChatGPT:**

The optional version now uses your Antigravity particle field behind the page. I’m checking that taps reach the search controls, that the results stay readable, and that search works with reduced motion or WebGL disabled.

* * *

**ChatGPT:**

**Spelling search is fixed across all 600 companies and 90 former names.**

[Open the updated live preview](https://50d8eb721ce481918b3856ff824eca15--3000--preview.chatgpt.site/)

### 1. Try these misspellings

| Type this | Expected result |
| --- | --- |
| Manthn Logstics | 7 Manthan Logistics companies |
| Everlne Foods | Quillon Agro through its former name |
| Yashodeep Ago | 7 Yashodeep Agro companies |
| Devgri Chemicals Limited | Lotusfield Chemicals ranked first |
| Blue Paek Infra | 3 Bluepeak Infra companies |
| Everline Foods Ptv Ltd | Correct former-name match |

### 2. Test results

| Check | Result |
| --- | --: |
| Automated tests | 38/38 passed |
| Generated spelling variations | 79,482 passed |
| Previously failing variations | 953 → 0 |
| Single-letter omissions across the full directory | 20,643 passed |
| Mobile and laptop browser checks | Passed |

The intended company appeared within the first five results for every tested single-letter omission.

**Remaining spelling limitation:** Queries requiring three or more corrections can still fail. This protects against irrelevant suggestions from nonsense input.

Full test output (/workspace/filesure-spelling-tests.txt) · Mobile screenshot (/workspace/filesure-spelling-phone.png)

### 3. Other issues — left unchanged

Ordered by user impact.

| Priority | Reproduce with | Problem |
| --- | --- | --- |
| High | CIN: U16488TG1997PTC100685 | Pasting a labelled CIN returns no results. |
| High | Manthan Logistics on mobile | Large result cards make comparing identical companies difficult. |
| Medium | Apply filters, open a company, press Back | Filters change behind the open dialog. |
| Medium | Copy a CIN on mobile | The 30px copy button is easy to miss. |

### 4. Your Antigravity background

I adapted your supplied component into a **separate optional version**, preserving the spelling-only project as requested. It covers the full viewport, supports pointer interaction and respects reduced-motion preferences.

Desktop screenshot (/workspace/filesure-antigravity-desktop.png) · Mobile screenshot (/workspace/filesure-antigravity-mobile.png)

### Download

* Spelling-fixed project (/workspace/filesure-spelling.zip)
* Spelling-fixed project with Antigravity background (/workspace/filesure-antigravity.zip)

Both versions retain plain React, JavaScript modules, relative paths and no build step. Nothing has been publicly deployed.

Web preview
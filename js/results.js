import { explain, sorts, PAGE_SIZE } from "./directory.js";
import { icon } from "./controls.js";

const h = React.createElement;
const dates = new Intl.DateTimeFormat("en-GB", { day: "2-digit", month: "short", year: "numeric", timeZone: "UTC" });
const rupees = new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 });
const incorporated = company => dates.format(new Date(company.incorporated));
const capital = company => rupees.format(company.paid_up_capital_inr);

// These icons are visual cues from the name. The CSV has no official sector field.
const symbols = {
  Agro: "leaf", Chemicals: "flask", Electricals: "bolt", Foods: "food",
  Logistics: "truck", Software: "code", Healthcare: "health", Textiles: "layers",
  Trading: "trade", Packaging: "box", Steels: "layers", Infra: "building"
};

function CompanyIcon({ name }) {
  const symbol = symbols[name.split(" ")[1]] || "building";
  return h("span", { className: "sector " + symbol }, icon(symbol, 21));
}

function Status({ value }) {
  const type = { Active: "active", "Strike Off": "off", Amalgamated: "merged", "Under Liquidation": "liquidating" };
  return h("span", { className: "badge " + type[value] }, value);
}

function CIN({ company, copy }) {
  return h("div", { className: "cin" }, h("span", null, company.company_number),
    h("button", {
      title: "Copy CIN", "aria-label": "Copy CIN " + company.company_number,
      onClick: e => { e.stopPropagation(); copy(company.company_number, "CIN copied"); }
    }, icon("copy", 15)));
}

function Reason({ match }) {
  if (!match) return null;
  const warning = match.field === "company_number" && match.kind === "fuzzy";
  return h("div", { className: warning ? "reason warning" : "reason" },
    icon(warning ? "alert" : "search", 13), explain(match));
}

function ResultRow({ hit, open, copy }) {
  const { company, match } = hit;
  const show = () => open(hit);
  return h("tr", { onClick: show },
    h("td", { className: "identity" },
      h("div", { className: "company" },
        h(CompanyIcon, { name: company.name }),
        h("div", { className: "company-text" },
          h("button", { className: "company-link", "aria-haspopup": "dialog",
            "aria-label": "View " + company.name + ", " + company.company_number }, company.name),
          h(CIN, { company, copy }),
          company.old_name && h("div", { className: "former" }, "Formerly ", h("span", null, company.old_name)),
          h(Reason, { match })))),
    h("td", { className: "state" }, company.state),
    h("td", { className: "status" }, h(Status, { value: company.status })),
    h("td", { className: "date" }, h("span", { className: "mobile-label" }, "Incorporated"),
      h("time", { dateTime: company.incorporated }, incorporated(company))),
    h("td", { className: "capital" }, h("span", { className: "mobile-label" }, "Paid-up capital"), capital(company)),
    h("td", { className: "chevron", "aria-hidden": true }, icon("right", 18)));
}

function Pagination({ results, changePage }) {
  const { count, view: { page }, pages } = results;
  if (pages < 2) return null;
  const first = (page - 1) * PAGE_SIZE + 1;
  const last = Math.min(count, first + PAGE_SIZE - 1);
  return h("nav", { className: "pagination", "aria-label": "Pagination" },
    h("span", null, first + "–" + last + " of " + count),
    h("div", null,
      h("button", { className: "outlined prev", "aria-label": "Previous page",
        onClick: () => changePage(page - 1), disabled: page <= 1 }, icon("right")),
      "Page " + page + " of " + pages,
      h("button", { className: "outlined", "aria-label": "Next page",
        onClick: () => changePage(page + 1), disabled: page >= pages }, icon("right"))));
}

export function Results({ results, update, open, copy, changePage }) {
  const { hits, count, view, searching, filtered } = results;
  const title = searching ? "Search results" : filtered ? "Filtered companies" : "All companies";
  return h(React.Fragment, null,
    h("div", { className: "results-bar" },
      h("h2", null, title, h("span", { className: "count" }, count)),
      h("label", { className: "sort" }, icon("sort", 17),
        h("select", { "aria-label": "Sort by", value: view.sort || (searching ? "" : "name"),
          onChange: e => update({ sort: e.target.value }) },
          searching && h("option", { value: "" }, "Relevance"),
          Object.entries(sorts).map(([key, label]) => h("option", { key, value: key }, label))),
        icon("down", 16))),
    h("div", { className: "table-wrap" },
      h("table", { "aria-label": title },
        h("thead", null, h("tr", null, ["Company & CIN", "State", "Status", "Incorporated", "Paid-up capital", ""].map(
          (name, i) => h("th", { scope: "col", key: i, "aria-hidden": !name }, name)))),
        h("tbody", null, hits.map(hit => h(ResultRow, { key: hit.company.company_number, hit, open, copy })))),
      h(Pagination, { results, changePage })));
}

export function CompanyDetails({ hit, copy }) {
  const { company, match } = hit;
  const details = [
    ["CIN", company.company_number], ["Former name", company.old_name],
    ["State", company.state], ["Status", company.status],
    ["Incorporated", incorporated(company)], ["Paid-up capital", capital(company)]
  ].filter(([, value]) => value);
  const text = [company.name, ...details.map(([key, value]) => key + ": " + value)].join("\n");

  return h("div", { className: "details" },
    h(CompanyIcon, { name: company.name }),
    h("h2", { id: "dialog-title" }, company.name),
    h(Reason, { match }),
    h("dl", null, details.map(([key, value]) => h("div", { key },
      h("dt", null, key), h("dd", null, key === "Status" ? h(Status, { value }) : value)))),
    h("button", { className: "primary", onClick: () => copy(text, "Company details copied") },
      icon("copy"), "Copy details"));
}

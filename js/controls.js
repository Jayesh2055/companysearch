import { MAX_QUERY, MIN_NAME, MIN_FRAGMENT } from "./search.js";
import SplitText from "./SplitText.js";
import SplitFlapText from "./SplitFlapText.js";
import TextType from "./TextType.js";

const h = React.createElement;
const placeholder = "Find it in a blink.";
export const examples = ["Manthan Logistics", "Everline Foods", "U16488TG1997PTC100685"];

export function icon(id, size = 18) {
  return h("svg", { width: size, height: size, className: "icon icon-" + id, "aria-hidden": true },
    h("use", { href: "./assets/icons.svg#" + id }));
}

function ThemeToggle() {
  const root = document.documentElement;
  const [theme, setTheme] = React.useState(root.dataset.theme);
  const next = theme === "light" ? "dark" : "light";
  const label = "Switch to " + next + " mode";

  React.useEffect(() => {
    const system = matchMedia("(prefers-color-scheme: dark)");
    function followSystem() {
      if (!root.dataset.preference) setTheme(system.matches ? "dark" : "light");
    }
    followSystem();
    system.addEventListener("change", followSystem);
    return () => system.removeEventListener("change", followSystem);
  }, [root]);

  React.useLayoutEffect(() => {
    root.dataset.theme = theme;
    document.querySelector('meta[name="theme-color"]').content = getComputedStyle(root).backgroundColor;
  }, [root, theme]);

  function toggle() {
    root.dataset.preference = next;
    setTheme(next);
    try { localStorage.setItem("filesure-theme", next); } catch { /* Keep the choice for this page. */ }
  }

  return h("button", { type: "button", className: "theme-toggle", title: label, "aria-label": label, onClick: toggle },
    icon(next === "dark" ? "moon" : "sun", 20));
}

export function Header({ onHelp, onShare, tooLong }) {
  return h("header", null,
    h("a", { className: "skip", href: "#results" }, "Skip to results"),
    h("div", { className: "wrap header-inner" },
      h("a", { className: "brand", href: "./", "aria-label": "FileSure home" },
        h("img", { src: "./assets/brand.svg", width: 36, height: 38, alt: "" }), "FileSure"),
      h("div", { className: "actions" },
        h(ThemeToggle),
        h("button", { className: "help", onClick: onHelp, "aria-label": "Search tips" },
          icon("help", 19), h("span", null, "Search tips")),
        h("button", { className: "outlined", onClick: onShare, disabled: tooLong, "aria-label": "Share search" },
          icon("share", 17), h("span", null, "Share search")))));
}

function Filter({ label, value, items, symbol, onChange }) {
  return h("label", { className: "filter" + (value ? " selected" : "") },
    icon(symbol, 20),
    h("select", {
      "aria-label": label, value, disabled: !items,
      onChange: e => onChange(e.target.value)
    }, h("option", { value: "" }, label === "State" ? "All states" : "All statuses"),
    items?.map(item => h("option", { value: item, key: item }, item))),
    icon("down", 17));
}

export function SearchPanel({ directory, view, update, input, submit, clear, firstVisit, filtered }) {
  const tooLong = view.q.length > MAX_QUERY;
  const [focused, setFocused] = React.useState(false);
  return h("section", { className: "hero", "aria-labelledby": "page-title" },
    h("div", { className: "wrap" },
      h("div", { className: "hero-top" },
        h("div", { className: "intro" },
          h(SplitText, { id: "page-title", text: "Company search" }),
          h("p", null, directory
            ? h(SplitFlapText, {
              text: `Explore ${directory.prepared.length} sample companies across ${directory.states.length} states.`
            })
            : "Find Indian companies by name or CIN.")),
        h("img", { className: "skyline", src: "./assets/mumbai.svg", alt: "" })),
      h("form", { className: "search-panel", role: "search", onSubmit: submit },
        h("div", { className: "query" + (tooLong ? " invalid" : "") },
          icon("search", 23),
          h("div", { className: "query-field" },
            h("input", {
              type: "search", placeholder,
              "aria-label": "Company name, former name or CIN", "aria-controls": "results",
              "aria-invalid": tooLong, "aria-describedby": tooLong ? "long-hint" : undefined,
              ref: input, autoComplete: "off", spellCheck: false, value: view.q,
              onFocus: () => setFocused(true), onBlur: () => setFocused(false),
              enterKeyHint: "search", onChange: e => update({ q: e.target.value, sort: "" }, true),
              onKeyDown: e => {
                if (e.key === "Escape" && !e.nativeEvent.isComposing) {
                  e.preventDefault();
                  clear();
                }
              }
            }),
            !view.q && !focused && h(TextType, { text: placeholder })),
          view.q
            ? h("button", { type: "button", className: "erase", "aria-label": "Clear search", onClick: clear }, icon("close", 19))
            : h("kbd", { "aria-hidden": true }, "/")),
        h(Filter, { label: "State", symbol: "map", value: view.state,
          items: directory?.states, onChange: state => update({ state }) }),
        h(Filter, { label: "Status", symbol: "status", value: view.status,
          items: directory?.statuses, onChange: status => update({ status }) }),
        h("button", { className: "primary search-button", type: "submit", "aria-label": "Search", disabled: !directory },
          "Search", icon("arrow", 19), icon("search", 21))),
      tooLong && h("p", { className: "long-hint", id: "long-hint" },
        view.q.length.toLocaleString("en-IN") + " characters entered. The limit is " + MAX_QUERY + "."),
      firstVisit && h("div", { className: "examples" }, h("span", null, "Try"),
        examples.map(q => h("button", { key: q, onClick: () => update({ q, sort: "" }) }, q, icon("up-right", 14)))),
      filtered && !tooLong && h("div", { className: "active-filters" },
        h("button", { onClick: () => update({ state: "", status: "" }) }, icon("close", 15), "Clear filters"))));
}

export function Notice({ symbol, title, message, action, onAction, busy = false }) {
  return h("div", { className: "notice" },
    h("div", { className: "notice-icon" }, icon(symbol, 30)),
    h("h2", null, title),
    h("p", null, message),
    action && h("button", { className: "primary", onClick: onAction, disabled: busy }, action));
}

export function EmptyResults({ results, clear, resetFilters, edit }) {
  const { issue, view, unfiltered } = results;
  const problems = {
    long: ["Search is too long", "Shorten your search to " + MAX_QUERY + " characters or fewer. Try the distinctive part of the name or the CIN."],
    shortName: ["Keep typing", "Enter at least " + MIN_NAME + " characters from a company name."],
    shortNumber: ["Enter more of the CIN", "Use at least " + MIN_FRAGMENT + " characters, including two digits."],
    invalid: ["Enter a name or CIN", "Include letters or digits in your search."]
  };
  if (issue) {
    const [title, message] = problems[issue];
    return h(Notice, { symbol: issue === "long" ? "alert" : "search", title, message,
      action: issue === "long" ? "Edit search" : null, onAction: edit });
  }
  if (unfiltered) {
    const text = unfiltered === 1 ? "1 company matches" : unfiltered + " companies match";
    return h(Notice, { symbol: "filter", title: "Your filters hide all matches",
      message: text + " your search without the state and status filters.",
      action: "Clear filters", onAction: resetFilters });
  }
  return h(Notice, { symbol: "search", title: "No companies found",
    message: "No matches for “" + view.q.trim() + "”. Check the spelling, try fewer words or enter the last six digits of the CIN.",
    action: "Clear search", onAction: clear });
}

export function SearchTips({ choose }) {
  return h("div", { className: "tips" },
    h("h2", { id: "dialog-title" }, "Search tips"),
    h("p", null, "Search by a current or former name, or a Corporate Identification Number (CIN)."),
    h("ul", null,
      h("li", null, "Start with at least three letters. Try “Manthan Logistics” without the legal ending."),
      h("li", null, "A former name like “Everline Foods” brings up the current company."),
      h("li", null, "For a partial CIN, use at least four characters including two digits. Check a possible match against the full CIN.")),
    h("p", null, "Press ", h("kbd", null, "/"), " to focus search and ", h("kbd", null, "Esc"), " to clear it."),
    h("button", { className: "primary", onClick: () => choose(examples[0]) }, "Try Manthan Logistics"));
}

import { loadDirectory } from "./data.js";
import { getResults, readView, viewURL } from "./directory.js";
import { MAX_QUERY } from "./search.js";
import { Header, SearchPanel, Notice, EmptyResults, SearchTips, icon } from "./controls.js";
import { Results, CompanyDetails } from "./results.js";

const { createElement: h, useEffect, useMemo, useRef, useState } = React;

function useDirectory() {
  const [directory, setDirectory] = useState(null);
  const [error, setError] = useState(false);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 15000);
    let current = true;
    loadDirectory(controller.signal)
      .then(data => { if (current) setDirectory(data); })
      .catch(() => { if (current) setError(true); })
      .finally(() => clearTimeout(timer));
    return () => {
      current = false;
      controller.abort();
      clearTimeout(timer);
    };
  }, [attempt]);
  return { directory, error, retry() { setError(false); setAttempt(attempt + 1); } };
}

function useSearchView(directory) {
  const [params, setParams] = useState(() => readView(new URL(location.href)));
  const typing = useRef(false);
  const results = useMemo(() => directory && getResults(directory, params), [directory, params]);
  const view = results?.view || params;

  useEffect(() => {
    function restore() {
      typing.current = false;
      setParams(readView(new URL(location.href)));
    }
    window.addEventListener("popstate", restore);
    return () => window.removeEventListener("popstate", restore);
  }, []);

  // Resolve unknown filters and out-of-range pages from pasted links.
  useEffect(() => {
    if (!results) return;
    const url = viewURL(location.href, view);
    if (url.href !== location.href) history.replaceState(null, "", url);
  }, [results, view]);

  function update(patch, isTyping = false) {
    const next = { ...view, page: 1, ...patch };
    const url = viewURL(location.href, next);
    if (url.href !== location.href) {
      // A burst of typing creates one history entry, not one per character.
      if (isTyping && typing.current) history.replaceState(null, "", url);
      else history.pushState(null, "", url);
    }
    typing.current = isTyping;
    setParams(next);
  }
  return { view, results, update };
}

function Dialog({ children, close }) {
  const ref = useRef(null);
  React.useLayoutEffect(() => {
    const dialog = ref.current;
    dialog.showModal();
    return () => dialog.close();
  }, []);
  return h("dialog", { ref, "aria-labelledby": "dialog-title", onCancel: close,
    onClick: e => { if (e.target === ref.current) close(); } },
    h("div", { className: "modal" },
      h("button", { "aria-label": "Close dialog", className: "close", onClick: close }, icon("close", 22)),
      children));
}

function App() {
  const { directory, error, retry } = useDirectory();
  const { view, results, update } = useSearchView(directory);
  const [modal, setModal] = useState(null);
  const [notice, setNotice] = useState("");
  const copyTimer = useRef(null);
  const input = useRef(null);
  const list = useRef(null);

  useEffect(() => {
    function shortcut(event) {
      if (event.key !== "/" || event.ctrlKey || event.metaKey || event.altKey || modal) return;
      if (event.target.matches("input, select, textarea, [contenteditable]")) return;
      event.preventDefault();
      input.current.focus();
    }
    document.addEventListener("keydown", shortcut);
    return () => document.removeEventListener("keydown", shortcut);
  }, [modal]);

  async function copy(text, confirmation) {
    try {
      await navigator.clipboard.writeText(text);
      setNotice(confirmation);
      clearTimeout(copyTimer.current);
      copyTimer.current = setTimeout(() => setNotice(""), 2100);
    } catch {
      // Clipboard access may be blocked by the browser or an HTTP host.
      setModal({ text });
    }
  }

  function focusResults(scroll) {
    requestAnimationFrame(() => {
      const region = list.current;
      region.focus({ preventScroll: true });
      if (scroll || region.getBoundingClientRect().top > window.innerHeight - 200) {
        region.scrollIntoView({ block: "start" });
      }
    });
  }

  function clear() {
    update({ q: "", sort: "" });
    input.current.focus();
  }

  function submit(event) {
    event.preventDefault();
    if (!view.q.trim() && !view.state && !view.status) return input.current.focus();
    update({ page: 1 });
    focusResults(false);
  }

  let content;
  if (error) {
    content = h(Notice, { symbol: "alert", title: "Couldn’t load the company directory",
      message: "Check your connection and try loading the records again. Your search will stay here.",
      action: "Try again", onAction: retry });
  } else if (!results) {
    content = h(Notice, { symbol: "refresh", title: "Loading company records…", busy: true });
  } else if (!results.count) {
    content = h(EmptyResults, { results, clear,
      edit: () => input.current.focus(),
      resetFilters: () => { update({ state: "", status: "" }); focusResults(false); } });
  } else {
    content = h(Results, { results, update, copy, open: hit => setModal({ hit }),
      changePage: page => { update({ page }); focusResults(true); } });
  }

  const toast = h("div", { role: "status", className: "toast" }, notice && icon("check"), notice);
  return h(React.Fragment, null,
    h(Header, { onHelp: () => setModal({ tips: true }), tooLong: view.q.length > MAX_QUERY,
      onShare: () => copy(location.href, "Search link copied") }),
    h("main", null,
      h(SearchPanel, { directory, view, update, input, submit, clear,
        firstVisit: results && !results.searching && !results.filtered && !results.issue,
        filtered: results?.filtered && (results.count > 0 || !results.unfiltered) }),
      h("div", { className: "sr-only", role: "status", "aria-atomic": true },
        results?.count ? results.count + (results.count === 1 ? " company" : " companies") + ", page " + view.page : ""),
      h("section", { className: "wrap results", ref: list, id: "results", tabIndex: -1,
        "aria-label": "Company results", "aria-live": results?.count ? "off" : "polite" }, content)),
    h("footer", { className: "wrap" }, "FileSure", h("span", null, "Sample data · Fictional companies")),
    !modal && toast,
    modal && h(Dialog, { close: () => setModal(null) },
      modal.tips && h(SearchTips, { choose: q => {
        setModal(null);
        update({ q, state: "", status: "", sort: "" });
        focusResults(false);
      } }),
      modal.hit && h(CompanyDetails, { hit: modal.hit, copy }),
      modal.text && h("div", null, h("h2", { id: "dialog-title" }, "Copy manually"),
        h("p", null, "Automatic copying is unavailable. Select and copy the text below."),
        h("textarea", { readOnly: true, value: modal.text, "aria-label": "Text to copy", onFocus: e => e.target.select() })),
      toast));
}

ReactDOM.createRoot(document.getElementById("root")).render(h(App));

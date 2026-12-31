// Single-line version of the supplied TextType animation for the empty search field.
const { createElement: h, useEffect, useLayoutEffect, useRef, useState } = React;

export default function TextType({ text, typingSpeed = 65, pauseDuration = 4200, deletingSpeed = 35 }) {
  const [shown, setShown] = useState(0);
  const cursor = useRef(null);
  const lastX = useRef(null);

  // Glide between measured positions so narrow letters and spaces move the caret correctly.
  useLayoutEffect(() => {
    const node = cursor.current;
    const x = node.offsetLeft;
    const previous = lastX.current;
    lastX.current = x;
    if (previous === null || x === previous || !node.offsetWidth || !node.animate) return;
    node.animate([{ transform: `translateX(${previous - x}px)` }, { transform: "translateX(0)" }], {
      duration: x > previous ? typingSpeed : deletingSpeed, easing: "ease-out"
    });
  }, [shown, typingSpeed, deletingSpeed]);

  useEffect(() => {
    const motion = matchMedia("(prefers-reduced-motion: reduce), (forced-colors: active)");
    let timer;
    let count = 0;
    let deleting = false;

    function tick() {
      count += deleting ? -1 : 1;
      setShown(count);
      if (count === text.length) {
        deleting = true;
        timer = setTimeout(tick, pauseDuration);
      } else if (count === 0) {
        deleting = false;
        timer = setTimeout(tick, 320);
      } else {
        timer = setTimeout(tick, deleting ? deletingSpeed : typingSpeed);
      }
    }

    function sync() {
      clearTimeout(timer);
      if (motion.matches || document.hidden || !text) {
        setShown(text.length);
        return;
      }
      count = 0;
      deleting = false;
      setShown(0);
      timer = setTimeout(tick, 200);
    }

    sync();
    motion.addEventListener("change", sync);
    document.addEventListener("visibilitychange", sync);
    return () => {
      clearTimeout(timer);
      motion.removeEventListener("change", sync);
      document.removeEventListener("visibilitychange", sync);
    };
  }, [text, typingSpeed, deletingSpeed, pauseDuration]);

  // The input keeps its complete native placeholder and accessible name.
  return h("span", { className: "text-type", "aria-hidden": true },
    text.slice(0, shown),
    h("span", { ref: cursor, className: "text-type__cursor" + (shown === text.length ? " is-blinking" : "") }));
}

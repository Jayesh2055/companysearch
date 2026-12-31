// The supplied SplitText rise effect, using the browser's animation timeline.
const { createElement: h, useEffect, useRef, useState } = React;

export default function SplitText({ tag = "h1", text, delay = 50, duration = 1.25, ...props }) {
  const ref = useRef(null);
  const [motion] = useState(() => matchMedia("(prefers-reduced-motion: reduce)"));
  const [complete, setComplete] = useState(() => motion.matches || !Element.prototype.animate);

  useEffect(() => {
    if (complete) return;
    const element = ref.current;
    let observer;
    let cancelled = false;
    const finish = () => setComplete(true);

    async function reveal() {
      observer?.disconnect();
      await document.fonts?.ready;
      if (cancelled) return;
      if (motion.matches) return finish();

      const letters = element.querySelectorAll(".split-char");
      if (!letters.length) return finish();
      letters.forEach((letter, index) => {
        const animation = letter.animate([
          { opacity: 0, transform: "translateY(40px)" },
          { opacity: 1, transform: "translateY(0)" }
        ], {
          delay: index * delay, duration: duration * 1000,
          easing: "cubic-bezier(.165, .84, .44, 1)", fill: "both"
        });
        if (index === letters.length - 1) animation.onfinish = finish;
      });
    }

    motion.addEventListener("change", finish);
    if ("IntersectionObserver" in window) {
      observer = new IntersectionObserver(([entry]) => {
        if (entry.isIntersecting) reveal();
      }, { threshold: 0.1, rootMargin: "0px 0px -100px" });
      observer.observe(element);
    } else {
      reveal();
    }
    return () => {
      cancelled = true;
      observer?.disconnect();
      motion.removeEventListener("change", finish);
    };
  }, [complete, motion, delay, duration, text]);

  // Keep a single accessible heading during the reveal and restore normal text afterwards.
  if (complete) return h(tag, props, text);
  return h(tag, { ...props, ref, "aria-label": text },
    h("span", { className: "split-parent", "aria-hidden": true },
      text.split(/(\s+)/).map((word, i) => !word.trim() ? word :
        h("span", { className: "split-word", key: i },
          Array.from(word, (char, j) => h("span", { className: "split-char", key: j }, char))))));
}

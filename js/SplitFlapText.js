// Single-phrase, minimal version of the supplied split-flap component for local React.
const { createElement: h, useEffect, useState } = React;

function buildSequence(target, flips) {
  // Keep the shuffled glyphs close to the final width in the proportional font.
  let charset = "abcdeghknopqsuvxyz";
  if (/\d/.test(target)) charset = "0123456789";
  else if (/[A-Z]/.test(target)) charset = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";
  else if (/[ilj]/.test(target)) charset = "ilj";
  else if (/[frt]/.test(target)) charset = "frt";
  else if (!/[a-z]/.test(target)) return [target];

  const sequence = Array.from({ length: flips }, () => charset[Math.floor(Math.random() * charset.length)]);
  return [...sequence, target];
}

function panel(side, char) {
  const part = side === "front" || side === "back" ? "flap" : "half";
  const base = "split-flap-text__" + part;
  return h("span", { className: base + " " + base + "--" + side },
    h("span", { className: "split-flap-text__char" }, char));
}

const Tile = React.memo(function Tile({ target, frame }) {
  if (frame === null) return target;
  // The invisible final letter reserves its space throughout the cascade.
  return h("span", { className: "split-flap-text__tile" }, target,
    frame && h(React.Fragment, { key: frame.step },
      panel("top", frame.next), panel("bottom", frame.current),
      panel("front", frame.current), panel("back", frame.next)));
});

export default function SplitFlapText({ text, flipDuration = 0.12, stagger = 0.025, flipsPerChar = 4 }) {
  const [motion] = useState(() => matchMedia("(prefers-reduced-motion: reduce)"));
  const [tiles, setTiles] = useState(() => motion.matches ? null : []);

  useEffect(() => {
    if (motion.matches) return setTiles(null);
    const flipMs = flipDuration * 1000;
    const plans = Array.from(text.matchAll(/\S/g), match => {
      const sequence = buildSequence(match[0], flipsPerChar);
      // Punctuation flips just once, in time with the final letters.
      const delay = (flipsPerChar + 1 - sequence.length) * flipMs;
      return { index: match.index, sequence, start: match.index * stagger * 1000 + delay, step: -1 };
    });
    const frames = [];
    let frameId, startTime;

    function tick(now) {
      if (motion.matches) return setTiles(null);
      startTime ??= now;
      let changed = false;
      let running = false;
      plans.forEach(plan => {
        const { index, sequence, start } = plan;
        const step = Math.min(sequence.length, Math.floor((now - startTime - start) / flipMs));
        if (step < sequence.length) running = true;
        if (step < 0 || step === plan.step) return;
        plan.step = step;
        changed = true;
        frames[index] = step === sequence.length ? null : {
          step, current: sequence[step - 1] || " ", next: sequence[step]
        };
      });
      if (!running) return setTiles(null);
      if (changed) setTiles(frames.slice());
      frameId = requestAnimationFrame(tick);
    }

    frameId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frameId);
  }, [text, motion, flipDuration, stagger, flipsPerChar]);

  if (!tiles) return text;
  return h("span", { className: "split-flap-text" },
    h("span", { className: "sr-only" }, text),
    h("span", { "aria-hidden": true, style: { "--split-flap-flip-duration": flipDuration + "s" } },
      Array.from(text.matchAll(/\S+|\s+/g), match => {
        const word = match[0];
        if (!word.trim()) return word;
        return h("span", { className: "split-flap-text__word", key: match.index },
          Array.from(word, (target, i) => h(Tile, { key: i, target, frame: tiles[match.index + i] })));
      })));
}

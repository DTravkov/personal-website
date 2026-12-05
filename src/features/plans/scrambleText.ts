const POOL = "#%@&$*+=/<>01";

/**
 * Types `text` out of random glyphs, settling letters left to right.
 * Calls `render` on every frame and returns a function that cancels it.
 */
export function scrambleText(
  text: string,
  durationMs: number,
  render: (value: string) => void,
): () => void {
  const start = performance.now();
  let frame = 0;

  const step = (now: number) => {
    const progress = Math.min(1, (now - start) / durationMs);
    const settled = Math.floor(progress * text.length);
    let value = "";
    for (let i = 0; i < text.length; i += 1) {
      value +=
        i < settled || text[i] === " "
          ? text[i]
          : POOL[Math.floor(Math.random() * POOL.length)];
    }
    render(progress >= 1 ? text : value);
    if (progress < 1) frame = window.requestAnimationFrame(step);
  };

  frame = window.requestAnimationFrame(step);
  return () => window.cancelAnimationFrame(frame);
}

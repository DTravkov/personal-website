import { hash2D } from "@/shared/ascii/sceneDrawing";
import { TEAR, buildCellNoise, edgeLevel } from "./tearGeometry";
import styles from "./transitions.module.css";

type Theme = "dark" | "light";

type Tear = {
  el: HTMLElement;
  prev: HTMLElement;
  fringe: HTMLCanvasElement;
  fctx: CanvasRenderingContext2D;
  from: Theme;
  /** Displayed progress (eased) and target progress from the scroll position. */
  p: number;
  pt: number;
  forced: boolean;
  done: boolean;
  /** Overlap with the previous section, travel distance, scroll start, own top. */
  O: number;
  T: number;
  s0: number;
  b0: number;
  /** Pinning shifts of the previous and the next section. */
  tA: number;
  tB: number;
  top: number;
  last: number;
  fh: number;
  W: number;
  H: number;
  cols: number;
  rows: number;
  dpr: number;
  nz: Float32Array;
  atlas: HTMLCanvasElement | null;
  band: [number, number] | null;
};

/** Fired on every frame in which a transition may have changed. */
export const TRANSITION_FRAME_EVENT = "section-transition-frame";

let activeTears: Tear[] = [];

/** True while the transition effect is running. */
export function transitionsActive(): boolean {
  return activeTears.length > 0;
}

/**
 * Position of the ragged edge as a viewport fraction measured from the bottom,
 * or null when the section is not mid-transition.
 */
export function getTransitionEdge(el: Element): number | null {
  const tear = activeTears.find((candidate) => candidate.el === el);
  if (!tear || tear.p >= 1) return null;
  return edgeLevel(tear.p);
}

const themeOf = (el: Element): Theme =>
  el.closest<HTMLElement>("[data-theme]")?.dataset.theme === "light"
    ? "light"
    : "dark";

/** Document position of an element ignoring transforms. */
function docTop(el: HTMLElement): number {
  let y = 0;
  for (
    let node: HTMLElement | null = el;
    node;
    node = node.offsetParent as HTMLElement | null
  ) {
    y += node.offsetTop;
  }
  return y;
}

function headerOffset(): number {
  const header = document.querySelector("header");
  const fixed = window.matchMedia("(min-width: 48em)").matches;
  return (fixed && header ? header.offsetHeight : 0) + 16;
}

function monoFont(): string {
  return getComputedStyle(document.documentElement)
    .getPropertyValue("--font-family-mono")
    .trim();
}

/**
 * Each marked section slides up over the last screen of the previous one. The
 * border between them is a ragged edge of glyphs. While it travels, both
 * sections stay pinned, so the edge crosses a still picture. Returns a cleanup
 * function.
 */
export function startSectionTransitions(): () => void {
  const root = document.documentElement;
  const coarse = window.matchMedia("(pointer: coarse)");
  const targets = [
    ...document.querySelectorAll<HTMLElement>("main > [data-tear]"),
  ];
  const tears: Tear[] = [];
  const shifts = new Map<HTMLElement, number>();
  const applied = new Map<HTMLElement, string>();
  const pin = !coarse.matches;

  let scrollRaf = 0;
  let tearRaf = 0;
  let tearLast = 0;
  let lastY = Number.NaN;
  let lastH = 0;
  let resizeTimer = 0;
  let lastWidth = window.innerWidth;
  let lastActive: Tear | null = null;
  let disposed = false;

  const notify = () => window.dispatchEvent(new Event(TRANSITION_FRAME_EVENT));

  for (const el of targets) {
    const prev = el.previousElementSibling;
    if (!(prev instanceof HTMLElement)) continue;

    const fringe = document.createElement("canvas");
    fringe.className = styles.fringe;
    fringe.setAttribute("aria-hidden", "true");
    el.prepend(fringe);
    const fctx = fringe.getContext("2d");
    if (!fctx) {
      fringe.remove();
      continue;
    }

    tears.push({
      el,
      prev,
      fringe,
      fctx,
      from: themeOf(prev),
      p: 0,
      pt: 0,
      forced: false,
      done: false,
      O: 0,
      T: 1,
      s0: 0,
      b0: 0,
      tA: 0,
      tB: 0,
      top: 0,
      last: -1,
      fh: 0,
      W: 0,
      H: 0,
      cols: 0,
      rows: 0,
      dpr: 1,
      nz: new Float32Array(0),
      atlas: null,
      band: null,
    });
  }

  if (!tears.length) return () => undefined;

  const listeners: Array<() => void> = [];
  const listen = <K extends keyof WindowEventMap>(
    target: Window,
    type: K,
    handler: (event: WindowEventMap[K]) => void,
    options?: AddEventListenerOptions,
  ) => {
    target.addEventListener(type, handler, options);
    listeners.push(() => target.removeEventListener(type, handler));
  };

  /** Writes the fringe and the clip path of one transition. */
  function apply(t: Tear) {
    const { el, fctx } = t;

    if (t.p >= 1) {
      if (!t.done) {
        el.style.clipPath = "none";
        t.fringe.width = 0;
        t.fringe.height = 0;
        t.band = null;
        t.done = true;
        t.last = 1;
      }
      return;
    }
    if (t.done) t.done = false;

    const live = t.p > 0.001;
    if (live && !t.fringe.width) {
      t.fringe.width = Math.round(t.W * t.dpr);
      t.fringe.height = Math.round(t.fh * t.dpr);
      fctx.setTransform(t.dpr, 0, 0, t.dpr, 0, 0);
      t.band = null;
      t.last = -1;
    } else if (!live && t.fringe.width) {
      t.fringe.width = 0;
      t.fringe.height = 0;
      t.band = null;
    }

    const q = Math.round(t.p * 600) / 600;
    const top = t.top;
    const key = q + top * 1e-4;
    if (key === t.last) return;
    t.last = key;

    const vh = window.innerHeight;
    const { W, H } = t;
    const { cw, ch, amp } = TEAR;
    const e = edgeLevel(q);
    // Rows of the ragged band: everything above is closed, below is open.
    const yTop = vh * (1 - (e + amp)) - top;
    const yBot = vh * (1 - (e - amp)) - top;
    const r0 = Math.max(0, Math.floor(yTop / ch));
    const r1 = Math.min(
      Math.ceil(H / ch),
      Math.ceil(yBot / ch) + Math.ceil(TEAR.depth),
    );
    const cols = Math.ceil(W / cw);

    let d = "";
    const full = Math.max(0, r1 * ch);
    if (full < H) d += `M0 ${full}H${W}V${H}H0Z`;

    if (live && t.band) fctx.clearRect(0, t.band[0], W, t.band[1] - t.band[0]);
    t.band = [r0 * ch, r1 * ch + ch];

    const atlas = t.atlas;
    const k = vh / ch;
    for (let y = r0; y < r1; y += 1) {
      let run = -1;
      const f = 1 - (top + (y + 0.5) * ch) / vh;
      const inRows = y < t.rows;
      for (let x = 0; x <= cols; x += 1) {
        // Depth under the edge in rows: below zero means still closed.
        const depth =
          x < cols
            ? (e + (inRows && x < t.cols ? t.nz[y * t.cols + x] : 0) - f) * k
            : -1;
        const on = depth > 0;
        if (on && run < 0) run = x;
        if (!on && run >= 0) {
          d += `M${run * cw} ${y * ch}H${x * cw}V${(y + 1) * ch}H${run * cw}Z`;
          run = -1;
        }
        // Fringe: dense glyphs of the old theme at the edge, sparser deeper.
        if (live && on && atlas && depth < TEAR.depth) {
          const h = hash2D(y, x);
          const glyph =
            depth < 0.8
              ? Math.floor(h * 6)
              : depth < 1.6
                ? 6 + Math.floor(h * 2)
                : depth < 2.4
                  ? 8 + Math.floor(h * 2)
                  : 10;
          if (depth > 2.4 && h > 0.6) continue;
          const red = depth < 0.8 && hash2D(x, y) < 0.22 ? 1 : 0;
          fctx.drawImage(
            atlas,
            glyph * cw * t.dpr,
            red * ch * t.dpr,
            cw * t.dpr,
            ch * t.dpr,
            x * cw,
            y * ch,
            cw,
            ch,
          );
        }
      }
    }
    el.style.clipPath = d ? `path(evenodd, '${d}')` : "inset(0 0 100% 0)";
  }

  function layout() {
    const vh = window.innerHeight;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const font = monoFont();

    for (const t of tears) {
      t.T = Math.round(vh * TEAR.travel);
      t.O = Math.min(vh, t.prev.offsetHeight);
      t.el.style.marginTop = `${-Math.max(0, t.O - t.T)}px`;
      t.s0 = docTop(t.prev) + t.prev.offsetHeight - vh;
      t.b0 = docTop(t.el);
      t.fh = Math.min(t.el.offsetHeight, t.O + t.T);
      t.fringe.style.height = `${t.fh}px`;
      // The canvas only exists while a transition is running; it can be large.
      t.fringe.width = 0;
      t.fringe.height = 0;

      // Glyph atlas: old-theme glyphs on row 0, red glyphs on row 1.
      const atlas = t.atlas ?? (t.atlas = document.createElement("canvas"));
      const actx = atlas.getContext("2d");
      if (!actx) throw new Error("Canvas2D is unavailable");
      t.dpr = dpr;
      atlas.width = Math.round(TEAR.fringe.length * TEAR.cw * dpr);
      atlas.height = Math.round(2 * TEAR.ch * dpr);
      actx.setTransform(dpr, 0, 0, dpr, 0, 0);
      actx.font = `500 13px ${font}`;
      actx.textBaseline = "top";
      [t.from === "light" ? "#ededed" : "#0b0b0c", "#e84e53"].forEach(
        (color, row) => {
          actx.fillStyle = color;
          [...TEAR.fringe].forEach((glyph, i) => {
            actx.fillText(glyph, i * TEAR.cw + 2, row * TEAR.ch + 2);
          });
        },
      );

      t.W = t.el.clientWidth;
      t.H = t.el.offsetHeight;
      t.band = null;
      t.cols = Math.ceil(t.W / TEAR.cw);
      t.rows = Math.ceil(t.H / TEAR.ch);
      t.nz = buildCellNoise(t.cols, t.rows);
      t.last = -1;
      t.done = false;
    }
  }

  function update() {
    const y = window.scrollY;
    for (const t of tears) {
      const scrolled = Math.min(t.T, Math.max(0, y - t.s0));
      let natural = scrolled / t.T;
      if (natural > 0.995) natural = 1;
      // Forced open only while focus stays inside the section.
      if (t.forced && !t.el.contains(document.activeElement)) t.forced = false;
      t.pt = t.forced ? 1 : natural;
      t.tA = pin ? scrolled : 0;
      t.tB = pin ? scrolled - t.T : 0;
      t.top = t.b0 + t.tB - y;
    }

    // A section's shift is the sum of its entry pin (up) and exit pin (down).
    shifts.clear();
    for (const t of tears) {
      shifts.set(t.prev, (shifts.get(t.prev) ?? 0) + t.tA);
      shifts.set(t.el, (shifts.get(t.el) ?? 0) + t.tB);
    }
    for (const [el, value] of shifts) {
      const transform = value ? `translate3d(0, ${value}px, 0)` : "";
      if (applied.get(el) !== transform) {
        el.style.transform = transform;
        applied.set(el, transform);
      }
    }

    if (!tearRaf) {
      tearLast = performance.now();
      tearRaf = window.requestAnimationFrame(follow);
    }
    notify();
  }

  function follow(now: number) {
    tearRaf = 0;
    if (disposed) return;
    const dt = Math.min(0.05, (now - tearLast) / 1000);
    tearLast = now;
    let again = false;

    // Only the transition in the current scroll zone eases; the rest snap to
    // their target, so two transitions never overlap during fast scrolling.
    const y = window.scrollY;
    const zone = tears.find((t) => y >= t.s0 - 2 && y <= t.s0 + t.T + 2);
    if (zone) lastActive = zone;

    for (const t of tears) {
      if (t !== lastActive && !t.forced) {
        t.p = t.pt;
      } else {
        t.p += (t.pt - t.p) * (1 - Math.exp(-dt / TEAR.follow));
        // The frame is pinned at once, so the edge must not trail far behind.
        if (t.pt - t.p > TEAR.lag) t.p = t.pt - TEAR.lag;
        else if (t.p - t.pt > TEAR.lag) t.p = t.pt + TEAR.lag;
      }
      if (Math.abs(t.pt - t.p) < 0.002) t.p = t.pt;
      else again = true;
      apply(t);
    }

    notify();
    if (again) tearRaf = window.requestAnimationFrame(follow);
  }

  const scrollTick = (force?: boolean) => {
    scrollRaf = 0;
    if (
      force !== true &&
      window.scrollY === lastY &&
      window.innerHeight === lastH
    ) {
      return;
    }
    lastY = window.scrollY;
    lastH = window.innerHeight;
    update();
  };

  function jump(target: HTMLElement, behavior?: ScrollBehavior) {
    let y = docTop(target) - headerOffset();
    const t = tears.find((q) => q.el === target || q.el.contains(target));
    if (t) y = Math.max(y, t.s0 + t.T);
    window.scrollTo({ top: Math.max(0, y), behavior: behavior ?? "smooth" });
  }

  const relayout = () => {
    window.clearTimeout(resizeTimer);
    resizeTimer = window.setTimeout(() => {
      layout();
      scrollTick(true);
    }, 150);
  };

  // Section focus opens its transition so focus never hides under the edge.
  for (const t of tears) {
    const onFocusIn = () => {
      t.forced = true;
      t.pt = 1;
      t.p = 1;
      apply(t);
    };
    const onFocusOut = (event: FocusEvent) => {
      if (!t.el.contains(event.relatedTarget as Node | null)) {
        t.forced = false;
        scrollTick(true);
      }
    };
    t.el.addEventListener("focusin", onFocusIn);
    t.el.addEventListener("focusout", onFocusOut);
    listeners.push(() => {
      t.el.removeEventListener("focusin", onFocusIn);
      t.el.removeEventListener("focusout", onFocusOut);
    });
  }

  root.dataset.tears = "";
  try {
    layout();
  } catch (error) {
    console.warn("Section transitions are disabled", error);
    cleanup();
    return () => undefined;
  }

  activeTears = tears;
  listen(
    window,
    "scroll",
    () => {
      if (!scrollRaf)
        scrollRaf = window.requestAnimationFrame(() => scrollTick());
    },
    { passive: true },
  );
  listen(window, "resize", () => {
    // Mobile browser bars change the height only; relayout on width changes.
    if (coarse.matches && window.innerWidth === lastWidth) return;
    lastWidth = window.innerWidth;
    relayout();
    window.cancelAnimationFrame(scrollRaf);
    scrollRaf = window.requestAnimationFrame(() => scrollTick(true));
  });

  const resizeObserver = new ResizeObserver(relayout);
  document
    .querySelectorAll("main > *")
    .forEach((section) => resizeObserver.observe(section));

  void document.fonts?.ready.then(() => {
    if (!disposed) relayout();
  });

  // Anchors lead where the transition has finished: the browser would measure
  // the target against the shifted frame.
  const onAnchorClick = (event: MouseEvent) => {
    if (
      event.defaultPrevented ||
      event.button !== 0 ||
      event.metaKey ||
      event.ctrlKey ||
      event.shiftKey ||
      event.altKey
    ) {
      return;
    }
    const link = (event.target as Element | null)?.closest?.('a[href^="#"]');
    if (!link) return;
    const id = decodeURIComponent(link.getAttribute("href")?.slice(1) ?? "");
    const target = id && id !== "main" ? document.getElementById(id) : null;
    if (!target) return;

    event.preventDefault();
    jump(target);
    history.pushState(null, "", `#${id}`);
    const heading = target.matches("h1, h2, h3")
      ? target
      : (target.querySelector("h1, h2, h3") ?? target);
    if (!heading.hasAttribute("tabindex")) {
      heading.setAttribute("tabindex", "-1");
    }
    jumpedHeadings.add(heading);
    (heading as HTMLElement).focus({ preventScroll: true });
  };
  const jumpedHeadings = new WeakSet<Element>();
  document.addEventListener("click", onAnchorClick);
  listeners.push(() => document.removeEventListener("click", onAnchorClick));

  // Tab: the browser scrolls to the focus using the current shift, but the
  // shift changes after scrolling. Re-check one frame later and nudge.
  const onFocusIn = (event: FocusEvent) => {
    const el = event.target;
    if (
      !(el instanceof HTMLElement) ||
      el.closest("dialog") ||
      el === document.querySelector("main") ||
      !el.matches(":focus-visible")
    ) {
      return;
    }
    if (jumpedHeadings.has(el)) {
      jumpedHeadings.delete(el);
      return;
    }
    if (el.getBoundingClientRect().height > window.innerHeight * 0.8) return;

    let attempts = 0;
    const fix = () => {
      if (disposed) return;
      scrollTick(true);
      const rect = el.getBoundingClientRect();
      const top = headerOffset();
      const menu = [
        ...document.querySelectorAll<HTMLElement>(
          'button[aria-controls="menu-sheet"]',
        ),
      ].find((button) => button.getClientRects().length > 0 && button !== el);
      const bottom = menu
        ? Math.min(window.innerHeight, menu.getBoundingClientRect().top - 8)
        : window.innerHeight;

      // The last screen of the previous section sits under the edge. Decide
      // by geometry: elementFromPoint sees through hidden elements.
      const under = tears.find((t) => {
        if (t.p <= 0.001 || !t.prev.contains(el)) return false;
        const edge = t.done
          ? t.el.getBoundingClientRect().top
          : window.innerHeight * (1 - edgeLevel(t.p) - TEAR.amp);
        return rect.bottom > edge;
      });
      if (
        (!under && rect.top >= top && rect.bottom <= bottom) ||
        attempts > 3
      ) {
        return;
      }
      attempts += 1;

      if (under) {
        window.scrollTo({
          top: Math.min(window.scrollY, under.s0),
          behavior: "instant",
        });
      } else {
        window.scrollTo({
          top:
            window.scrollY + (rect.top + rect.height / 2 - (top + bottom) / 2),
          behavior: "instant",
        });
      }
      scrollTick(true);
      for (const t of tears) {
        t.p = t.pt;
        apply(t);
      }
      window.requestAnimationFrame(fix);
    };
    window.requestAnimationFrame(() => window.requestAnimationFrame(fix));
  };
  document.addEventListener("focusin", onFocusIn);
  listeners.push(() => document.removeEventListener("focusin", onFocusIn));

  scrollTick(true);
  // Opening mid-page: transitions already passed are open without animating.
  for (const t of tears) {
    t.p = t.pt;
    apply(t);
  }
  if (window.location.hash) {
    let id = window.location.hash.slice(1);
    try {
      id = decodeURIComponent(id);
    } catch {
      // A malformed anchor is looked up as written.
    }
    const target = document.getElementById(id);
    if (target) jump(target, "instant");
  }

  function cleanup() {
    disposed = true;
    listeners.forEach((remove) => remove());
    listeners.length = 0;
    window.clearTimeout(resizeTimer);
    if (scrollRaf) window.cancelAnimationFrame(scrollRaf);
    if (tearRaf) window.cancelAnimationFrame(tearRaf);
    for (const t of tears) {
      t.el.style.marginTop = "";
      t.el.style.transform = "";
      t.el.style.clipPath = "";
      t.prev.style.transform = "";
      t.fringe.remove();
    }
    delete root.dataset.tears;
    activeTears = [];
    notify();
  }

  return () => {
    resizeObserver.disconnect();
    cleanup();
  };
}

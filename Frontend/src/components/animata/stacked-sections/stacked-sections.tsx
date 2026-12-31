/*
 * Adapted from Animata Stacked Sections (MIT — https://animata.design/docs/scroll/stacked-sections).
 * Hardened with normalized clamped depth scaling, sticky header offset, batched DOM read/write,
 * live reduced-motion normal flow, tall-card safety, and React 19 StrictMode cleanup.
 */
import * as React from "react";
import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";
import { usePrefersReducedMotion } from "@/hooks/use-prefers-reduced-motion";
import "./stacked-sections.css";

const cn = (...inputs: ClassValue[]) => twMerge(clsx(inputs));
const clamp = (value: number, min: number, max: number) =>
  Math.min(max, Math.max(min, value));

export type StackedSectionsProps = {
  /** One sticky card pane per direct child. */
  children?: React.ReactNode;
  /** Scale covered panes smoothly as the next card rises into pin. @default true */
  withDramaEffect?: boolean;
  /** Peek strip height per card in pixels (responsive default when omitted). */
  stackOffset?: number;
  /** Sticky top offset in pixels to clear fixed/sticky site headers. @default 74 */
  stickyTopOffset?: number;
  /** Minimum scale for earliest covered card in deck (clamped 0.75–1). @default 0.88 */
  minScale?: number;
  /** Gap class between cards (pass false to disable). @default "gap-3" */
  paneGap?: false | string;
  /** Optional in-flow spacer height after final card (e.g. "120px" or "24vh"). @default "0px" */
  scrollRunway?: string;
  /** Optional callback fired when active pinned step changes (1-based index). */
  onActiveStepChange?: (step: number) => void;
  className?: string;
};

function getScrollParent(node: HTMLElement | null): HTMLElement | null {
  let element = node?.parentElement ?? null;
  while (
    element &&
    element !== document.body &&
    element !== document.documentElement
  ) {
    const overflowY = getComputedStyle(element).overflowY;
    if (overflowY === "auto" || overflowY === "scroll") {
      return element;
    }
    element = element.parentElement;
  }
  return null;
}

function useResponsiveOffset(override?: number) {
  const compute = React.useCallback(() => {
    if (typeof override === "number" && Number.isFinite(override) && override >= 0) {
      return override;
    }
    if (typeof window === "undefined") return 38;
    if (window.innerWidth <= 640) return 18;
    if (window.innerWidth <= 1024) return 28;
    return 38;
  }, [override]);

  const [offset, setOffset] = React.useState(compute);
  const [shortViewport, setShortViewport] = React.useState(
    () => typeof window !== "undefined" && window.innerHeight < 520,
  );

  React.useEffect(() => {
    const sync = () => {
      setOffset(compute());
      setShortViewport(window.innerHeight < 520);
    };
    sync();
    window.addEventListener("resize", sync, { passive: true });
    return () => window.removeEventListener("resize", sync);
  }, [compute]);

  return { offset, shortViewport };
}

export default function StackedSections({
  children,
  withDramaEffect = true,
  stackOffset,
  stickyTopOffset = 74,
  minScale = 0.88,
  paneGap = "gap-3",
  scrollRunway = "0px",
  onActiveStepChange,
  className,
}: StackedSectionsProps) {
  const prefersReduced = usePrefersReducedMotion();
  const { offset: resolvedOffset, shortViewport } = useResponsiveOffset(stackOffset);
  const safeStickyTop = Number.isFinite(stickyTopOffset)
    ? Math.max(0, stickyTopOffset)
    : 0;
  const safeMinScale = Number.isFinite(minScale) ? clamp(minScale, 0.75, 1) : 0.88;
  const isStatic = prefersReduced || shortViewport;

  const deckRef = React.useRef<HTMLDivElement>(null);
  const cardRefs = React.useRef<(HTMLDivElement | null)[]>([]);
  const contentRefs = React.useRef<(HTMLDivElement | null)[]>([]);
  const lastStepRef = React.useRef(1);
  const onStepRef = React.useRef(onActiveStepChange);
  onStepRef.current = onActiveStepChange;

  const items = React.Children.toArray(children);
  const total = items.length;
  cardRefs.current.length = total;
  contentRefs.current.length = total;

  // Normalized clamped depth formula: first card -> minScale, last card -> 1.0 (never <= 0).
  const scaleAtIndex = React.useCallback(
    (index: number) => {
      if (total <= 1) return 1;
      const t = clamp(index / (total - 1), 0, 1);
      return safeMinScale + (1 - safeMinScale) * t;
    },
    [total, safeMinScale],
  );

  React.useEffect(() => {
    if (isStatic || !withDramaEffect || total === 0) return;

    const deck = deckRef.current;
    if (!deck) return;

    const scroller = getScrollParent(deck);
    let frame = 0;

    const update = () => {
      frame = 0;
      const deckRect = deck.getBoundingClientRect();
      const ratio = deck.offsetWidth > 0 ? deckRect.width / deck.offsetWidth : 1;
      if (!Number.isFinite(ratio) || ratio <= 0) return;

      const scrollerTop = scroller
        ? scroller.getBoundingClientRect().top + scroller.clientTop
        : safeStickyTop;
      const viewH = scroller ? scroller.clientHeight : window.innerHeight - safeStickyTop;

      // Batch ALL layout reads before ANY style writes to avoid forced synchronous reflow.
      const measurements = cardRefs.current.map((card, i) => {
        if (!card) return null;
        const rect = card.getBoundingClientRect();
        const top = (rect.top - scrollerTop) / ratio;
        const height = card.offsetHeight > 0 ? card.offsetHeight : 1;
        const pinnedTop = i * resolvedOffset;
        const isTall = height > viewH + 24;
        return { top, height, pinnedTop, isTall };
      });

      let activeStep = 1;

      for (let i = 0; i < total; i++) {
        const card = cardRefs.current[i];
        const content = contentRefs.current[i];
        const m = measurements[i];
        if (!card || !content || !m) continue;

        if (m.top <= m.pinnedTop + 8) {
          activeStep = i + 1;
        }

        // Disable sticky clamping on tall cards so lower content is always reachable.
        if (m.isTall) {
          card.style.position = "relative";
          card.style.top = "auto";
          content.style.transform = "";
          delete content.dataset.stackedCovered;
          continue;
        } else {
          card.style.position = "";
          card.style.top = "";
        }

        const nextM = measurements[i + 1];
        if (!nextM) {
          content.style.transform = "";
          delete content.dataset.stackedCovered;
          continue;
        }

        const endScale = scaleAtIndex(i);
        const covered = nextM.top <= nextM.pinnedTop + 2;

        if (covered) {
          content.dataset.stackedCovered = "";
          content.style.transform = `scale(${endScale.toFixed(4)})`;
          continue;
        }

        delete content.dataset.stackedCovered;
        const offset = nextM.top - nextM.pinnedTop;
        const distance = Math.max(m.height - resolvedOffset, 1);
        const progress = clamp(1 - offset / distance, 0, 1);
        const scale = 1 + (endScale - 1) * progress;
        content.style.transform =
          progress <= 0.002 ? "" : `scale(${scale.toFixed(4)})`;
      }

      if (activeStep !== lastStepRef.current) {
        lastStepRef.current = activeStep;
        onStepRef.current?.(activeStep);
      }
    };

    const onScroll = () => {
      if (!frame) frame = requestAnimationFrame(update);
    };

    update();
    const ro = new ResizeObserver(onScroll);
    ro.observe(deck);
    for (const card of cardRefs.current) {
      if (card) ro.observe(card);
    }

    const scrollTarget: Window | HTMLElement = scroller ?? window;
    scrollTarget.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll, { passive: true });

    return () => {
      scrollTarget.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
      ro.disconnect();
      if (frame) cancelAnimationFrame(frame);
      for (const card of cardRefs.current) {
        if (card) {
          card.style.position = "";
          card.style.top = "";
        }
      }
      for (const content of contentRefs.current) {
        if (content) {
          delete content.dataset.stackedCovered;
          content.style.transform = "";
        }
      }
    };
  }, [total, resolvedOffset, safeStickyTop, withDramaEffect, isStatic, scaleAtIndex]);

  if (total === 0) return null;

  const gapClass = paneGap === false ? undefined : paneGap;
  const safeRunway =
    typeof scrollRunway === "string" && scrollRunway.trim() ? scrollRunway.trim() : "0px";

  return (
    <div
      ref={deckRef}
      data-stacked-deck=""
      data-static={isStatic ? "" : undefined}
      className={cn(gapClass, className)}
      style={
        {
          "--numcards": total,
          "--stacked-top-offset": `${resolvedOffset}px`,
          "--stacked-sticky-top": `${safeStickyTop}px`,
          paddingBottom: isStatic ? 0 : `calc(${total} * ${resolvedOffset}px)`,
        } as React.CSSProperties
      }
    >
      {items.map((child, index) => {
        const key =
          React.isValidElement(child) && child.key != null ? child.key : `pane-${index}`;
        const cardIndex = index + 1;

        return (
          <div
            key={key}
            ref={(el) => {
              cardRefs.current[index] = el;
            }}
            data-stacked-card=""
            style={
              {
                "--index": cardIndex,
                zIndex: cardIndex,
                paddingTop: isStatic
                  ? 0
                  : `calc(${index} * var(--stacked-top-offset))`,
              } as React.CSSProperties
            }
          >
            <div
              ref={(el) => {
                contentRefs.current[index] = el;
              }}
              data-stacked-content=""
              onFocus={(e) => {
                if (isStatic) return;
                const el = e.currentTarget;
                if (el.hasAttribute("data-stacked-covered")) {
                  el.scrollIntoView({ block: "center", behavior: "smooth" });
                }
              }}
            >
              {child}
            </div>
          </div>
        );
      })}
      {!isStatic && safeRunway !== "0px" ? (
        <div
          aria-hidden="true"
          className="w-full shrink-0"
          style={{ height: safeRunway }}
          data-stacked-runway=""
        />
      ) : null}
    </div>
  );
}

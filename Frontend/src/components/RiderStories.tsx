import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  AnimatePresence,
  motion,
  useInView,
  useMotionValue,
  useReducedMotion,
  useSpring,
  useTransform,
} from "motion/react";
import {
  ChevronLeft,
  ChevronRight,
  Layers,
  LayoutGrid,
  Pause,
  Play,
  Star,
} from "lucide-react";
import "./RiderStories.css";

export interface RiderStory {
  id: string;
  name: string;
  role: string;
  text: string;
  avatar: string;
}

const EASE = [0.22, 1, 0.36, 1] as const;
const AUTOPLAY_MS = 4500;
const COOLDOWN_MS = 260;

/* Animata Card Stack depth presets for the 3 visible layers */
const STACK_SLOTS = [
  { scale: 1, rotate: 0, y: "0%", zIndex: 20, opacity: 1 },
  { scale: 0.84, rotate: -1, y: "-5%", zIndex: 5, opacity: 0.96 },
  { scale: 0.72, rotate: 1, y: "-7.5%", zIndex: 0, opacity: 0.86 },
] as const;

function useFinePointer() {
  const [fine, setFine] = useState(false);
  useEffect(() => {
    if (typeof window === "undefined" || !window.matchMedia) return;
    const mq = window.matchMedia("(hover: hover) and (pointer: fine)");
    const sync = () => setFine(mq.matches);
    sync();
    mq.addEventListener?.("change", sync);
    return () => mq.removeEventListener?.("change", sync);
  }, []);
  return fine;
}

function FrontCardTilt({
  enabled,
  children,
}: {
  enabled: boolean;
  children: React.ReactNode;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const px = useMotionValue(0.5);
  const py = useMotionValue(0.5);
  const lift = useMotionValue(0);

  const rotateX = useSpring(useTransform(py, [0, 1], [4, -4]), {
    stiffness: 240,
    damping: 26,
  });
  const rotateY = useSpring(useTransform(px, [0, 1], [-4, 4]), {
    stiffness: 240,
    damping: 26,
  });
  const y = useSpring(lift, { stiffness: 240, damping: 26 });

  const onPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!enabled || (e.pointerType !== "mouse" && e.pointerType !== "pen") || !ref.current) {
      return;
    }
    const rect = ref.current.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    px.set((e.clientX - rect.left) / rect.width);
    py.set((e.clientY - rect.top) / rect.height);
    lift.set(-4);
  };

  const onPointerLeave = () => {
    px.set(0.5);
    py.set(0.5);
    lift.set(0);
  };

  return (
    <motion.div
      ref={ref}
      className="rs-tilt-shell"
      style={enabled ? { rotateX, rotateY, y } : undefined}
      onPointerMove={onPointerMove}
      onPointerLeave={onPointerLeave}
    >
      {children}
    </motion.div>
  );
}

function StoryCardContent({
  story,
  index,
  total,
  isFront,
  reduce,
}: {
  story: RiderStory;
  index: number;
  total: number;
  isFront: boolean;
  reduce: boolean;
}) {
  return (
    <article className="rs-card">
      <div>
        <div className="rs-card-top">
          <div className="rs-stars" aria-label="5 out of 5 stars">
            {[0, 1, 2, 3, 4].map((s) => (
              <motion.span
                key={`${story.id}-star-${s}`}
                className={`rs-star ${isFront && !reduce ? "is-shimmer" : ""}`}
                initial={
                  isFront && !reduce ? { opacity: 0, scale: 0.8 } : false
                }
                animate={{ opacity: 1, scale: 1 }}
                transition={
                  reduce
                    ? { duration: 0 }
                    : { duration: 0.28, delay: isFront ? s * 0.05 : 0, ease: EASE }
                }
              >
                <Star size={14} fill="currentColor" aria-hidden="true" />
              </motion.span>
            ))}
          </div>
          <span className="rs-quote-mark" aria-hidden="true">
            “
          </span>
        </div>

        <p className="rs-quote">“{story.text}”</p>
      </div>

      <div className="rs-person">
        <motion.span
          key={isFront ? `av-active-${story.id}` : `av-${story.id}`}
          className={`rs-avatar ${story.avatar === "SR" ? "is-green" : ""}`}
          initial={isFront && !reduce ? { scale: 0.86, opacity: 0.7 } : false}
          animate={{ scale: 1, opacity: 1 }}
          transition={
            reduce ? { duration: 0 } : { duration: 0.28, ease: EASE }
          }
          aria-hidden="true"
        >
          {story.avatar}
        </motion.span>
        <div className="rs-person-meta">
          <strong>{story.name}</strong>
          <small>{story.role}</small>
        </div>
        <span className="rs-layer-tag" aria-hidden="true">
          {index + 1} / {total}
        </span>
      </div>
    </article>
  );
}

export default function RiderStories({
  items,
}: {
  items: readonly RiderStory[];
}) {
  const reduce = !!useReducedMotion();
  const finePointer = useFinePointer();
  const sectionRef = useRef<HTMLElement>(null);
  const inView = useInView(sectionRef, { amount: 0.2 });
  const headingInView = useInView(sectionRef, { once: true, amount: "some" });

  /* Infinite deck state held locally so parent re-renders never reset it */
  const [deck, setDeck] = useState<RiderStory[]>(() => [...items]);
  const [viewMode, setViewMode] = useState<"stack" | "grid">("stack");
  const [autoplay, setAutoplay] = useState(false);
  const [paused, setPaused] = useState(false);
  const [tabHidden, setTabHidden] = useState(false);
  const [throwDir, setThrowDir] = useState<1 | -1>(1);
  const [exitingFrontId, setExitingFrontId] = useState<string | null>(null);
  const [announcement, setAnnouncement] = useState("");

  const cooldownRef = useRef(0);
  const swipeStartRef = useRef<{ x: number; y: number } | null>(null);
  const swipedRef = useRef(false);

  const indexById = useMemo(
    () => new Map(items.map((item, idx) => [item.id, idx])),
    [items],
  );

  const frontStory = deck[0] ?? items[0];
  const activeIndex = frontStory ? (indexById.get(frontStory.id) ?? 0) : 0;

  const canAdvance = useCallback(() => {
    const now = Date.now();
    if (now - cooldownRef.current < COOLDOWN_MS) return false;
    cooldownRef.current = now;
    return true;
  }, []);

  const announce = useCallback((story: RiderStory, idx: number) => {
    setAnnouncement(
      `Story ${idx + 1} of ${items.length}: ${story.name}, ${story.role}`,
    );
  }, [items.length]);

  const shuffleNext = useCallback(
    (dir: 1 | -1 = 1) => {
      if (deck.length < 2 || !canAdvance()) return;
      const [first, ...rest] = deck;
      const nextDeck = [...rest, first];
      setThrowDir(dir);
      setExitingFrontId(first.id);
      setDeck(nextDeck);
      announce(nextDeck[0], indexById.get(nextDeck[0].id) ?? 0);
    },
    [deck, canAdvance, announce, indexById],
  );

  const shufflePrev = useCallback(() => {
    if (deck.length < 2 || !canAdvance()) return;
    const last = deck[deck.length - 1];
    const nextDeck = [last, ...deck.slice(0, -1)];
    setThrowDir(-1);
    setExitingFrontId(null);
    setDeck(nextDeck);
    announce(last, indexById.get(last.id) ?? 0);
  }, [deck, canAdvance, announce, indexById]);

  const goToIndex = useCallback(
    (targetIdx: number) => {
      if (targetIdx === activeIndex || !canAdvance()) return;
      setThrowDir(targetIdx > activeIndex ? 1 : -1);
      setExitingFrontId(frontStory?.id ?? null);
      const rotated = [
        ...items.slice(targetIdx),
        ...items.slice(0, targetIdx),
      ];
      setDeck(rotated);
      announce(rotated[0], targetIdx);
    },
    [activeIndex, frontStory?.id, items, canAdvance, announce],
  );

  /* Track tab visibility so optional autoplay pauses in background tabs */
  useEffect(() => {
    const onVis = () => setTabHidden(document.hidden);
    onVis();
    document.addEventListener("visibilitychange", onVis);
    return () => document.removeEventListener("visibilitychange", onVis);
  }, []);

  /* Smart optional autoplay (manual by default) */
  useEffect(() => {
    if (
      !autoplay ||
      reduce ||
      paused ||
      tabHidden ||
      !inView ||
      viewMode !== "stack" ||
      items.length < 2
    ) {
      return;
    }
    const id = window.setInterval(() => {
      shuffleNext(1);
    }, AUTOPLAY_MS);
    return () => window.clearInterval(id);
  }, [autoplay, reduce, paused, tabHidden, inView, viewMode, items.length, shuffleNext]);

  /* Disable autoplay cleanly if user enables reduced motion dynamically */
  useEffect(() => {
    if (reduce && autoplay) setAutoplay(false);
  }, [reduce, autoplay]);

  const onFrontKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      shuffleNext(1);
    } else if (e.key === "ArrowRight") {
      e.preventDefault();
      shuffleNext(1);
    } else if (e.key === "ArrowLeft") {
      e.preventDefault();
      shufflePrev();
    }
  };

  const onPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    swipedRef.current = false;
    swipeStartRef.current = { x: e.clientX, y: e.clientY };
  };

  const onPointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    const start = swipeStartRef.current;
    swipeStartRef.current = null;
    if (!start) return;
    const dx = e.clientX - start.x;
    const dy = e.clientY - start.y;
    if (Math.abs(dx) > 48 && Math.abs(dx) > Math.abs(dy) * 1.2) {
      swipedRef.current = true;
      if (dx < 0) shuffleNext(1);
      else shufflePrev();
    }
  };

  const onFrontClick = () => {
    if (swipedRef.current) {
      swipedRef.current = false;
      return;
    }
    shuffleNext(1);
  };

  const visibleCards = deck.slice(0, 3);

  return (
    <section
      ref={sectionRef}
      className="section rider-stories-section"
      aria-labelledby="rider-stories-heading"
    >
      <div className="container">
        {/* Scroll-triggered Editorial Heading */}
        <header className="rs-head">
          <div className="rs-eyebrow-wrap">
            <motion.span
              className="rs-eyebrow-line"
              aria-hidden="true"
              initial={reduce ? false : { scaleX: 0 }}
              animate={headingInView ? { scaleX: 1 } : undefined}
              transition={{ duration: 0.45, ease: EASE }}
            />
            <motion.span
              className="rs-eyebrow-text"
              initial={reduce ? false : { opacity: 0, letterSpacing: "0.06em" }}
              animate={
                headingInView
                  ? { opacity: 1, letterSpacing: "0.14em" }
                  : undefined
              }
              transition={{ duration: 0.5, ease: EASE }}
            >
              Rider stories
            </motion.span>
          </div>

          <div className="rs-title-mask">
            <motion.h2
              id="rider-stories-heading"
              className="rs-title"
              initial={reduce ? false : { opacity: 0, y: 25 }}
              animate={headingInView ? { opacity: 1, y: 0 } : undefined}
              transition={{ duration: 0.6, ease: EASE }}
            >
              Trusted across Hyderabad
            </motion.h2>
          </div>

          <motion.p
            className="rs-subtitle"
            initial={reduce ? false : { opacity: 0, y: 12 }}
            animate={headingInView ? { opacity: 1, y: 0 } : undefined}
            transition={{ duration: 0.5, delay: 0.14, ease: EASE }}
          >
            These fictional rider stories show how a rental fits into a Hyderabad
            day, from the morning metro run to a late shift or a round of
            deliveries.
          </motion.p>
        </header>

        {/* Discreet View Toggle */}
        <div className="rs-toolbar">
          <div
            className="rs-mode-toggle"
            role="group"
            aria-label="Rider stories layout"
          >
            {(
              [
                { id: "stack", label: "Card stack", Icon: Layers },
                { id: "grid", label: "View all stories", Icon: LayoutGrid },
              ] as const
            ).map(({ id, label, Icon }) => {
              const active = viewMode === id;
              return (
                <button
                  key={id}
                  type="button"
                  aria-pressed={active}
                  className={`rs-mode-btn ${active ? "is-active" : ""}`}
                  onClick={() => setViewMode(id)}
                >
                  {active && !reduce && (
                    <motion.span
                      layoutId="rs-mode-pill"
                      className="rs-mode-pill"
                      transition={{ type: "spring", stiffness: 360, damping: 32 }}
                      aria-hidden="true"
                    />
                  )}
                  <Icon size={13} aria-hidden="true" />
                  <span>{label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Single polite live region to prevent duplicated announcements */}
        <div className="rs-sr-only" aria-live="polite" aria-atomic="true">
          {announcement}
        </div>

        <AnimatePresence mode="wait" initial={false}>
          {viewMode === "stack" ? (
            <motion.div
              key="rs-view-stack"
              className="rs-deck-region"
              initial={reduce ? false : { opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={reduce ? undefined : { opacity: 0, y: -8 }}
              transition={{ duration: 0.28, ease: EASE }}
              onMouseEnter={() => setPaused(true)}
              onMouseLeave={() => setPaused(false)}
              onFocus={() => setPaused(true)}
              onBlur={(e) => {
                if (!e.currentTarget.contains(e.relatedTarget as Node | null)) {
                  setPaused(false);
                }
              }}
            >
              <div className="rs-stack-clip">
                <div
                  className="rs-stack-stage"
                  role="region"
                  aria-roledescription="carousel"
                  aria-label="Fictional rider stories"
                >
                  <AnimatePresence mode="sync" initial={false}>
                    {visibleCards
                      .slice()
                      .reverse()
                      .map((story) => {
                        const slotIdx = deck.findIndex((s) => s.id === story.id);
                        const slot = STACK_SLOTS[slotIdx] ?? STACK_SLOTS[2];
                        const isFront = slotIdx === 0;
                        const originalIdx = indexById.get(story.id) ?? 0;

                        return (
                          <motion.div
                            key={story.id}
                            className={`rs-card-slot ${
                              isFront
                                ? "is-front"
                                : slotIdx === 1
                                  ? "is-back-1"
                                  : "is-back-2"
                            }`}
                            role={isFront ? "button" : undefined}
                            tabIndex={isFront ? 0 : -1}
                            aria-hidden={!isFront}
                            aria-label={
                              isFront
                                ? `${story.name}, ${story.role}. Tap or press Enter for next rider story.`
                                : undefined
                            }
                            style={{ zIndex: slot.zIndex }}
                            initial={
                              reduce
                                ? false
                                : {
                                    scale: 0.68,
                                    rotate: 1.5,
                                    y: "-10%",
                                    opacity: 0,
                                  }
                            }
                            animate={{
                              scale: slot.scale,
                              rotate: slot.rotate,
                              y: slot.y,
                              x: 0,
                              opacity: slot.opacity,
                            }}
                            exit={
                              reduce
                                ? { opacity: 0, transition: { duration: 0 } }
                                : exitingFrontId === story.id
                                  ? {
                                      y: "200%",
                                      x: throwDir * 36,
                                      rotate: throwDir * 7,
                                      scale: 0.9,
                                      opacity: 0,
                                      zIndex: 30,
                                      transition: {
                                        type: "spring",
                                        visualDuration: 0.24,
                                        bounce: 0.06,
                                      },
                                    }
                                  : {
                                      scale: 0.68,
                                      rotate: 1,
                                      y: "-10%",
                                      opacity: 0,
                                      zIndex: 0,
                                      transition: {
                                        duration: 0.18,
                                        ease: EASE,
                                      },
                                    }
                            }
                            transition={
                              reduce
                                ? { duration: 0 }
                                : {
                                    type: "spring",
                                    visualDuration: 0.22,
                                    bounce: 0,
                                  }
                            }
                            whileTap={
                              isFront && !reduce ? { scale: 0.985 } : undefined
                            }
                            onClick={isFront ? onFrontClick : undefined}
                            onKeyDown={isFront ? onFrontKeyDown : undefined}
                            onPointerDown={isFront ? onPointerDown : undefined}
                            onPointerUp={isFront ? onPointerUp : undefined}
                          >
                            <FrontCardTilt
                              enabled={isFront && finePointer && !reduce}
                            >
                              <StoryCardContent
                                story={story}
                                index={originalIdx}
                                total={items.length}
                                isFront={isFront}
                                reduce={reduce}
                              />
                            </FrontCardTilt>
                          </motion.div>
                        );
                      })}
                  </AnimatePresence>
                </div>
              </div>

              {/* Navigation Controls */}
              <div className="rs-controls">
                <div className="rs-nav-bar">
                  <button
                    type="button"
                    className="rs-icon-btn"
                    onClick={shufflePrev}
                    aria-label="Previous rider story"
                  >
                    <ChevronLeft size={17} aria-hidden="true" />
                  </button>

                  <div
                    className="rs-dots"
                    role="tablist"
                    aria-label="Choose a rider story"
                  >
                    {items.map((item, idx) => {
                      const active = idx === activeIndex;
                      return (
                        <button
                          key={item.id}
                          type="button"
                          role="tab"
                          aria-selected={active}
                          aria-label={`Show story ${idx + 1}: ${item.name}`}
                          className="rs-dot"
                          onClick={() => goToIndex(idx)}
                        >
                          <span className="rs-dot-track" aria-hidden="true" />
                          {active && (
                            <motion.span
                              layoutId="rider-dot-active"
                              className="rs-dot-active"
                              transition={
                                reduce
                                  ? { duration: 0 }
                                  : { type: "spring", stiffness: 380, damping: 30 }
                              }
                              aria-hidden="true"
                            />
                          )}
                        </button>
                      );
                    })}
                  </div>

                  <span className="rs-counter" aria-hidden="true">
                    {activeIndex + 1} / {items.length}
                  </span>

                  <button
                    type="button"
                    className="rs-icon-btn"
                    onClick={() => shuffleNext(1)}
                    aria-label="Next rider story"
                  >
                    <ChevronRight size={17} aria-hidden="true" />
                  </button>

                  {!reduce && (
                    <button
                      type="button"
                      className={`rs-icon-btn ${autoplay ? "is-playing" : ""}`}
                      onClick={() => setAutoplay((v) => !v)}
                      aria-label={
                        autoplay
                          ? "Pause automatic story cycling"
                          : "Play automatic story cycling"
                      }
                      aria-pressed={autoplay}
                    >
                      {autoplay ? (
                        <Pause size={15} aria-hidden="true" />
                      ) : (
                        <Play size={15} aria-hidden="true" />
                      )}
                    </button>
                  )}
                </div>

                <p className="rs-hint">
                  Tap a card to explore more rider stories.
                </p>
              </div>
            </motion.div>
          ) : (
            <motion.div
              key="rs-view-grid"
              initial={reduce ? false : { opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={reduce ? undefined : { opacity: 0, y: -8 }}
              transition={{ duration: 0.28, ease: EASE }}
            >
              <div className="testimonial-grid">
                {items.map((t) => (
                  <article className="testimonial" key={t.id}>
                    <div className="stars" aria-label="5 out of 5 stars">
                      {[1, 2, 3, 4, 5].map((s) => (
                        <Star key={s} size={13} fill="currentColor" aria-hidden="true" />
                      ))}
                    </div>
                    <p>“{t.text}”</p>
                    <div className="person">
                      <span className={`avatar ${t.avatar === "SR" ? "green" : ""}`}>
                        {t.avatar}
                      </span>
                      <div>
                        <strong>{t.name}</strong>
                        <small>{t.role}</small>
                      </div>
                    </div>
                  </article>
                ))}
              </div>
              <p className="rs-grid-note">
                Fictional rider stories provided for prototype illustration only.
              </p>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </section>
  );
}

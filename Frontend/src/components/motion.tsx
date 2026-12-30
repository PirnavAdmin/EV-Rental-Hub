import { useLayoutEffect, useRef } from "react";
import { motion, useReducedMotion, type Variants } from "motion/react";

const ease = [0.2, 0.75, 0.25, 1] as const;
const enter = (x = 0, y = 0, scale = 1, duration = .26): Variants => ({
  hidden: { opacity: 0, x, y, scale },
  visible: { opacity: 1, x: 0, y: 0, scale: 1, transition: { duration, ease } },
  exit: { opacity: 0, x: x / 2, y: y / 2, scale, transition: { duration: .15 } },
});
export const effects = {
  fade: enter(), up: enter(0, 10), down: enter(0, -10),
  left: enter(20), right: enter(-20), scale: enter(0, 0, .96),
  modal: enter(0, 12, .98), drawer: enter(-28), dropdown: enter(0, -6, .99, .18),
  item: enter(0, 6, 1, .2), reveal: enter(0, 16, 1, .45),
  stagger: { visible: { transition: { staggerChildren: .055 } } },
};

export function RevealSection(props: React.ComponentProps<typeof motion.section>) {
  const reduce = useReducedMotion();
  return <motion.section variants={effects.reveal} initial={reduce ? false : "hidden"}
    whileInView="visible" viewport={{ once: true, margin: "0px 0px 48px 0px" }} {...props} />;
}

// Animate the existing container without keying or replacing its children.
export function useEntrance<T extends HTMLElement>(key: string | number) {
  const ref = useRef<T>(null);
  const reduce = useReducedMotion();
  useLayoutEffect(() => {
    if (reduce || !ref.current?.animate) return;
    const animation = ref.current.animate([
      { opacity: .55, translate: "0 7px" }, { opacity: 1, translate: "0 0" },
    ], { duration: 280, easing: "cubic-bezier(.2,.75,.25,1)" });
    return () => animation.cancel();
  }, [key, reduce]);
  return ref;
}

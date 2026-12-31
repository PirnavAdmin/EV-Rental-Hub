import { type ReactNode } from "react";
import { motion } from "motion/react";
import { clsx } from "clsx";
import { useHolographicTilt, type HolographicTiltOptions } from "./useHolographicTilt";
import "./HolographicCard.css";

export interface HolographicCardProps extends HolographicTiltOptions {
  children: ReactNode;
  className?: string;
  compared?: boolean;
}

/**
 * Reusable 3D holographic tilt wrapper with isolated measurement,
 * transform, clipped sheen, and border-glow layers.
 */
export function HolographicCard({
  children,
  className,
  compared = false,
  enabled = true,
  maxRotateX = 6,
  maxRotateY = 7,
  depthZ = 12,
  liftY = 5,
  imageScale = 1.06,
  imageParallax = 5,
  glowOpacity = 0.2,
  perspective = 1000,
}: HolographicCardProps) {
  const holo = useHolographicTilt({
    enabled,
    maxRotateX,
    maxRotateY,
    depthZ,
    liftY,
    imageScale,
    imageParallax,
    glowOpacity,
    perspective,
  });

  return (
    <div
      ref={holo.stageRef}
      className={clsx(
        "holo-stage",
        compared && "is-compared",
        holo.reducedMotion && "is-reduced-motion",
        className,
      )}
      data-holo-active="false"
      data-holo-sweep="false"
      {...holo.handlers}
    >
      <motion.div
        className="holo-tilt-plane"
        style={holo.active ? { transform: holo.transform } : undefined}
      >
        {children}
        {holo.active && (
          <>
            <div className="holo-sheen-layer" aria-hidden="true">
              <motion.div
                className="holo-radial-glow"
                style={{
                  background: holo.radialGlowBg,
                  opacity: holo.glowOpacity,
                }}
              />
              <div className="holo-entry-sweep" />
            </div>
            <motion.div
              className="holo-border-glow"
              aria-hidden="true"
              style={{
                background: holo.borderGlowBg,
                opacity: holo.borderOpacity,
              }}
            />
          </>
        )}
        <div className="holo-compare-ribbon" aria-hidden="true" />
      </motion.div>
    </div>
  );
}

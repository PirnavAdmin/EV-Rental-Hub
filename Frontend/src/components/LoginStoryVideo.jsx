import { useEffect, useState } from "react";
import rentalHeroVideo from "../assets/346526_medium.mp4";

export default function LoginStoryVideo() {
  const [shouldPlay, setShouldPlay] = useState(false);

  useEffect(() => {
    const connection = navigator.connection;
    const reducedMotion = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    ).matches;
    const slowConnection = ["slow-2g", "2g", "3g"].includes(
      connection?.effectiveType,
    );

    if (!reducedMotion && !connection?.saveData && !slowConnection) {
      setShouldPlay(true);
    }
  }, []);

  return (
    <div className="login-story-video-bg" aria-hidden="true">
      {shouldPlay && (
        <video src={rentalHeroVideo} autoPlay loop muted playsInline />
      )}
    </div>
  );
}

import { useState } from "react";
import type { DeliveryPlatform } from "./types";

export function PlatformLogo({
  platform,
  size = "md",
}: {
  platform: Pick<
    DeliveryPlatform,
    "name" | "shortMark" | "accent" | "accentBg" | "logoUrl"
  >;
  size?: "sm" | "md" | "lg";
}) {
  const [imgFailed, setImgFailed] = useState(false);
  const sizeClass = size === "md" ? "" : `dp-logo--${size}`;

  if (platform.logoUrl && !imgFailed) {
    return (
      <span
        className={`dp-logo ${sizeClass} dp-logo--img`.trim()}
        title={platform.name}
      >
        <img
          src={platform.logoUrl}
          alt={`${platform.name} logo`}
          loading="lazy"
          onError={() => setImgFailed(true)}
        />
      </span>
    );
  }

  return (
    <span
      className={`dp-logo ${sizeClass}`.trim()}
      aria-hidden="true"
      title={platform.name}
    >
      {platform.shortMark}
    </span>
  );
}

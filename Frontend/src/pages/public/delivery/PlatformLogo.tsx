import { useState, type CSSProperties } from "react";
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

  if (platform.logoUrl && !imgFailed) {
    return (
      <span
        className={`dp-logo dp-logo--${size} dp-logo--img`}
        style={{ borderColor: `${platform.accent}40` }}
        title={platform.name}
      >
        <img
          src={platform.logoUrl}
          alt={`${platform.name} icon`}
          loading="lazy"
          onError={() => setImgFailed(true)}
        />
      </span>
    );
  }

  const style: CSSProperties = {
    background: platform.accentBg,
    color: platform.accent,
    borderColor: `${platform.accent}44`,
  };
  return (
    <span
      className={`dp-logo dp-logo--${size}`}
      style={style}
      aria-hidden="true"
      title={platform.name}
    >
      {platform.shortMark}
    </span>
  );
}

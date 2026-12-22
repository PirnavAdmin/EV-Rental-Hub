import { useState } from "react";
import { Bike } from "lucide-react";
import { imageUrl } from "../utils/bikeImage";

export function BikeImage({
  path,
  large = false,
  name,
}: {
  path: string;
  large?: boolean;
  name?: string;
}) {
  const [failed, setFailed] = useState("");
  const src = imageUrl(path, name);
  return src && failed !== src ? (
    <img
      src={src}
      alt={name || "Rental bike"}
      loading="lazy"
      referrerPolicy="no-referrer"
      style={{
        width: large ? 260 : 64,
        maxWidth: "100%",
        height: large ? 158 : 48,
        objectFit: "contain",
      }}
      onError={() => setFailed(src)}
    />
  ) : (
    <span
      className="muted tiny"
      style={{ display: "inline-grid", justifyItems: "center" }}
    >
      <Bike size={22} />
      Image unavailable
    </span>
  );
}

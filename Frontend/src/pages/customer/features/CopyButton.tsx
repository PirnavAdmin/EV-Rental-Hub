import { useState } from "react";
import { Check, Copy } from "lucide-react";
import { useApp } from "../../../context/AppContext";

export function CopyButton({
  value,
  label = "Value",
  size = 13,
  className = "",
}: {
  value?: string | null;
  label?: string;
  size?: number;
  className?: string;
}) {
  const { toast } = useApp();
  const [copied, setCopied] = useState(false);

  if (!value) return null;

  const handleCopy = async (e: React.MouseEvent) => {
    e.stopPropagation();
    try {
      if (!navigator.clipboard?.writeText) {
        throw new Error("Clipboard API unavailable");
      }
      await navigator.clipboard.writeText(value);
      setCopied(true);
      toast("success", `${label} copied`, `${label} is now on your clipboard.`);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      toast(
        "warning",
        "Copy unavailable",
        `Please select and copy the ${label.toLowerCase()} manually.`,
      );
    }
  };

  return (
    <button
      type="button"
      className={`cw-copy-btn ${copied ? "is-copied" : ""} ${className}`}
      onClick={handleCopy}
      aria-label={`Copy ${label}`}
      title={`Copy ${label}`}
    >
      {copied ? (
        <Check size={size} aria-hidden="true" />
      ) : (
        <Copy size={size} aria-hidden="true" />
      )}
    </button>
  );
}

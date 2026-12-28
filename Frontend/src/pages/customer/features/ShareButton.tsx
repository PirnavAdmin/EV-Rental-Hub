import { useEffect, useRef, useState } from "react";
import { Check, Copy, ExternalLink, MapPin, Share2 } from "lucide-react";
import { useApp } from "../../../context/AppContext";

export function ShareButton({
  title,
  text,
  path,
  locationText,
  label = "Share",
  compact = false,
}: {
  title: string;
  text: string;
  path: string;
  locationText?: string;
  label?: string;
  compact?: boolean;
}) {
  const { toast } = useApp();
  const [open, setOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onDoc = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", onDoc);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDoc);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const shareUrl = `${window.location.origin}/#${path.startsWith("/") ? path : "/" + path}`;
  const fullMessage = `${text} ${shareUrl}`;

  const handleShare = async () => {
    if (navigator.share) {
      try {
        await navigator.share({ title, text, url: shareUrl });
        toast("success", "Shared successfully", title);
        return;
      } catch (err) {
        if (err instanceof DOMException && err.name === "AbortError") return;
      }
    }
    setOpen((v) => !v);
  };

  const copyText = async (value: string, what: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
      toast("success", `${what} copied`, "Ready to paste and share.");
      setOpen(false);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      toast("warning", "Copy unavailable", "Select and copy the link manually.");
    }
  };

  return (
    <div className="cw-share-wrap" ref={ref}>
      <button
        type="button"
        className={compact ? "icon-btn cw-share-icon" : "btn btn-ghost btn-sm"}
        onClick={handleShare}
        aria-label={`Share ${title}`}
        aria-expanded={open}
        title={`Share ${title}`}
      >
        {copied ? (
          <Check size={14} aria-hidden="true" />
        ) : (
          <Share2 size={14} aria-hidden="true" />
        )}
        {!compact && <span>{label}</span>}
      </button>

      {open && (
        <div className="cw-share-menu" role="menu">
          <button
            type="button"
            role="menuitem"
            onClick={() => copyText(shareUrl, "Link")}
          >
            <Copy size={13} aria-hidden="true" /> Copy Link
          </button>
          <a
            role="menuitem"
            href={`https://wa.me/?text=${encodeURIComponent(fullMessage)}`}
            target="_blank"
            rel="noopener noreferrer"
            onClick={() => setOpen(false)}
          >
            <ExternalLink size={13} aria-hidden="true" /> Share on WhatsApp
          </a>
          {locationText && (
            <button
              type="button"
              role="menuitem"
              onClick={() => copyText(locationText, "Location")}
            >
              <MapPin size={13} aria-hidden="true" /> Copy Location
            </button>
          )}
        </div>
      )}
    </div>
  );
}

import { Link } from "react-router-dom";
import { ArrowRight, MapPin, X } from "lucide-react";
import { useApp } from "../../../context/AppContext";
import { buildBrowseSearchUrl, useLastBikeSearch } from "./useLastBikeSearch";

export function LastSearchShortcut({
  validAreas,
}: {
  validAreas: string[];
}) {
  const { session } = useApp();
  const userId = session?.role === "customer" ? session.userId : null;
  const { lastSearch, clearLastSearch } = useLastBikeSearch(userId);

  if (!lastSearch?.area) return null;

  // Validate saved pickup area against current live hub/fleet areas (never hardcoded).
  const areaStillValid =
    validAreas.length === 0 ||
    validAreas.some(
      (a) => a.toLowerCase() === lastSearch.area.toLowerCase(),
    );

  if (!areaStillValid) return null;

  const extraFilterCount = [
    !!lastSearch.query?.trim(),
    !!lastSearch.category && lastSearch.category !== "All",
    !!lastSearch.hub,
    !!lastSearch.availableOnly,
    lastSearch.maxPrice != null && lastSearch.maxPrice > 0,
    !!lastSearch.sort && lastSearch.sort !== "recommended",
  ].filter(Boolean).length;

  return (
    <div className="cw-last-search" role="region" aria-label="Repeat last bike search">
      <Link
        to={buildBrowseSearchUrl(lastSearch)}
        className="cw-last-search-pill"
        title={`Repeat your last search in ${lastSearch.area}`}
      >
        <MapPin size={13} aria-hidden="true" />
        <span>
          Bikes in <strong>{lastSearch.area}</strong>
        </span>
        {extraFilterCount > 0 && (
          <small className="cw-last-search-meta">
            +{extraFilterCount} {extraFilterCount === 1 ? "filter" : "filters"}
          </small>
        )}
        <ArrowRight size={13} aria-hidden="true" className="cw-last-search-arrow" />
      </Link>
      <button
        type="button"
        className="cw-last-search-clear"
        onClick={clearLastSearch}
        aria-label="Clear saved pickup area"
        title="Clear saved search"
      >
        <X size={12} aria-hidden="true" />
      </button>
    </div>
  );
}

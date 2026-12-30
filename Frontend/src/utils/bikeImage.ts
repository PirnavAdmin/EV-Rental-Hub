import { apiAssetBase } from "../services/adminApi";

import { cataloguePhoto } from "./cataloguePhotos";

export function imageUrl(path: string, bikeName?: string | null) {
  if (!path?.trim()) return "";
  try {
    // Replace only the shared catalogue artwork. Keep uploaded fleet images intact.
    const photo = cataloguePhoto(path.trim(), bikeName);
    if (photo) return photo;
    const base = new URL(apiAssetBase || "/", window.location.href);
    const url = new URL(path.trim(), base.href.replace(/\/?$/, "/"));
    if (url.username || url.password || !/^https?:$/.test(url.protocol)) return "";
    return url.href;
  } catch { return ""; }
}


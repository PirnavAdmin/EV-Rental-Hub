import { apiAssetBase } from "../services/adminApi";

export function imageUrl(path: string) {
  if (!path?.trim()) return "";
  try {
    // Only these exact relative paths are served by the Vite public directory.
    if (/^\/?images\/bike-(amber|astrid|ryder|cargo)\.jpg$/i.test(path)) return "/" + path.replace(/^\//, "");
    const base = new URL(apiAssetBase || "/", window.location.href);
    const url = new URL(path.trim(), base.href.replace(/\/?$/, "/"));
    if (url.username || url.password || !/^https?:$/.test(url.protocol)) return "";
    return url.href;
  } catch { return ""; }
}


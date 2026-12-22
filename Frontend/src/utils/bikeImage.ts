import { apiAssetBase } from "../services/adminApi";

const stockPhotos: Record<string, string> = {
  amber: "yellow",
  astrid: "blue",
  ryder: "silver",
  cargo: "teal",
};

const modelPhotos = new Map([
  ["Glide Neo", "red"],
  ["Pace Mini", "pink"],
  ["Metro E1", "pink"],
]);

export function imageUrl(path: string, bikeName?: string | null) {
  if (!path?.trim()) return "";
  try {
    // Replace only the shared catalogue artwork. Keep uploaded fleet images intact.
    const local = path.trim().replace(/^\//, "");
    const stock = /^images\/bike-(amber|astrid|ryder|cargo)\.jpg$/i.exec(local);
    if (stock) {
      const photo = modelPhotos.get(bikeName?.trim() ?? "") ?? stockPhotos[stock[1].toLowerCase()];
      return "/images/scooter-" + photo + ".jpg";
    }
    if (/^images\/scooter-(teal|silver|red|yellow|blue|pink)\.jpg$/.test(local)) return "/" + local;
    const base = new URL(apiAssetBase || "/", window.location.href);
    const url = new URL(path.trim(), base.href.replace(/\/?$/, "/"));
    if (url.username || url.password || !/^https?:$/.test(url.protocol)) return "";
    return url.href;
  } catch { return ""; }
}


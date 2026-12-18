import type { UpdateAdminBikeRequest } from "../services/adminApi";

type Request = UpdateAdminBikeRequest;
type Key = keyof Request;
const equal = (a: Request[Key], b: Request[Key]) => JSON.stringify(a) === JSON.stringify(b);
const protectedFields = new Set<Key>(["id","rating","reviews"]);

export function bikeChanges(original: Request, draft: Request) {
  return (Object.keys(original) as Key[]).filter(key =>
    !protectedFields.has(key) && !equal(original[key], draft[key]));
}

// Only merge edits into a fresh response. Treat a GPS pair as one reading.
export function mergeBikeEdits(original: Request, draft: Request, latest: Request) {
  if (original.id !== latest.id || original.id !== draft.id) throw new Error("The selected bike changed.");
  const changes = bikeChanges(original,draft);
  const check = new Set<Key>([...changes,"status"]);
  if (check.has("lat") || check.has("lng")) {
    check.add("lat");
    check.add("lng");
  }
  if (check.has("area") || check.has("hubId")) {
    check.add("area");
    check.add("hubId");
  }
  const conflict = [...check].find(key=>!equal(original[key],latest[key]) && !equal(latest[key],draft[key]));
  if (conflict) throw new Error("The server changed "+conflict+" while you were editing. Reload the bike and review your changes.");
  const payload = {...latest};
  for (const key of changes) Object.assign(payload,{[key]:draft[key]});
  return {payload, changes};
}


type Provider = {
  area: string;
  pins: string;
  active: boolean;
  available: boolean;
};

const key = (value: string) => value.toLowerCase().replace(/[\s.-]+/g, "");
const split = (value: string) =>
  value
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);

export function serves(t: Provider, location: string) {
  if (/^\d{6}$/.test(location)) return split(t.pins).includes(location);
  return (
    !!location && split(t.area).some((area) => key(area) === key(location))
  );
}

export function coverageSummary(technicians: Provider[], location: string) {
  const active = technicians.filter((t) => t.active);
  const areas = new Map<string, string>();
  for (const t of active) {
    for (const area of split(t.area)) areas.set(key(area), area);
  }
  return {
    total: active.length,
    available: active.filter((t) => t.available).length,
    areas: [...areas.values()].sort((a, b) => a.localeCompare(b)),
    nearby: location ? active.filter((t) => serves(t, location)).length : null,
  };
}

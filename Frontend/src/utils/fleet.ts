import type { Bike } from "../data/seed";

// AdminFleetController.GetBattery uses a strict comparison.
export const lowBattery = 40;
export const located = (b: Bike) => Number.isFinite(b.lat) && Number.isFinite(b.lng);
export const percent = (n: number) => Number.isFinite(n) ? n + "%" : "—";
export const markerType = (b: Bike) => ({
  Rented: "rented", Available: "available", Reserved: "reserved", Maintenance: "maintenance", Unknown: "bike",
} as const)[b.status];

export function average(rows: Bike[], key: "battery" | "health") {
  const readings = rows.map(b => b[key]).filter(Number.isFinite);
  return readings.length ? percent(Math.round(readings.reduce((a,b) => a+b, 0) / readings.length)) : "—";
}

export function fleetMetrics(rows: Bike[]) {
  const count = (status: Bike["status"]) => rows.filter(b => b.status === status).length;
  const available = count("Available"), rented = count("Rented"), reserved = count("Reserved");
  const maintenance = count("Maintenance"), unknown = count("Unknown");
  const utilization = rows.length && !unknown ? percent(Math.round(100 * (rented + reserved) / rows.length)) : "—";
  const distribution = [
    {name:"Available", value:available, color:"#16a34a"}, {name:"Rented", value:rented, color:"#2563eb"},
    {name:"Reserved", value:reserved, color:"#f59e0b"}, {name:"Maintenance", value:maintenance, color:"#dc2626"},
    {name:"Unknown", value:unknown, color:"#94a3b8"},
  ].filter(item => item.value);
  const ranges = [90,80,70,60,0].map((min, index, levels) => ({
    range: !min ? "Below 60%" : min + "–" + (index ? levels[index-1]-1 : 100) + "%",
    bikes: rows.filter(b => b.battery >= min && b.battery < (levels[index-1] ?? 101)).length,
  }));
  return { available, rented, reserved, maintenance, utilization, distribution, ranges,
    low: rows.filter(b => b.battery < lowBattery).length, average: average(rows, "battery") };
}

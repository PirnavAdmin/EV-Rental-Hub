import { adminApi, ApiError } from "../services/adminApi";

export async function checkBike(id: string, signal?: AbortSignal, operation: "delete" | "status" = "delete") {
  const [bike, hubs, bookings, maintenance] = await Promise.all([
    adminApi.getAdminBikeById(id, signal), adminApi.getAdminHubs(signal),
    adminApi.getAdminBookings(signal), adminApi.getBikeMaintenanceLinks(signal),
  ]);
  const linked = (row: {bikeId:string}) => row.bikeId.toUpperCase() === id.toUpperCase();
  const open = bookings.filter(row => linked(row) && !["Completed","Cancelled"].includes(row.status))
    .map(({id,status,start,end})=>({id,status,start,end}));
  const blockers: string[] = [];
  if (operation === "delete" && bike.status !== "Available") blockers.push("Current bike status prevents deletion.");
  if (bookings.some(row=>!row.bikeId)) blockers.push("Some booking records have no bike ID.");
  if (open.length) blockers.push("This bike has active, reserved or unverified bookings.");
  if ((operation === "delete" || bike.status === "Maintenance") && maintenance.repairs.some(row=>linked(row) && row.status !== "Resolved"))
    blockers.push("This bike has unresolved repairs.");
  if ((operation === "delete" || bike.status === "Maintenance") && maintenance.inspections.some(row=>linked(row) && row.status !== "Passed"))
    blockers.push("Inspection records require review.");
  const hub = hubs.find(h=>h.id===bike.hubId)?.name;
  return {bike, hub, open, blockers};
}

export type Review = Awaited<ReturnType<typeof checkBike>>;

export function describe(err: unknown) {
  if (err instanceof ApiError) return "HTTP " + err.status + " · " + err.message;
  if (err instanceof TypeError) return "Cannot reach the API. Check your connection, CORS and ngrok tunnel.";
  if (err instanceof Error && err.name === "TimeoutError") return "The request timed out.";
  return err instanceof Error ? err.message : "Bike information unavailable.";
}


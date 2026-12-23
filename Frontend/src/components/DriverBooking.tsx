import { Link, Navigate } from "react-router-dom";
import type { CustomerBike } from "../services/customerApi";
type Props = {
  bike: CustomerBike;
  fleet?: CustomerBike[];
  close?: () => void;
  setBusy?: (busy: boolean) => void;
  initialPlan?: string;
  initialDates?: { pickupDate: string; returnDate: string };
};
export function DriverBooking({
  bike,
  initialPlan,
  initialDates,
  close,
}: Props) {
  const to = "/agreement/" + encodeURIComponent(bike.id);
  const state = {
    ...initialDates,
    plan: initialPlan,
  };
  return close ? (
    <Navigate to={to} state={state} />
  ) : (
    <Link className="btn btn-primary" to={to} state={state}>
      Rent now
    </Link>
  );
}

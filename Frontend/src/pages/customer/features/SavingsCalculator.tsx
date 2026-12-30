import { useMemo, useState } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { Info, RotateCcw, TrendingDown, Zap } from "lucide-react";

const inr = (value: number) =>
  new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(Math.round(value));

const DEFAULTS = {
  dailyKm: "60",
  petrolPrice: "",
  petrolMileage: "45",
  evRentalDaily: "179",
  evEnergyDaily: "25",
  petrolOwnershipDaily: "0",
  petrolMaintDaily: "25",
  evMaintDaily: "5",
  workingDays: "26",
};

export function SavingsCalculator({
  defaultEvRental,
}: {
  defaultEvRental?: number | null;
}) {
  const [inputs, setInputs] = useState(() => ({
    ...DEFAULTS,
    evRentalDaily:
      defaultEvRental && defaultEvRental > 0
        ? String(Math.round(defaultEvRental))
        : DEFAULTS.evRentalDaily,
  }));

  const update = (key: keyof typeof DEFAULTS, value: string) =>
    setInputs((prev) => ({ ...prev, [key]: value }));

  const reset = () =>
    setInputs({
      ...DEFAULTS,
      evRentalDaily:
        defaultEvRental && defaultEvRental > 0
          ? String(Math.round(defaultEvRental))
          : DEFAULTS.evRentalDaily,
    });

  const calc = useMemo(() => {
    const dailyKm = Number(inputs.dailyKm);
    const petrolPrice = Number(inputs.petrolPrice);
    const petrolMileage = Number(inputs.petrolMileage);
    const evRentalDaily = Number(inputs.evRentalDaily) || 0;
    const evEnergyDaily = Number(inputs.evEnergyDaily) || 0;
    const petrolOwnershipDaily = Number(inputs.petrolOwnershipDaily) || 0;
    const petrolMaintDaily = Number(inputs.petrolMaintDaily) || 0;
    const evMaintDaily = Number(inputs.evMaintDaily) || 0;
    const workingDays = Number(inputs.workingDays);

    const hasPetrolPrice = inputs.petrolPrice.trim() !== "" && petrolPrice > 0;
    const valid =
      dailyKm > 0 &&
      hasPetrolPrice &&
      petrolMileage > 0 &&
      workingDays >= 1 &&
      workingDays <= 31;

    if (!valid) return null;

    // Exact formula requested: Daily Petrol Fuel Cost = Daily Distance / Petrol Mileage * Petrol Price
    const dailyPetrolFuel = (dailyKm / petrolMileage) * petrolPrice;
    const dailyPetrolTotal =
      dailyPetrolFuel + petrolOwnershipDaily + petrolMaintDaily;
    const dailyEvTotal = evRentalDaily + evEnergyDaily + evMaintDaily;
    const dailySavings = dailyPetrolTotal - dailyEvTotal;
    const monthlyPetrol = dailyPetrolTotal * workingDays;
    const monthlyEv = dailyEvTotal * workingDays;
    const monthlySavings = dailySavings * workingDays;
    const yearlySavings = monthlySavings * 12;
    const savingsPct =
      dailyPetrolTotal > 0 ? (dailySavings / dailyPetrolTotal) * 100 : 0;

    return {
      dailyPetrolFuel,
      dailyPetrolTotal,
      dailyEvTotal,
      dailySavings,
      monthlyPetrol,
      monthlyEv,
      monthlySavings,
      yearlySavings,
      savingsPct,
      workingDays,
    };
  }, [inputs]);

  const chartData = calc
    ? [
        { name: "Petrol Bike", monthly: Math.round(calc.monthlyPetrol), fill: "#64748b" },
        { name: "EV Rental", monthly: Math.round(calc.monthlyEv), fill: "#16a34a" },
      ]
    : [];

  return (
    <section className="card cw-calc-card" aria-labelledby="ev-calc-heading">
      <div className="card-head">
        <div>
          <h3 id="ev-calc-heading">
            <Zap size={16} aria-hidden="true" style={{ color: "var(--yellow-dark)" }} />{" "}
            See How Much You Could Save with an EV
          </h3>
          <p>Enter your own fuel price and daily usage for an estimated comparison</p>
        </div>
        <button type="button" className="btn btn-ghost btn-sm" onClick={reset}>
          <RotateCcw size={13} aria-hidden="true" /> Reset
        </button>
      </div>

      <div className="card-body">
        <div className="cw-calc-note">
          <Info size={14} aria-hidden="true" />
          <span>
            All figures are <strong>estimated savings</strong> based strictly on your
            entered values — petrol prices are not hardcoded or guaranteed.
          </span>
        </div>

        <div className="cw-calc-layout">
          <div className="cw-calc-inputs">
            <label className="field">
              <span className="field-label">Daily distance (km)</span>
              <input
                type="number"
                min={1}
                step={5}
                value={inputs.dailyKm}
                onChange={(e) => update("dailyKm", e.target.value)}
              />
            </label>
            <label className="field">
              <span className="field-label">Petrol price (₹ / litre) *</span>
              <input
                type="number"
                min={1}
                step={0.5}
                placeholder="Enter local price"
                value={inputs.petrolPrice}
                onChange={(e) => update("petrolPrice", e.target.value)}
              />
            </label>
            <label className="field">
              <span className="field-label">Petrol mileage (km / L)</span>
              <input
                type="number"
                min={1}
                step={1}
                value={inputs.petrolMileage}
                onChange={(e) => update("petrolMileage", e.target.value)}
              />
            </label>
            <label className="field">
              <span className="field-label">Monthly working days</span>
              <input
                type="number"
                min={1}
                max={31}
                value={inputs.workingDays}
                onChange={(e) => update("workingDays", e.target.value)}
              />
            </label>
            <label className="field">
              <span className="field-label">Daily EV rental (₹)</span>
              <input
                type="number"
                min={0}
                value={inputs.evRentalDaily}
                onChange={(e) => update("evRentalDaily", e.target.value)}
              />
            </label>
            <label className="field">
              <span className="field-label">Daily EV charging / swap (₹)</span>
              <input
                type="number"
                min={0}
                value={inputs.evEnergyDaily}
                onChange={(e) => update("evEnergyDaily", e.target.value)}
              />
            </label>
            <label className="field">
              <span className="field-label">Petrol bike rent / EMI (₹/day)</span>
              <input
                type="number"
                min={0}
                value={inputs.petrolOwnershipDaily}
                onChange={(e) => update("petrolOwnershipDaily", e.target.value)}
              />
            </label>
            <label className="field">
              <span className="field-label">Petrol maintenance (₹/day)</span>
              <input
                type="number"
                min={0}
                value={inputs.petrolMaintDaily}
                onChange={(e) => update("petrolMaintDaily", e.target.value)}
              />
            </label>
            <label className="field">
              <span className="field-label">EV maintenance (₹/day)</span>
              <input
                type="number"
                min={0}
                value={inputs.evMaintDaily}
                onChange={(e) => update("evMaintDaily", e.target.value)}
              />
            </label>
          </div>

          <div className="cw-calc-results">
            {!calc ? (
              <div className="cw-calc-empty">
                <TrendingDown size={24} aria-hidden="true" />
                <h4>Enter your local petrol price to calculate</h4>
                <p>
                  Provide daily distance, petrol price per litre, mileage, and working
                  days (1–31) to compare estimated monthly expenses.
                </p>
              </div>
            ) : (
              <>
                <div className="cw-calc-stats">
                  <div className="cw-calc-stat">
                    <small>Daily Petrol</small>
                    <strong>{inr(calc.dailyPetrolTotal)}</strong>
                    <span>Fuel: {inr(calc.dailyPetrolFuel)}</span>
                  </div>
                  <div className="cw-calc-stat">
                    <small>Daily EV</small>
                    <strong>{inr(calc.dailyEvTotal)}</strong>
                    <span>Rental + energy + maint.</span>
                  </div>
                  <div
                    className={`cw-calc-stat ${
                      calc.monthlySavings >= 0 ? "is-saving" : "is-higher"
                    }`}
                  >
                    <small>Est. Monthly Savings</small>
                    <strong>{inr(calc.monthlySavings)}</strong>
                    <span>
                      {calc.savingsPct >= 0
                        ? `${calc.savingsPct.toFixed(1)}% lower than petrol`
                        : `${Math.abs(calc.savingsPct).toFixed(1)}% higher than petrol`}
                    </span>
                  </div>
                  <div className="cw-calc-stat">
                    <small>Est. Yearly Savings</small>
                    <strong>{inr(calc.yearlySavings)}</strong>
                    <span>Daily: {inr(calc.dailySavings)}</span>
                  </div>
                </div>

                <div className="cw-calc-chart">
                  <ResponsiveContainer width="100%" height={190}>
                    <BarChart
                      data={chartData}
                      margin={{ top: 8, right: 12, left: -12, bottom: 4 }}
                    >
                      <CartesianGrid
                        strokeDasharray="3 3"
                        vertical={false}
                        stroke="var(--border)"
                      />
                      <XAxis
                        dataKey="name"
                        tick={{ fill: "var(--muted)", fontSize: 12 }}
                        axisLine={{ stroke: "var(--border)" }}
                        tickLine={false}
                      />
                      <YAxis
                        tick={{ fill: "var(--muted)", fontSize: 11 }}
                        axisLine={false}
                        tickLine={false}
                        tickFormatter={(v) => `₹${v}`}
                      />
                      <Tooltip
                        contentStyle={{
                          background: "var(--surface)",
                          border: "1px solid var(--border)",
                          borderRadius: 10,
                          color: "var(--text)",
                          fontSize: 12,
                        }}
                        formatter={(v) => [inr(Number(v)), "Est. Monthly"]}
                      />
                      <Bar dataKey="monthly" radius={[8, 8, 2, 2]} maxBarSize={68}>
                        {chartData.map((entry) => (
                          <Cell key={entry.name} fill={entry.fill} />
                        ))}
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}

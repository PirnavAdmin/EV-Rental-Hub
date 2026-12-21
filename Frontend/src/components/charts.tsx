import React from "react";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Line,
  LineChart,
  Pie,
  PieChart,
  PolarAngleAxis,
  RadialBar,
  RadialBarChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { ArrowUpRight } from "lucide-react";

export const chartColors = {
  yellow: "#FACC15",
  yellowDark: "#EAB308",
  green: "#16A34A",
  greenDark: "#14532D",
  dark: "#27272A",
  blue: "#3B82F6",
  red: "#DC2626",
  muted: "#94A3B8",
};

export const revenueData = [
  { month: "Apr", revenue: 184000, bookings: 212, target: 170000 },
  { month: "May", revenue: 216000, bookings: 248, target: 195000 },
  { month: "Jun", revenue: 198000, bookings: 231, target: 210000 },
  { month: "Jul", revenue: 258000, bookings: 287, target: 225000 },
  { month: "Aug", revenue: 284000, bookings: 314, target: 245000 },
  { month: "Sep", revenue: 267000, bookings: 296, target: 260000 },
  { month: "Oct", revenue: 318000, bookings: 352, target: 280000 },
  { month: "Nov", revenue: 341000, bookings: 379, target: 300000 },
  { month: "Dec", revenue: 386000, bookings: 421, target: 325000 },
  { month: "Jan", revenue: 412000, bookings: 458, target: 350000 },
  { month: "Feb", revenue: 447000, bookings: 496, target: 375000 },
  { month: "Mar", revenue: 478000, bookings: 522, target: 400000 },
];

export const weeklyBookings = [
  { day: "Mon", bookings: 42, deliveries: 26 },
  { day: "Tue", bookings: 55, deliveries: 31 },
  { day: "Wed", bookings: 48, deliveries: 28 },
  { day: "Thu", bookings: 62, deliveries: 36 },
  { day: "Fri", bookings: 78, deliveries: 44 },
  { day: "Sat", bookings: 94, deliveries: 52 },
  { day: "Sun", bookings: 81, deliveries: 47 },
];

export const fleetData = [
  { name: "Available", value: 58, color: chartColors.green },
  { name: "Rented", value: 26, color: chartColors.dark },
  { name: "Reserved", value: 9, color: chartColors.yellow },
  { name: "Maintenance", value: 7, color: chartColors.red },
];

export const batteryHealthData = [
  { range: "90–100%", bikes: 42 },
  { range: "80–89%", bikes: 31 },
  { range: "70–79%", bikes: 18 },
  { range: "60–69%", bikes: 9 },
  { range: "Below 60%", bikes: 4 },
];

export const deliveryPerformance = [
  { day: "Mon", onTime: 96, rating: 4.8 },
  { day: "Tue", onTime: 94, rating: 4.7 },
  { day: "Wed", onTime: 98, rating: 4.9 },
  { day: "Thu", onTime: 92, rating: 4.6 },
  { day: "Fri", onTime: 97, rating: 4.8 },
  { day: "Sat", onTime: 95, rating: 4.8 },
  { day: "Sun", onTime: 99, rating: 4.9 },
];


export const maintenanceCostData = [
  { month: "Oct", cost: 18400 },
  { month: "Nov", cost: 15200 },
  { month: "Dec", cost: 22600 },
  { month: "Jan", cost: 19800 },
  { month: "Feb", cost: 16400 },
  { month: "Mar", cost: 14200 },
];

export const utilizationData = [
  { name: "Utilisation", value: 78, fill: chartColors.yellow },
];

function ChartTip({ active, payload, label, prefix = "" }: any) {
  if (!active || !payload?.length) return null;
  return (
    <div className="chart-tooltip">
      <strong>{label}</strong>
      {payload.map((p: any) => (
        <div key={p.name}>
          <span style={{ background: p.color || p.fill }} />
          {p.name}:{" "}
          <b>
            {prefix}
            {Number(p.value).toLocaleString("en-IN")}
          </b>
        </div>
      ))}
    </div>
  );
}

export function ChartCard({
  title,
  subtitle,
  children,
  action,
  tall = false,
}: {
  title: string;
  subtitle?: string;
  children: React.ReactNode;
  action?: React.ReactNode;
  tall?: boolean;
}) {
  return (
    <div className={`chart-card ${tall ? "tall" : ""}`}>
      <div className="card-head">
        <div>
          <h3>{title}</h3>
          {subtitle && <p>{subtitle}</p>}
        </div>
        {action || (
          <button className="icon-btn soft" aria-label="View analytics">
            <ArrowUpRight size={16} />
          </button>
        )}
      </div>
      <div className="chart-body">{children}</div>
    </div>
  );
}

const grid = {
  stroke: "var(--border)",
  strokeDasharray: "4 4",
  vertical: false,
} as const;
const axis = {
  stroke: "var(--muted)",
  fontSize: 11,
  tickLine: false,
  axisLine: false,
} as const;

export function PaymentCategoryChart({
  data = [], stacked,
}: {
  stacked?: { month: string; [key: string]: string | number }[];
  data?: {
    type: string;
    paid: number | null;
    pending: number | null;
    refunded: number | null;
  }[];
}) {
  if (stacked) {
    const keys = [...new Set(stacked.flatMap(row => Object.keys(row)))].filter(key => key !== "month");
    const colors = [chartColors.yellow, chartColors.green, "#6366f1", "#f97316", "#06b6d4", "#ec4899", "#64748b"];
    return <ResponsiveContainer width="100%" height={240}>
      <BarChart data={stacked}>
        <CartesianGrid {...grid} />
        <XAxis dataKey="month" {...axis} />
        <YAxis {...axis} width={72} />
        <Tooltip content={<ChartTip prefix="INR " />} />
        <Legend />
        {keys.map((key, i) => <Bar key={key} dataKey={key} stackId="paid" fill={colors[i % colors.length]} />)}
      </BarChart>
    </ResponsiveContainer>;
  }
  return (
    <ResponsiveContainer width="100%" height={220}>
      <BarChart data={data} margin={{ top: 8, right: 8, left: -10, bottom: 0 }}>
        <CartesianGrid {...grid} />
        <XAxis dataKey="type" {...axis} />
        <YAxis {...axis} />
        <Tooltip content={<ChartTip prefix="₹" />} />
        <Legend />
        <Bar name="Paid" dataKey="paid" fill={chartColors.green} />
        <Bar name="Pending" dataKey="pending" fill={chartColors.yellow} />
        <Bar name="Original value marked refunded" dataKey="refunded" fill="#a66ee8" />
      </BarChart>
    </ResponsiveContainer>
  );
}

export function RevenueChart({
  compact = false,
  data = revenueData,
  label = "Revenue",
  line = false, compareCosts = false,
}: {
  compact?: boolean;
  line?: boolean;
  compareCosts?: boolean;
  data?: {
    month: string;
    revenue: number;
    target?: number;
    bookings?: number;
  }[];
  label?: string;
}) {
  if (line) return (
    <ResponsiveContainer width="100%" height={compact ? 190 : 270}>
      <LineChart data={data}>
        <CartesianGrid {...grid} />
        <XAxis dataKey="month" {...axis} minTickGap={22} />
        <YAxis {...axis} width={72} tickFormatter={v => v.toLocaleString("en-IN", { notation: "compact" })} />
        <Tooltip content={<ChartTip prefix="INR " />} />
        <Legend />
        {compareCosts && <Line dataKey="cost" name="Repairs (INR)" stroke={chartColors.green} strokeWidth={2}/>}
        <Line dataKey="revenue" name={label} stroke={chartColors.yellowDark} strokeWidth={2.5} />
      </LineChart>
    </ResponsiveContainer>
  );
  return (
    <ResponsiveContainer width="100%" height={compact ? 190 : 270}>
      <AreaChart
        data={data}
        margin={{ top: 8, right: 8, left: -18, bottom: 0 }}
      >
        <defs>
          <linearGradient id="revFill" x1="0" y1="0" x2="0" y2="1">
            <stop
              offset="0%"
              stopColor={chartColors.yellow}
              stopOpacity={0.38}
            />
            <stop
              offset="100%"
              stopColor={chartColors.yellow}
              stopOpacity={0}
            />
          </linearGradient>
          <linearGradient id="bookFill" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={chartColors.green} stopOpacity={0.2} />
            <stop offset="100%" stopColor={chartColors.green} stopOpacity={0} />
          </linearGradient>
        </defs>
        <CartesianGrid {...grid} />
        <XAxis dataKey="month" {...axis} />
        <YAxis {...axis} tickFormatter={(v) => `${v / 1000}k`} />
        <Tooltip content={<ChartTip prefix="₹" />} />
        <Area
          type="monotone"
          dataKey="revenue"
          name={label}
          stroke={chartColors.yellowDark}
          strokeWidth={2.5}
          fill="url(#revFill)"
          animationDuration={1100}
        />
        {!compact && (
          <Area
            type="monotone"
            dataKey="target"
            name="Target"
            stroke={chartColors.green}
            strokeWidth={1.8}
            strokeDasharray="5 5"
            fill="url(#bookFill)"
          />
        )}
      </AreaChart>
    </ResponsiveContainer>
  );
}

export function MonthlyBookingChart({
  data,
  height = 200,
}: {
  data: { month: string; value: number }[];
  height?: number;
}) {
  return (
    <ResponsiveContainer width="100%" height={height}>
      <BarChart data={data} margin={{ top: 8, right: 8, left: -22, bottom: 0 }}>
        <CartesianGrid {...grid} />
        <XAxis dataKey="month" {...axis} />
        <YAxis {...axis} allowDecimals={false} />
        <Tooltip content={<ChartTip />} />
        <Bar
          dataKey="value"
          name="Bookings"
          fill={chartColors.yellow}
          radius={[5, 5, 0, 0]}
          maxBarSize={26}
          animationDuration={900}
        />
      </BarChart>
    </ResponsiveContainer>
  );
}

export function BookingsBar({
  data = weeklyBookings,
  height = 240,
}: {
  data?: typeof weeklyBookings;
  height?: number;
}) {
  return (
    <ResponsiveContainer width="100%" height={height}>
      <BarChart
        data={data}
        barGap={4}
        margin={{ top: 8, right: 8, left: -22, bottom: 0 }}
      >
        <CartesianGrid {...grid} />
        <XAxis dataKey="day" {...axis} />
        <YAxis {...axis} />
        <Tooltip content={<ChartTip />} />
        <Legend
          iconType="circle"
          iconSize={8}
          wrapperStyle={{ fontSize: 12, paddingTop: 8 }}
        />
        <Bar
          dataKey="bookings"
          name="Bookings"
          fill={chartColors.yellow}
          radius={[5, 5, 0, 0]}
          maxBarSize={26}
          animationDuration={900}
        />
        <Bar
          dataKey="deliveries"
          name="Deliveries"
          fill={chartColors.green}
          radius={[5, 5, 0, 0]}
          maxBarSize={26}
          animationDuration={1100}
        />
      </BarChart>
    </ResponsiveContainer>
  );
}

export function FleetDonut({
  data = fleetData,
  height = 210,
}: {
  data?: { name: string; value: number; color: string }[];
  height?: number;
}) {
  return (
    <ResponsiveContainer width="100%" height={height}>
      <PieChart>
        <Pie
          data={data}
          dataKey="value"
          nameKey="name"
          innerRadius={62}
          outerRadius={88}
          paddingAngle={3}
          stroke="none"
          animationDuration={900}
        >
          {data.map((d) => (
            <Cell key={d.name} fill={d.color} />
          ))}
        </Pie>
        <Tooltip content={<ChartTip />} />
        <Legend
          iconType="circle"
          iconSize={8}
          wrapperStyle={{ fontSize: 11 }}
        />
      </PieChart>
    </ResponsiveContainer>
  );
}

export function BatteryChart({
  data = batteryHealthData,
  height = 220,
}: {
  data?: typeof batteryHealthData;
  height?: number;
}) {
  return (
    <ResponsiveContainer width="100%" height={height}>
      <BarChart data={data} layout="vertical" margin={{ left: 0, right: 14 }}>
        <CartesianGrid
          stroke="var(--border)"
          strokeDasharray="4 4"
          horizontal={false}
        />
        <XAxis type="number" {...axis} />
        <YAxis type="category" dataKey="range" width={72} {...axis} />
        <Tooltip content={<ChartTip />} />
        <Bar
          dataKey="bikes"
          name="Bikes"
          fill={chartColors.green}
          radius={[0, 5, 5, 0]}
          maxBarSize={14}
          animationDuration={900}
        />
      </BarChart>
    </ResponsiveContainer>
  );
}

export function GrowthChart({
  customers, area = false,
}: {
  area?: boolean;
  customers?: { joined: string }[];
}) {
  if (!customers || customers.some((c) => !c.joined))
    return <p>Registration dates unavailable.</p>;
  if (!customers.length) return <p>No customers found.</p>;
  const totals = new Map<string, number>();
  for (const { joined } of customers) {
    const month = joined.slice(0, 7);
    totals.set(month, (totals.get(month) ?? 0) + 1);
  }
  const Container = area ? AreaChart : LineChart;
  const Series = area ? Area : Line;
  const customerGrowthData = [...totals.keys()]
    .sort()
    .map((month) => ({ month, newUsers: totals.get(month) }));
  return (
    <ResponsiveContainer width="100%" height={240}>
      <Container
        data={customerGrowthData}
        margin={{ top: 8, right: 8, left: -22, bottom: 0 }}
      >
        <CartesianGrid {...grid} />
        <XAxis dataKey="month" {...axis} />
        <YAxis {...axis} />
        <Tooltip content={<ChartTip />} />
        <Legend
          iconType="circle"
          iconSize={8}
          wrapperStyle={{ fontSize: 12 }}
        />
        <Series
          type="monotone"
          dataKey="newUsers"
          fill={area ? chartColors.yellow : "none"}
          fillOpacity={0.28}
          name={area ? "New customers" : "New riders"}
          stroke={chartColors.yellowDark}
          strokeWidth={2.5}
          dot={{ r: 3 }}
        />
      </Container>
    </ResponsiveContainer>
  );
}

export function ComplaintsPie({ rows = [], groups, solid }: { rows?: { category: string }[]; groups?: {name: string; value: number}[]; solid?: boolean }) {
  const counts = new Map<string, number>();
  for (const row of rows) {
    const category = row.category || "Unspecified";
    counts.set(category, (counts.get(category) ?? 0) + 1);
  }
  for (const item of groups ?? []) if (item.value > 0) counts.set(item.name, item.value);
  if (!counts.size) return <p className="muted">No distribution available.</p>;
  const colors = [chartColors.yellow, chartColors.green, chartColors.dark, chartColors.red, chartColors.muted];
  const complaintData = Array.from(counts, ([name,value], i) => ({name,value,color:colors[i % colors.length]}));
  return (
    <ResponsiveContainer width="100%" height={210}>
      <PieChart>
        <Pie
          data={complaintData}
          dataKey="value"
          nameKey="name"
          innerRadius={solid ? 0 : 58}
          outerRadius={84}
          paddingAngle={3}
          stroke="none"
        >
          {complaintData.map((d) => (
            <Cell key={d.name} fill={d.color} />
          ))}
        </Pie>
        <Tooltip content={<ChartTip />} />
        <Legend
          iconType="circle"
          iconSize={8}
          wrapperStyle={{ fontSize: 11 }}
        />
      </PieChart>
    </ResponsiveContainer>
  );
}

export function PerformanceChart({
  series,
  label,
}: {
  series?: { day: string; value: number }[];
  label?: string;
}) {
  if (series && !series.length)
    return <p className="muted">No performance data available.</p>;
  return (
    <ResponsiveContainer width="100%" height={220}>
      <BarChart
        data={
          series ??
          deliveryPerformance.map(({ day, onTime }) => ({ day, value: onTime }))
        }
        margin={{ top: 8, right: 8, left: -24, bottom: 0 }}
      >
        <CartesianGrid {...grid} />
        <XAxis dataKey="day" {...axis} />
        <YAxis domain={series ? [0, "auto"] : [80, 100]} {...axis} />
        <Tooltip content={<ChartTip />} />
        <Bar
          dataKey="value"
          name={label ?? "On-time %"}
          fill={chartColors.green}
          radius={[5, 5, 0, 0]}
          maxBarSize={28}
        />
      </BarChart>
    </ResponsiveContainer>
  );
}

export function MaintenanceChart({ data = maintenanceCostData }: { data?: { month: string; cost: number }[] }) {
  return (
    <ResponsiveContainer width="100%" height={220}>
      <AreaChart
        data={data}
        margin={{ top: 8, right: 8, left: -18, bottom: 0 }}
      >
        <defs>
          <linearGradient id="maintFill" x1="0" y1="0" x2="0" y2="1">
            <stop
              offset="0%"
              stopColor={chartColors.yellowDark}
              stopOpacity={0.3}
            />
            <stop
              offset="100%"
              stopColor={chartColors.yellowDark}
              stopOpacity={0}
            />
          </linearGradient>
        </defs>
        <CartesianGrid {...grid} />
        <XAxis dataKey="month" {...axis} />
        <YAxis {...axis} tickFormatter={(v) => `${v / 1000}k`} />
        <Tooltip content={<ChartTip prefix="₹" />} />
        <Area
          type="monotone"
          dataKey="cost"
          name="Maintenance"
          stroke={chartColors.yellowDark}
          strokeWidth={2.5}
          fill="url(#maintFill)"
        />
      </AreaChart>
    </ResponsiveContainer>
  );
}

export function UtilizationGauge() {
  return (
    <ResponsiveContainer width="100%" height={180}>
      <RadialBarChart
        innerRadius="66%"
        outerRadius="100%"
        data={utilizationData}
        startAngle={210}
        endAngle={-30}
      >
        <PolarAngleAxis type="number" domain={[0, 100]} tick={false} />
        <RadialBar
          background={{ fill: "var(--track)" }}
          dataKey="value"
          cornerRadius={20}
          fill={chartColors.yellow}
        />
      </RadialBarChart>
    </ResponsiveContainer>
  );
}

export function EarningChart({
  data = weeklyBookings,
}: {
  data?: typeof weeklyBookings;
}) {
  const earnings = data.map((d) => ({
    day: d.day,
    earnings: d.deliveries * 118,
  }));
  return (
    <ResponsiveContainer width="100%" height={220}>
      <BarChart
        data={earnings}
        margin={{ top: 8, right: 8, left: -18, bottom: 0 }}
      >
        <CartesianGrid {...grid} />
        <XAxis dataKey="day" {...axis} />
        <YAxis {...axis} />
        <Tooltip content={<ChartTip prefix="₹" />} />
        <Bar
          dataKey="earnings"
          name="Earnings"
          fill={chartColors.yellow}
          radius={[5, 5, 0, 0]}
          maxBarSize={28}
        />
      </BarChart>
    </ResponsiveContainer>
  );
}

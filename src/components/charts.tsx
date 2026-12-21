"use client";
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  PieChart,
  Pie,
  Cell,
} from "recharts";
import { money } from "@/lib/utils";
export type Bucket = {
  period: string;
  fuel: number;
  maintenance: number;
  other: number;
  total: number;
};
const colors = { fuel: "#477fce", maintenance: "#4caf91", other: "#a18ac8", total: "#223e65" };
export function ExpenseChart({
  data,
  currency,
  exponent,
}: {
  data: Bucket[];
  currency: string;
  exponent: number;
}) {
  return (
    <div className="chart-container" role="img" aria-label="Expenses over the selected period">
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart
          data={data}
          margin={{ left: 0, right: 12, top: 12, bottom: 0 }}
          accessibilityLayer
        >
          <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="var(--border)" />
          <XAxis
            dataKey="period"
            tickLine={false}
            axisLine={false}
            fontSize={11}
            tickMargin={12}
            minTickGap={24}
          />
          <YAxis
            tickFormatter={(n) =>
              new Intl.NumberFormat("en", { notation: "compact" }).format(
                Number(n) / 10 ** exponent,
              )
            }
            tickLine={false}
            axisLine={false}
            fontSize={11}
            width={48}
          />
          <Tooltip
            contentStyle={{
              background: "var(--card)",
              border: "1px solid var(--border)",
              borderRadius: 8,
            }}
            formatter={(value) => money(Number(value), currency, exponent)}
          />
          {(["fuel", "maintenance", "other", "total"] as const).map((key) => (
            <Area
              key={key}
              type="monotone"
              dataKey={key}
              name={key[0]!.toUpperCase() + key.slice(1)}
              stroke={colors[key]}
              strokeWidth={key === "total" ? 2.5 : 1.5}
              fill={colors[key]}
              fillOpacity={key === "total" ? 0 : 0.06}
            />
          ))}
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}
export function DistributionChart({
  values,
  currency,
  exponent,
}: {
  values: { fuel: number; maintenance: number; other: number };
  currency: string;
  exponent: number;
}) {
  const data = (["fuel", "maintenance", "other"] as const).map((name) => ({
    name,
    value: values[name],
  }));
  const sum = data.reduce((s, v) => s + v.value, 0);
  return (
    <div className="distribution">
      <div className="donut">
        <ResponsiveContainer width="100%" height="100%">
          <PieChart>
            <Pie
              data={sum ? data : [{ name: "No expenses", value: 1 }]}
              dataKey="value"
              innerRadius={52}
              outerRadius={72}
              paddingAngle={3}
              stroke="none"
            >
              {(sum ? data : [{ name: "empty" }]).map((d, i) => (
                <Cell key={d.name} fill={sum ? Object.values(colors)[i] : "var(--border)"} />
              ))}
            </Pie>
          </PieChart>
        </ResponsiveContainer>
        <span>
          {sum ? "Spending" : "No data"}
          <strong>{sum ? "by category" : "yet"}</strong>
        </span>
      </div>
      <div className="distribution-legend">
        {data.map((d, i) => (
          <div key={d.name}>
            <span>
              <i style={{ background: Object.values(colors)[i] }} />
              {d.name[0]!.toUpperCase() + d.name.slice(1)}
            </span>
            <strong>{sum ? ((100 * d.value) / sum).toFixed(1) : "0"}%</strong>
            <small>{money(d.value, currency, exponent)}</small>
          </div>
        ))}
      </div>
    </div>
  );
}

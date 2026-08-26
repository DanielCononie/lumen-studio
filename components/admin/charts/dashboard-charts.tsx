"use client";

import * as React from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

import { Legend } from "@/components/admin/charts/chart-frame";

/**
 * Chart marks and axes.
 *
 * Recharts' defaults are the generic-dashboard look — heavy grids, boxed
 * tooltips, a dot on every point, saturated primaries. Everything below is a
 * deliberate override:
 *
 *   · horizontal grid lines only, in the hairline token — vertical rules add
 *     ink without adding information on a time axis
 *   · no axis lines; the grid already establishes the baseline
 *   · 4px rounded tops on bars, anchored square to the baseline
 *   · a 2px surface gap between adjacent bars, so neighbours never merge
 *   · no resting dots on the area — a dot appears only under the cursor
 *   · tooltip styled as a card in the studio's own tokens
 */

const SERIES_1 = "var(--color-chart-1)";
const SERIES_2 = "var(--color-chart-2)";

const AXIS = {
  stroke: "var(--color-line-strong)",
  tick: { fill: "var(--color-ink-muted)", fontSize: 11 },
  tickLine: false,
  axisLine: false,
} as const;

const GRID = {
  stroke: "var(--color-line)",
  strokeDasharray: "0",
  vertical: false,
} as const;

function TooltipCard({
  label,
  rows,
}: {
  label: string;
  rows: { name: string; value: string; color?: string }[];
}) {
  return (
    <div className="rounded-md border border-line bg-surface px-3 py-2 shadow-md">
      <p className="mb-1 text-xs font-medium text-ink">{label}</p>
      {rows.map((row) => (
        <p
          key={row.name}
          className="flex items-center gap-2 text-xs text-ink-muted"
        >
          {row.color && (
            <span
              aria-hidden
              className="size-2 rounded-[2px]"
              style={{ backgroundColor: row.color }}
            />
          )}
          {row.name}
          <span className="tnum ml-auto pl-3 font-medium text-ink">
            {row.value}
          </span>
        </p>
      ))}
    </div>
  );
}

/* --------------------------------------------------------------- revenue -- */

export function RevenueChart({
  data,
}: {
  data: { label: string; month: string; revenue: number }[];
}) {
  const latest = data.at(-1)?.month;

  return (
    <ResponsiveContainer width="100%" height={200}>
      <BarChart data={data} margin={{ top: 8, right: 12, bottom: 0, left: 4 }}>
        <CartesianGrid {...GRID} />
        <XAxis dataKey="label" {...AXIS} />
        <YAxis
          {...AXIS}
          width={44}
          tickFormatter={(value: number) => `$${Math.round(value / 1000)}k`}
        />
        <Tooltip
          cursor={{ fill: "var(--color-sand)", opacity: 0.5 }}
          content={({ active, payload, label }) =>
            active && payload?.length ? (
              <TooltipCard
                label={String(label)}
                rows={[
                  {
                    name: "Expected revenue",
                    value: `$${Number(payload[0].value).toLocaleString()}`,
                    color: SERIES_1,
                  },
                ]}
              />
            ) : null
          }
        />
        <Bar
          dataKey="revenue"
          radius={[4, 4, 0, 0]}
          maxBarSize={34}
          isAnimationActive={false}
        >
          {data.map((point) => (
            <Cell
              key={point.month}
              fill={SERIES_1}
              // The current month is incomplete; dim it so a partial bar
              // isn't read as a downturn.
              fillOpacity={point.month === latest ? 0.45 : 1}
            />
          ))}
        </Bar>
      </BarChart>
    </ResponsiveContainer>
  );
}

/* ---------------------------------------------------------- appointments -- */

/**
 * A line, not a filled area — and deliberately not anchored at zero.
 *
 * A filled area encodes magnitude in the area itself, so it has to start at
 * zero or it overstates the difference between points. A line encodes only
 * position, so a tightened domain is legitimate — and necessary here: these
 * months run 128–158, and against a zero baseline a real 23% rise flattens
 * into a straight line that says nothing.
 *
 * The y-axis is labelled and the numbers are one click away, so nobody reads
 * the slope as bigger than it is.
 */
export function AppointmentsChart({
  data,
}: {
  data: { label: string; month: string; kept: number }[];
}) {
  return (
    <ResponsiveContainer width="100%" height={200}>
      <LineChart data={data} margin={{ top: 12, right: 16, bottom: 0, left: 4 }}>
        <CartesianGrid {...GRID} />
        <XAxis dataKey="label" {...AXIS} />
        <YAxis
          {...AXIS}
          width={34}
          domain={["dataMin - 12", "dataMax + 8"]}
          allowDecimals={false}
        />
        <Tooltip
          cursor={{ stroke: "var(--color-line-strong)", strokeWidth: 1 }}
          content={({ active, payload, label }) =>
            active && payload?.length ? (
              <TooltipCard
                label={String(label)}
                rows={[
                  {
                    name: "Appointments",
                    value: String(payload[0].value),
                    color: SERIES_1,
                  },
                ]}
              />
            ) : null
          }
        />
        <Line
          type="monotone"
          dataKey="kept"
          stroke={SERIES_1}
          strokeWidth={2}
          // A 2px surface ring keeps a marker readable where it sits on the line.
          dot={{ r: 3, fill: SERIES_1, strokeWidth: 2, stroke: "var(--color-surface)" }}
          activeDot={{ r: 5, strokeWidth: 2, stroke: "var(--color-surface)" }}
          isAnimationActive={false}
        />
      </LineChart>
    </ResponsiveContainer>
  );
}

/* -------------------------------------------------------------- services -- */

/**
 * Nominal categories, so every bar takes the same hue.
 *
 * Colouring each service differently would spend the identity channel
 * re-encoding what the bar length already says, and would imply a grouping
 * that doesn't exist.
 */
export function ServicesChart({
  data,
}: {
  data: { name: string; bookings: number; revenue: number }[];
}) {
  return (
    <ResponsiveContainer width="100%" height={Math.max(200, data.length * 42)}>
      <BarChart
        data={data}
        layout="vertical"
        margin={{ top: 4, right: 16, bottom: 0, left: 4 }}
      >
        <CartesianGrid {...GRID} horizontal={false} vertical />
        <XAxis type="number" {...AXIS} />
        <YAxis
          type="category"
          dataKey="name"
          {...AXIS}
          // Wide enough for "Signature Cut & Finish" on one line — wrapping a
          // category label costs more room than the gutter it saves.
          width={158}
          tick={{ fill: "var(--color-ink-soft)", fontSize: 11 }}
        />
        <Tooltip
          cursor={{ fill: "var(--color-sand)", opacity: 0.5 }}
          content={({ active, payload }) =>
            active && payload?.length ? (
              <TooltipCard
                label={String(payload[0].payload.name)}
                rows={[
                  {
                    name: "Bookings",
                    value: String(payload[0].payload.bookings),
                    color: SERIES_1,
                  },
                  {
                    name: "Revenue",
                    value: `$${Number(payload[0].payload.revenue).toLocaleString()}`,
                  },
                ]}
              />
            ) : null
          }
        />
        <Bar
          dataKey="bookings"
          fill={SERIES_1}
          radius={[0, 4, 4, 0]}
          maxBarSize={18}
          isAnimationActive={false}
        />
      </BarChart>
    </ResponsiveContainer>
  );
}

/* ------------------------------------------------------------- weekdays -- */

export function WeekdayChart({
  data,
}: {
  data: { label: string; bookings: number }[];
}) {
  return (
    <ResponsiveContainer width="100%" height={272}>
      <BarChart data={data} margin={{ top: 8, right: 12, bottom: 0, left: 4 }}>
        <CartesianGrid {...GRID} />
        <XAxis dataKey="label" {...AXIS} />
        <YAxis {...AXIS} width={32} />
        <Tooltip
          cursor={{ fill: "var(--color-sand)", opacity: 0.5 }}
          content={({ active, payload, label }) =>
            active && payload?.length ? (
              <TooltipCard
                label={String(label)}
                rows={[
                  {
                    name: "Appointments",
                    value: String(payload[0].value),
                    color: SERIES_1,
                  },
                ]}
              />
            ) : null
          }
        />
        <Bar
          dataKey="bookings"
          fill={SERIES_1}
          radius={[4, 4, 0, 0]}
          maxBarSize={30}
          isAnimationActive={false}
        />
      </BarChart>
    </ResponsiveContainer>
  );
}

/* ------------------------------------------------------------ split bar -- */

/**
 * Two parts of a whole, as one bar.
 *
 * A pie would need a legend and a protractor to compare two slices; a single
 * split bar with both values written on it is read at a glance. The 2px gap
 * between segments keeps them from merging into one shape.
 */
export function SplitBar({
  segments,
}: {
  segments: { label: string; value: number; color: string }[];
}) {
  const total = segments.reduce((sum, segment) => sum + segment.value, 0);
  if (total === 0) {
    return <p className="px-3 py-6 text-sm text-ink-muted">No bookings yet.</p>;
  }

  return (
    <div className="space-y-3 px-3">
      <div className="flex h-9 gap-0.5 overflow-hidden rounded-md">
        {segments.map((segment) => {
          const share = (segment.value / total) * 100;
          return (
            <div
              key={segment.label}
              className="flex items-center justify-center first:rounded-l-md last:rounded-r-md"
              style={{ width: `${share}%`, backgroundColor: segment.color }}
              title={`${segment.label}: ${segment.value}`}
            >
              {share >= 10 && (
                <span className="tnum text-xs font-semibold text-ink-inverse">
                  {Math.round(share)}%
                </span>
              )}
            </div>
          );
        })}
      </div>

      <Legend items={segments.map(({ label, color }) => ({ label, color }))} />

      <dl className="grid grid-cols-2 gap-2">
        {segments.map((segment) => (
          <div key={segment.label}>
            <dt className="text-[0.625rem] uppercase tracking-wide text-ink-muted">
              {segment.label}
            </dt>
            <dd className="tnum text-sm font-medium text-ink">
              {segment.value.toLocaleString()}
            </dd>
          </div>
        ))}
      </dl>
    </div>
  );
}

export { SERIES_1, SERIES_2 };

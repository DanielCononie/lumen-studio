import * as React from "react";

import { cn } from "@/lib/utils";

/**
 * The shared anatomy around every chart: title, optional subtitle, an optional
 * legend row, and the plot area.
 *
 * Text here always wears text tokens — never a series colour. A coloured swatch
 * beside a label carries identity; colouring the words as well spends contrast
 * for nothing and makes the label harder to read.
 */
export function ChartFrame({
  title,
  subtitle,
  legend,
  action,
  children,
  className,
}: {
  title: string;
  subtitle?: string;
  legend?: React.ReactNode;
  action?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <section
      className={cn(
        "flex flex-col rounded-lg border border-line bg-surface",
        className,
      )}
    >
      <header className="flex flex-wrap items-start justify-between gap-3 px-5 pb-3 pt-4">
        <div>
          {/* h2: a chart is a section of the page, directly under its h1. */}
          <h2 className="text-[0.9375rem] font-semibold text-ink">{title}</h2>
          {subtitle && (
            <p className="mt-0.5 text-xs text-ink-muted">{subtitle}</p>
          )}
        </div>
        {action}
      </header>

      {legend && <div className="px-5 pb-3">{legend}</div>}

      <div className="min-w-0 flex-1 px-2 pb-3">{children}</div>
    </section>
  );
}

/**
 * A legend is present whenever two or more series share a plot — identity must
 * never rest on colour alone. A single-series chart has none: its title
 * already names what the marks are.
 */
export function Legend({
  items,
}: {
  items: { label: string; color: string }[];
}) {
  return (
    <ul className="flex flex-wrap items-center gap-x-4 gap-y-1.5">
      {items.map((item) => (
        <li
          key={item.label}
          className="flex items-center gap-1.5 text-xs text-ink-muted"
        >
          <span
            aria-hidden
            className="size-2.5 rounded-[3px]"
            style={{ backgroundColor: item.color }}
          />
          {item.label}
        </li>
      ))}
    </ul>
  );
}

/**
 * A plain-text equivalent of the plot.
 *
 * This is the accessibility fallback the colour rules assume exists, and it is
 * also what makes a figure checkable — a reader who doubts a bar can read the
 * number. Collapsed by default so it doesn't compete with the chart.
 */
export function ChartTable({
  caption,
  columns,
  rows,
}: {
  caption: string;
  columns: string[];
  rows: (string | number)[][];
}) {
  return (
    <details className="group px-5 pb-4">
      <summary className="cursor-pointer list-none text-xs text-ink-muted transition-colors hover:text-ink">
        <span className="underline decoration-line-strong underline-offset-2 group-open:hidden">
          Show the numbers
        </span>
        <span className="hidden underline decoration-line-strong underline-offset-2 group-open:inline">
          Hide the numbers
        </span>
      </summary>

      <div className="mt-3 overflow-x-auto">
        <table className="w-full border-collapse text-xs">
          <caption className="sr-only">{caption}</caption>
          <thead>
            <tr className="border-b border-line text-left">
              {columns.map((column, index) => (
                <th
                  key={column}
                  scope="col"
                  className={cn(
                    "py-1.5 pr-4 font-medium text-ink-muted",
                    index > 0 && "text-right",
                  )}
                >
                  {column}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={String(row[0])} className="border-b border-line/60 last:border-0">
                {row.map((cell, index) => (
                  <td
                    key={index}
                    className={cn(
                      "py-1.5 pr-4 text-ink",
                      index > 0 && "tnum text-right",
                    )}
                  >
                    {cell}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </details>
  );
}

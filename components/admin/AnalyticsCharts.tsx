"use client";

import React, { useState } from "react";

export interface TimeSeriesPoint {
  label: string;
  visits: number;
  clickbacks: number;
  productViews: number;
  orders: number;
  revenue: number;
}

export interface FunnelStep {
  step: string;
  count: number;
}

/**
 * Interactive SVG area/bar trend chart showing Visits vs Clickbacks vs Product Views.
 * Built without third-party chart dependencies to keep bundle slim and match
 * TouchGift Burgundy & Gold palette.
 */
export function TrafficTrendChart({ data }: { data: TimeSeriesPoint[] }) {
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);

  if (!data.length) {
    return (
      <div className="h-56 flex items-center justify-center text-sm text-gray-400">
        Waiting for traffic telemetry…
      </div>
    );
  }

  const width = 760;
  const height = 220;
  const padL = 36;
  const padR = 14;
  const padT = 16;
  const padB = 28;
  const plotW = width - padL - padR;
  const plotH = height - padT - padB;

  const maxVal = Math.max(
    4,
    ...data.map((d) => Math.max(d.visits, d.clickbacks, d.productViews))
  );

  const xAt = (i: number) =>
    data.length === 1 ? padL + plotW / 2 : padL + (i / (data.length - 1)) * plotW;
  const yAt = (v: number) => padT + plotH - (v / maxVal) * plotH;

  const buildPath = (key: "visits" | "clickbacks" | "productViews") =>
    data
      .map((d, i) => `${i === 0 ? "M" : "L"}${xAt(i).toFixed(1)},${yAt(d[key]).toFixed(1)}`)
      .join(" ");

  const visitsArea = `${buildPath("visits")} L${xAt(data.length - 1).toFixed(1)},${(
    padT + plotH
  ).toFixed(1)} L${xAt(0).toFixed(1)},${(padT + plotH).toFixed(1)} Z`;

  const gridTicks = [0, 0.5, 1].map((ratio) => ({
    y: padT + plotH * (1 - ratio),
    val: Math.round(maxVal * ratio),
  }));

  const labelStep = Math.max(1, Math.ceil(data.length / 7));
  const activePoint = hoverIdx !== null ? data[hoverIdx] : null;

  return (
    <div className="relative">
      <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
        <div className="flex items-center gap-4 text-xs font-medium text-gray-600">
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-[#9B1B5A]" />
            Page Visits
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-[#D4A853]" />
            Clickbacks
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-emerald-600" />
            Product Views
          </span>
        </div>

        {activePoint && (
          <div className="text-xs bg-[#1A000A] text-white px-3 py-1 rounded-full flex items-center gap-3 shadow-sm">
            <span className="font-semibold text-[#D4A853]">{activePoint.label}</span>
            <span>{activePoint.visits} visits</span>
            <span>{activePoint.clickbacks} clickbacks</span>
            <span>{activePoint.orders} orders</span>
          </div>
        )}
      </div>

      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="w-full h-44 sm:h-56 overflow-visible select-none"
        onMouseLeave={() => setHoverIdx(null)}
      >
        <defs>
          <linearGradient id="tgVisitsFill" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#9B1B5A" stopOpacity="0.24" />
            <stop offset="100%" stopColor="#9B1B5A" stopOpacity="0.01" />
          </linearGradient>
        </defs>

        {gridTicks.map((t) => (
          <g key={t.val}>
            <line
              x1={padL}
              x2={width - padR}
              y1={t.y}
              y2={t.y}
              stroke="#E7E5E4"
              strokeDasharray="3 3"
            />
            <text
              x={padL - 8}
              y={t.y + 4}
              textAnchor="end"
              className="fill-gray-400 text-[10px]"
            >
              {t.val}
            </text>
          </g>
        ))}

        {/* Area & Curves */}
        <path d={visitsArea} fill="url(#tgVisitsFill)" />
        <path d={buildPath("visits")} fill="none" stroke="#9B1B5A" strokeWidth="2.5" strokeLinejoin="round" />
        <path d={buildPath("clickbacks")} fill="none" stroke="#D4A853" strokeWidth="2.2" strokeLinejoin="round" />
        <path d={buildPath("productViews")} fill="none" stroke="#059669" strokeWidth="1.8" strokeDasharray="4 3" />

        {/* X Labels + Hover Columns */}
        {data.map((d, i) => {
          const x = xAt(i);
          const colW = data.length > 1 ? plotW / (data.length - 1) : plotW;
          const isHovered = hoverIdx === i;
          return (
            <g key={d.label + i}>
              {i % labelStep === 0 && (
                <text
                  x={x}
                  y={height - 6}
                  textAnchor="middle"
                  className="fill-gray-400 text-[10px]"
                >
                  {d.label}
                </text>
              )}
              {isHovered && (
                <>
                  <line
                    x1={x}
                    x2={x}
                    y1={padT}
                    y2={padT + plotH}
                    stroke="#9B1B5A"
                    strokeOpacity="0.35"
                    strokeDasharray="2 2"
                  />
                  <circle cx={x} cy={yAt(d.visits)} r="4.5" fill="#9B1B5A" stroke="#fff" strokeWidth="2" />
                  <circle cx={x} cy={yAt(d.clickbacks)} r="4" fill="#D4A853" stroke="#fff" strokeWidth="2" />
                </>
              )}
              <rect
                x={Math.max(padL, x - colW / 2)}
                y={padT}
                width={Math.max(12, colW)}
                height={plotH}
                fill="transparent"
                onMouseEnter={() => setHoverIdx(i)}
              />
            </g>
          );
        })}
      </svg>
    </div>
  );
}

/**
 * Horizontal conversion funnel showing drop-off from Visits down to Orders Placed.
 */
export function ConversionFunnel({ steps }: { steps: FunnelStep[] }) {
  const max = Math.max(1, ...steps.map((s) => s.count));

  return (
    <div className="space-y-3">
      {steps.map((s, idx) => {
        const pctOfMax = Math.round((s.count / max) * 100);
        const prevCount = idx > 0 ? steps[idx - 1].count : null;
        const stepRate =
          prevCount && prevCount > 0 ? `${Math.round((s.count / prevCount) * 100)}% from prev` : "100% entry";
        return (
          <div key={s.step}>
            <div className="flex items-center justify-between text-xs mb-1">
              <span className="font-semibold text-gray-800">{s.step}</span>
              <span className="text-gray-500">
                <strong className="text-gray-900 mr-1.5">{s.count.toLocaleString()}</strong>
                <span className="text-[11px] text-gray-400">({stepRate})</span>
              </span>
            </div>
            <div className="h-2.5 w-full bg-stone-100 rounded-full overflow-hidden">
              <div
                className="h-full rounded-full transition-all duration-500"
                style={{
                  width: `${Math.max(s.count > 0 ? 4 : 0, pctOfMax)}%`,
                  background:
                    idx === steps.length - 1
                      ? "#059669"
                      : idx === 0
                      ? "#1A000A"
                      : "linear-gradient(90deg, #9B1B5A 0%, #D4A853 100%)",
                }}
              />
            </div>
          </div>
        );
      })}
    </div>
  );
}

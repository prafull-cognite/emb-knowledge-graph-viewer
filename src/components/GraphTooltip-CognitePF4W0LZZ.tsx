/**
 * GraphTooltip – floating HTML overlay shown on hover over nodes/edges.
 * Positioned near the cursor, avoids viewport overflow.
 */

import { useMemo } from "react";
import { getViewColour } from "@/lib/graphTypes";
import type { ColourAssignment } from "@/lib/visual-encoding/colourAssignment";

import type { TooltipData } from "./GraphCanvas";

interface GraphTooltipProps {
  data: TooltipData;
  isDark: boolean;
  containerRef: React.RefObject<HTMLDivElement | null>;
  colourAssignment?: ColourAssignment | null;
}

export function GraphTooltip({ data, isDark, containerRef, colourAssignment }: GraphTooltipProps) {
  const colourFor = (vt: string): string =>
    colourAssignment?.colorForViewType(vt) ?? getViewColour(vt);
  const topProps = useMemo(() => {
    const entries: Array<{ key: string; value: string }> = [];
    for (const props of Object.values(data.properties)) {
      for (const [key, value] of Object.entries(props)) {
        if (value == null) continue;
        if (key === "name" || key === "description" || key === "title") {
          const str = typeof value === "string" ? value : String(value);
          if (str.trim()) {
            entries.push({ key, value: str.length > 60 ? str.slice(0, 57) + "..." : str });
          }
        }
        if (entries.length >= 2) break;
      }
      if (entries.length >= 2) break;
    }
    return entries;
  }, [data.properties]);

  const containerEl = containerRef.current;
  if (!containerEl) return null;

  const containerWidth = containerEl.clientWidth;
  const containerHeight = containerEl.clientHeight;

  // Position tooltip near cursor, flip if near edge
  let x = data.x + 14;
  let y = data.y - 8;
  const tooltipW = 240;
  const tooltipH = 80;

  if (x + tooltipW > containerWidth - 12) x = data.x - tooltipW - 14;
  if (y + tooltipH > containerHeight - 12) y = data.y - tooltipH - 8;
  if (x < 8) x = 8;
  if (y < 8) y = 8;

  return (
    <div
      className="pointer-events-none absolute z-50 max-w-[240px] rounded-lg border px-3 py-2 shadow-lg"
      style={{
        left: x,
        top: y,
        backgroundColor: isDark ? "rgba(15,23,42,0.96)" : "rgba(255,255,255,0.97)",
        borderColor: isDark ? "rgba(51,65,85,0.5)" : "rgba(226,232,240,0.8)",
      }}
    >
      {/* Label */}
      <p
        className="text-xs font-semibold leading-tight"
        style={{ color: isDark ? "#F8FAFC" : "#111827" }}
      >
        {data.label}
      </p>

      {/* Edge: source → target */}
      {data.type === "edge" && data.sourceLabel && data.targetLabel && (
        <p className="mt-0.5 text-[10px]" style={{ color: isDark ? "#94A3B8" : "#64748B" }}>
          {data.sourceLabel} → {data.targetLabel}
        </p>
      )}

      {/* View type badges */}
      {data.type === "node" && data.viewTypes.length > 0 && (
        <div className="mt-1 flex flex-wrap gap-1">
          {data.viewTypes.slice(0, 3).map((vt) => (
            <span
              key={vt}
              className="inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[10px] font-medium"
              style={{
                backgroundColor: isDark ? "rgba(30,41,59,0.8)" : "rgba(241,245,249,0.9)",
                color: isDark ? "#CBD5E1" : "#475569",
              }}
            >
              <span
                className="inline-block h-1.5 w-1.5 rounded-full"
                style={{ backgroundColor: colourFor(vt) }}
              />
              {vt}
            </span>
          ))}
        </div>
      )}

      {/* Top properties */}
      {topProps.length > 0 && (
        <div className="mt-1.5 space-y-0.5">
          {topProps.map(({ key, value }) => (
            <p
              key={key}
              className="text-[10px] leading-snug"
              style={{ color: isDark ? "#94A3B8" : "#64748B" }}
            >
              <span className="font-medium" style={{ color: isDark ? "#CBD5E1" : "#334155" }}>
                {key}:
              </span>{" "}
              {value}
            </p>
          ))}
        </div>
      )}
    </div>
  );
}

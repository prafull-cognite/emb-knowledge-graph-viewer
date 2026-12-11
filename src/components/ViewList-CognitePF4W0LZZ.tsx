/**
 * ViewList – displays the views in a data model, classified as node/edge views.
 * Allows selecting a view to search or filter by.
 */

import { useMemo } from "react";

import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Separator } from "@/components/ui/separator";
import type { ViewDefinition } from "@/lib/graphTypes";
import { getViewColour } from "@/lib/graphTypes";
import {
  buildColourAssignment,
  type ColourAssignment,
} from "@/lib/visual-encoding/colourAssignment";

interface ViewListProps {
  nodeViews: ViewDefinition[];
  edgeViews: ViewDefinition[];
  selectedView: ViewDefinition | null;
  onSelectView: (view: ViewDefinition) => void;
  isLoading: boolean;
}

export function ViewList({
  nodeViews,
  edgeViews,
  selectedView,
  onSelectView,
  isLoading,
}: ViewListProps) {
  const colourAssignment = useMemo(
    () => buildColourAssignment([...nodeViews, ...edgeViews]),
    [nodeViews, edgeViews],
  );

  if (isLoading) {
    return (
      <div className="py-4 text-center text-xs text-foreground/60">
        Loading views...
      </div>
    );
  }

  if (nodeViews.length === 0 && edgeViews.length === 0) {
    return (
      <div className="py-4 text-center text-xs text-foreground/60">
        Select a Data Model to see views
      </div>
    );
  }

  return (
    <ScrollArea className="h-[calc(100%-2rem)]">
      <div className="space-y-3 pr-2">
        {nodeViews.length > 0 && (
          <div>
            <h4 className="mb-1.5 text-[10px] font-semibold uppercase tracking-wider text-foreground/60">
              Node Views
            </h4>
            <div className="space-y-0.5">
              {nodeViews.map((view) => (
                <ViewItem
                  key={`${view.space}/${view.externalId}/${view.version}`}
                  view={view}
                  colourAssignment={colourAssignment}
                  isSelected={
                    selectedView?.externalId === view.externalId &&
                    selectedView?.space === view.space &&
                    selectedView?.version === view.version
                  }
                  onClick={() => onSelectView(view)}
                />
              ))}
            </div>
          </div>
        )}

        {edgeViews.length > 0 && (
          <>
            <Separator />
            <div>
              <h4 className="mb-1.5 text-[10px] font-semibold uppercase tracking-wider text-foreground/60">
                Edge Views
              </h4>
              <div className="space-y-0.5">
                {edgeViews.map((view) => (
                  <ViewItem
                    key={`${view.space}/${view.externalId}/${view.version}`}
                    view={view}
                    colourAssignment={colourAssignment}
                    isSelected={
                      selectedView?.externalId === view.externalId &&
                      selectedView?.space === view.space &&
                      selectedView?.version === view.version
                    }
                    onClick={() => onSelectView(view)}
                  />
                ))}
              </div>
            </div>
          </>
        )}
      </div>
    </ScrollArea>
  );
}

function ViewItem({
  view,
  isSelected,
  onClick,
  colourAssignment,
}: {
  view: ViewDefinition;
  isSelected: boolean;
  onClick: () => void;
  colourAssignment: ColourAssignment;
}) {
  const colour =
    colourAssignment.entryForViewType(
      `${view.space}/${view.externalId}/${view.version}`,
    )?.color ?? getViewColour(view.externalId);
  const propCount = Object.keys(view.properties).length;

  return (
    <button
      type="button"
      onClick={onClick}
      className={`flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left text-xs transition-colors ${
        isSelected
          ? "bg-accent text-accent-foreground"
          : "hover:bg-muted-background/50"
      }`}
    >
      <span
        className="h-2.5 w-2.5 shrink-0 rounded-full"
        style={{ backgroundColor: colour }}
      />
      <span className="flex-1 truncate font-medium">
        {view.name || view.externalId}
      </span>
      <Badge variant="secondary" className="h-4 px-1 text-[10px]">
        {propCount}
      </Badge>
    </button>
  );
}

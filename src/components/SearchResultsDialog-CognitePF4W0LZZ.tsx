/**
 * SearchResultsDialog – modal dialog that displays search results
 * and allows the user to select a single node as origin.
 */

import { useState, useCallback } from "react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import type { GraphNode } from "@/lib/graphTypes";
import { getViewColour } from "@/lib/graphTypes";
import { appConfig } from "@/lib/appConfig";
import type { ColourAssignment } from "@/lib/visual-encoding/colourAssignment";

interface SearchResultsDialogProps {
  /** Whether the dialog is open. */
  open: boolean;
  /** Callback to close the dialog. */
  onOpenChange: (open: boolean) => void;
  /** The search results to display. */
  results: GraphNode[];
  /** The search query that produced these results. */
  query: string;
  /** Called with the selected node when the user confirms. */
  onConfirm: (selectedNodes: GraphNode[]) => void;
  /** Whether the nodes are being loaded (enrich / expand). */
  isLoading?: boolean;
  colourAssignment?: ColourAssignment | null;
}

export function SearchResultsDialog({
  open,
  onOpenChange,
  results,
  query,
  onConfirm,
  isLoading,
  colourAssignment,
}: SearchResultsDialogProps) {
  const colourFor = (vt: string): string =>
    colourAssignment?.colorForViewType(vt) ?? getViewColour(vt);
  const [selectedId, setSelectedId] = useState<string | null>(null);

  // Reset selection when results change
  const resultKey = results.map((n) => n.id).join(",");
  const [prevResultKey, setPrevResultKey] = useState(resultKey);
  if (resultKey !== prevResultKey) {
    setPrevResultKey(resultKey);
    setSelectedId(null);
  }

  const selectNode = useCallback((nodeId: string) => {
    setSelectedId((prev) => (prev === nodeId ? null : nodeId));
  }, []);

  const handleConfirm = useCallback(() => {
    const node = results.find((n) => n.id === selectedId);
    if (node) {
      onConfirm([node]);
    }
  }, [selectedId, results, onConfirm]);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-xl sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle className="text-base">
            Search Results
            {query && (
              <span className="ml-2 font-normal text-foreground/60">
                "{query}"
              </span>
            )}
          </DialogTitle>
          <DialogDescription>
            {results.length >= appConfig.search.resultLimit && !query ? (
              <span className="text-amber-500 dark:text-amber-400">
                Showing first {appConfig.search.resultLimit} results. Add a keyword and search again to narrow down.
              </span>
            ) : results.length >= appConfig.search.resultLimit && query ? (
              <>Found {results.length} results. <span className="text-foreground/60">Try a more specific keyword.</span></>
            ) : (
              <>Found {results.length} result{results.length !== 1 ? "s" : ""}. Select one to use as origin.</>
            )}
          </DialogDescription>
        </DialogHeader>

        {/* Results list */}
        <ScrollArea className="max-h-[400px]">
          <div className="space-y-0.5 pr-3">
            {results.map((node, index) => {
              const isSelected = selectedId === node.id;
              const primaryView = node.viewTypes[0] ?? "unknown";
              const colour = colourFor(primaryView);

              return (
                <button
                  key={node.id}
                  type="button"
                  onClick={() => selectNode(node.id)}
                  className={`flex w-full items-center gap-3 rounded-md px-3 py-2 text-left transition-colors hover:bg-muted-background/50 ${
                    isSelected
                      ? "bg-primary/5 ring-1 ring-primary/20"
                      : ""
                  }`}
                >
                  {/* Radio indicator */}
                  <span
                    className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full border-2 transition-colors ${
                      isSelected
                        ? "border-primary"
                        : "border-input"
                    }`}
                  >
                    {isSelected && (
                      <span className="h-2.5 w-2.5 rounded-full bg-primary-background" />
                    )}
                  </span>

                  {/* Index */}
                  <span className="w-5 shrink-0 text-right text-[10px] tabular-nums text-foreground/60">
                    {index + 1}
                  </span>

                  {/* View type indicator */}
                  <span
                    className="h-2.5 w-2.5 shrink-0 rounded-full"
                    style={{ backgroundColor: colour }}
                  />

                  {/* Node info */}
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-sm font-medium">
                      {node.label}
                    </div>
                    <div className="truncate text-[10px] text-foreground/60">
                      {node.space} / {node.externalId}
                    </div>
                  </div>

                  {/* View badges */}
                  <div className="flex shrink-0 gap-1">
                    {node.viewTypes.slice(0, 2).map((vt) => (
                      <Badge
                        key={vt}
                        variant="secondary"
                        className="h-4 px-1.5 text-[9px]"
                        style={{
                          borderLeft: `2px solid ${colourFor(vt)}`,
                        }}
                      >
                        {vt.split("/")[0]}
                      </Badge>
                    ))}
                  </div>
                </button>
              );
            })}
          </div>
        </ScrollArea>

        <DialogFooter className="gap-2 sm:gap-0">
          <Button
            variant="outline"
            size="sm"
            onClick={() => onOpenChange(false)}
            disabled={isLoading}
          >
            Cancel
          </Button>
          <Button
            size="sm"
            onClick={handleConfirm}
            disabled={!selectedId || isLoading}
          >
            {isLoading ? (
              <>
                <span className="mr-2 h-3 w-3 animate-spin rounded-full border-2 border-current border-t-transparent" />
                Loading...
              </>
            ) : (
              "Set as origin"
            )}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

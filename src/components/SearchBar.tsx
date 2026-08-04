/**
 * SearchBar – search for nodes by text within a selected View.
 *
 * Neo4j Bloom-inspired: select a view type, then type a query to find nodes.
 */

import { useState, useCallback } from "react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import type { ViewDefinition } from "@/lib/graphTypes";

interface SearchBarProps {
  selectedView: ViewDefinition | null;
  onSearch: (query: string) => void;
  isLoading: boolean;
}

export function SearchBar({
  selectedView,
  onSearch,
  isLoading,
}: SearchBarProps) {
  const [query, setQuery] = useState("");

  const handleSearch = useCallback(() => {
    if (!selectedView) return;
    onSearch(query);
  }, [query, selectedView, onSearch]);

  const handleKeyDown = useCallback(
    (e: React.KeyboardEvent) => {
      if (e.key === "Enter") {
        handleSearch();
      }
    },
    [handleSearch],
  );

  return (
    <div className="space-y-1.5">
      {selectedView && (
        <div className="flex items-center gap-1">
          <span className="text-[10px] text-foreground/60">Searching in:</span>
          <Badge variant="outline" className="h-4 px-1.5 text-[10px]">
            {selectedView.name || selectedView.externalId}
          </Badge>
        </div>
      )}
      <div className="flex gap-1">
        <Input
          placeholder={
            selectedView
              ? "Search nodes..."
              : "Select a view first"
          }
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          onKeyDown={handleKeyDown}
          disabled={!selectedView || isLoading}
          className="h-8 text-xs"
        />
        <Button
          size="sm"
          onClick={handleSearch}
          disabled={!selectedView || isLoading}
          className="h-8 px-3 text-xs"
        >
          {isLoading ? "..." : "Search"}
        </Button>
      </div>
    </div>
  );
}

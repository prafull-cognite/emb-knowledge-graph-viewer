/**
 * CommandBar - top navigation bar with data model selector, view selector,
 * search, origin history, panel toggles, and theme switch.
 */

import { useState, useCallback, useMemo } from "react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectItemText,
  SelectLabel,
  SelectPrimitive,
  SelectSeparator,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Search,
  PanelLeft,
  PanelRight,
  Sun,
  Moon,
  Monitor,
  Trash2,
  Share2,
  History,
  Settings,
  Layers,
} from "lucide-react";
import type {
  DataModelInfo,
  ViewDefinition,
  OriginEntry,
} from "@/lib/graphTypes";
import { isCogniteCore3DView } from "@/lib/graphTypes";
import type { Theme } from "@/hooks/useTheme";

interface CommandBarProps {
  // Data Model
  dataModels: DataModelInfo[];
  selectedModel: DataModelInfo | null;
  onSelectModel: (model: DataModelInfo) => void;
  isLoadingModels: boolean;

  // Views
  views: ViewDefinition[];
  selectedView: ViewDefinition | null;
  onSelectView: (view: ViewDefinition) => void;
  isLoadingViews: boolean;

  // Search
  onSearch: (query: string) => void;
  isSearching: boolean;

  // Graph info
  nodeCount: number;
  edgeCount: number;
  onClearGraph: () => void;

  // Panel toggles
  isSidebarOpen: boolean;
  onToggleSidebar: () => void;
  isPropertyPanelOpen: boolean;
  onTogglePropertyPanel: () => void;

  // Theme
  theme: Theme;
  onSetTheme: (t: Theme) => void;

  // Origin history
  originHistory: OriginEntry[];
  onSelectOrigin: (entry: OriginEntry) => void;
  onClearOriginHistory: () => void;

  // Settings
  onOpenSettings: () => void;
  onOpenGraphSettings?: () => void;
  isGraphSettingsOpen?: boolean;

  // Landing navigation
  onNavigateToLanding?: () => void;
}

export function CommandBar({
  dataModels,
  selectedModel,
  onSelectModel,
  isLoadingModels,
  views,
  selectedView,
  onSelectView,
  isLoadingViews,
  onSearch,
  isSearching,
  nodeCount,
  edgeCount,
  onClearGraph,
  isSidebarOpen,
  onToggleSidebar,
  isPropertyPanelOpen,
  onTogglePropertyPanel,
  theme,
  onSetTheme,
  originHistory,
  onSelectOrigin,
  onClearOriginHistory,
  onOpenSettings,
  onOpenGraphSettings,
  isGraphSettingsOpen,
  onNavigateToLanding,
}: CommandBarProps) {
  const [query, setQuery] = useState("");
  const [showCoreViews, setShowCoreViews] = useState(false);

  const makeModelKey = (dm: DataModelInfo) =>
    `${dm.space}/${dm.externalId}/${dm.version}`;

  const makeViewKey = (v: ViewDefinition) =>
    `${v.space}/${v.externalId}/${v.version}`;

  // Only show node views in the dropdown (edge views are not searchable)
  // Also exclude CogniteCore 3D/image views unless the user opts in
  const nodeViews = useMemo(
    () =>
      views.filter(
        (v) =>
          v.usedFor !== "edge" &&
          (showCoreViews || !isCogniteCore3DView(v.space, v.externalId)),
      ),
    [views, showCoreViews],
  );

  // CogniteCore 3D/image views available as an optional expansion
  const coreViews = useMemo(
    () =>
      views.filter(
        (v) => v.usedFor !== "edge" && isCogniteCore3DView(v.space, v.externalId),
      ),
    [views],
  );
  const handleSearch = useCallback(() => {
    if (!selectedView) return;
    onSearch(query);
  }, [query, selectedView, onSearch]);

  const handleKeyDown = useCallback(
    (e: React.KeyboardEvent) => {
      if (e.key === "Enter") handleSearch();
    },
    [handleSearch],
  );

  const cycleTheme = useCallback(() => {
    const order: Theme[] = ["light", "dark", "system"];
    const idx = order.indexOf(theme);
    onSetTheme(order[(idx + 1) % order.length]);
  }, [theme, onSetTheme]);

  const ThemeIcon = theme === "dark" ? Moon : theme === "light" ? Sun : Monitor;

  return (
    <header className="flex h-14 shrink-0 items-center gap-3 border-b bg-card-background px-5 backdrop-blur-sm">
      {/* Left: sidebar toggle + logo */}
      <Tooltip>
        <TooltipTrigger asChild>
          <Button
            variant="ghost"
            size="icon"
            className="h-8 w-8"
            onClick={onToggleSidebar}
          >
            <PanelLeft
              className={`h-4 w-4 transition-transform ${isSidebarOpen ? "" : "opacity-50"}`}
            />
          </Button>
        </TooltipTrigger>
        <TooltipContent side="bottom">
          {isSidebarOpen ? "Hide legend" : "Show legend"}
        </TooltipContent>
      </Tooltip>

      <div className="flex min-w-fit items-center gap-1.5">
        <Share2 className="h-5 w-5 text-primary" />
        <span className="text-base font-semibold tracking-tight">
          Fusion Graph Viewer
        </span>
        {onNavigateToLanding ? (
          <Button
            variant="outline"
            size="sm"
            className="ml-2 h-7 text-xs"
            onClick={onNavigateToLanding}
          >
            Overview
          </Button>
        ) : null}
      </div>

      <div className="mx-2 h-5 w-px bg-border" />

      {/* Data Model selector */}
      <Select
        value={selectedModel ? makeModelKey(selectedModel) : undefined}
        onValueChange={(value) => {
          const model = dataModels.find((dm) => makeModelKey(dm) === value);
          if (model) onSelectModel(model);
        }}
        disabled={isLoadingModels}
      >
        <SelectTrigger className="h-8 w-[280px] text-xs">
          <SelectValue
            placeholder={isLoadingModels ? "Loading..." : "Data Model"}
          />
        </SelectTrigger>
        <SelectContent>
          {dataModels.map((dm) => (
            <SelectPrimitive.Item
              key={makeModelKey(dm)}
              value={makeModelKey(dm)}
              className="relative flex w-full cursor-default select-none flex-col items-start rounded-sm py-1.5 pl-2 pr-8 text-xs outline-none focus:bg-accent focus:text-accent-foreground data-[disabled]:pointer-events-none data-[disabled]:opacity-50"
            >
              <span className="absolute right-2 top-2 flex h-3.5 w-3.5 items-center justify-center">
                <SelectPrimitive.ItemIndicator>
                  <svg width="15" height="15" viewBox="0 0 15 15" fill="none" xmlns="http://www.w3.org/2000/svg" className="h-4 w-4"><path d="M11.4669 3.72684C11.7558 3.91574 11.8369 4.30308 11.648 4.59198L7.39799 11.092C7.29783 11.2452 7.13556 11.3467 6.95402 11.3699C6.77247 11.3931 6.58989 11.3355 6.45446 11.2124L3.70446 8.71241C3.44905 8.48022 3.43023 8.08494 3.66242 7.82953C3.89461 7.57412 4.28989 7.55529 4.5453 7.78749L6.75292 9.79441L10.6018 3.90792C10.7907 3.61902 11.178 3.53795 11.4669 3.72684Z" fill="currentColor" fillRule="evenodd" clipRule="evenodd" /></svg>
                </SelectPrimitive.ItemIndicator>
              </span>
              <SelectItemText>{dm.name || dm.externalId}</SelectItemText>
              <span className="mt-0.5 text-[11px] text-foreground/60">
                {dm.space} · v{dm.version}
              </span>
            </SelectPrimitive.Item>
          ))}
        </SelectContent>
      </Select>

      {/* View selector */}
      <div className="flex items-center gap-1">
        <Select
          value={selectedView ? makeViewKey(selectedView) : undefined}
          onValueChange={(value) => {
            const view = nodeViews.find((v) => makeViewKey(v) === value);
            if (view) onSelectView(view);
          }}
          disabled={isLoadingViews || nodeViews.length === 0}
        >
          <SelectTrigger className="h-8 w-[180px] text-xs">
            <SelectValue
              placeholder={
                isLoadingViews
                  ? "Loading..."
                  : nodeViews.length === 0
                    ? "Select model first"
                    : "View"
              }
            />
          </SelectTrigger>
          <SelectContent>
            {showCoreViews ? (
              <>
                <SelectGroup>
                  <SelectLabel className="text-[10px]">Views</SelectLabel>
                  {nodeViews
                    .filter((v) => !isCogniteCore3DView(v.space, v.externalId))
                    .map((v) => (
                      <SelectItem key={makeViewKey(v)} value={makeViewKey(v)} className="text-xs">
                        {v.name || v.externalId}
                      </SelectItem>
                    ))}
                </SelectGroup>
                {coreViews.length > 0 && (
                  <>
                    <SelectSeparator />
                    <SelectGroup>
                      <SelectLabel className="text-[10px] text-foreground/60">
                        Cognite Core
                      </SelectLabel>
                      {coreViews.map((v) => (
                        <SelectItem key={makeViewKey(v)} value={makeViewKey(v)} className="text-xs text-foreground/60">
                          {v.name || v.externalId}
                        </SelectItem>
                      ))}
                    </SelectGroup>
                  </>
                )}
              </>
            ) : (
              nodeViews.map((v) => (
                <SelectItem key={makeViewKey(v)} value={makeViewKey(v)} className="text-xs">
                  {v.name || v.externalId}
                </SelectItem>
              ))
            )}
          </SelectContent>
        </Select>
        {coreViews.length > 0 && (
          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                variant="ghost"
                size="icon"
                className={`h-8 w-8 ${showCoreViews ? "text-link-foreground" : "text-foreground/60"}`}
                onClick={() => setShowCoreViews((prev) => !prev)}
              >
                <Layers className="h-3.5 w-3.5" />
              </Button>
            </TooltipTrigger>
            <TooltipContent side="bottom">
              {showCoreViews ? "Hide Cognite Core views" : "Show Cognite Core views"}
            </TooltipContent>
          </Tooltip>
        )}
      </div>

      {/* Search */}
      <div className="relative flex min-w-[220px] max-w-xl flex-1 items-center">
        <Input
          placeholder={
            !selectedModel
              ? "Select a model first"
              : !selectedView
                ? "Select a view to search"
                : `Search ${selectedView.name || selectedView.externalId}...`
          }
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          onKeyDown={handleKeyDown}
          disabled={!selectedView || isSearching}
          className="h-8 pr-8 text-xs"
        />
        <button
          type="button"
          onClick={handleSearch}
          disabled={!selectedView || isSearching}
          className="absolute right-2 flex h-full items-center text-foreground/60 transition-colors hover:text-foreground disabled:pointer-events-none disabled:opacity-40"
        >
          {isSearching ? (
            <div className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-muted-foreground border-t-transparent" />
          ) : (
            <Search className="h-3.5 w-3.5" />
          )}
        </button>
      </div>

      {/* Spacer */}
      <div className="flex-1" />

      {/* Origin history */}
      {originHistory.length > 0 && (
        <DropdownMenu>
          <Tooltip>
            <TooltipTrigger asChild>
              <DropdownMenuTrigger asChild>
                <Button variant="ghost" size="icon" className="h-8 w-8 relative">
                  <History className="h-4 w-4" />
                  <span className="absolute -right-0.5 -top-0.5 flex h-3.5 w-3.5 items-center justify-center rounded-full bg-primary-background text-[8px] font-bold text-foreground-on-primary">
                    {originHistory.length}
                  </span>
                </Button>
              </DropdownMenuTrigger>
            </TooltipTrigger>
            <TooltipContent side="bottom">Origin history</TooltipContent>
          </Tooltip>
          <DropdownMenuContent align="end" className="w-72">
            {originHistory.map((entry) => (
              <DropdownMenuItem
                key={entry.id + entry.timestamp}
                onClick={() => onSelectOrigin(entry)}
                className="text-xs flex-col items-start gap-0.5 py-1.5"
              >
                <span className="truncate font-medium">{entry.label}</span>
                <span className="flex items-center gap-1 text-[9px] text-foreground/60">
                  <span className="truncate">{entry.space}:{entry.externalId}</span>
                </span>
                {(entry.dataModel || entry.searchView) && (
                  <span className="flex flex-wrap gap-1 text-[9px]">
                    {entry.dataModel && (
                      <span className="rounded bg-muted-background px-1 py-0.5 text-foreground/60">
                        {entry.dataModel.name ?? entry.dataModel.externalId}
                      </span>
                    )}
                    {entry.searchView && (
                      <span className="rounded bg-primary-background/10 px-1 py-0.5 text-link-foreground">
                        {entry.searchView.name ?? entry.searchView.externalId}
                      </span>
                    )}
                  </span>
                )}
              </DropdownMenuItem>
            ))}
            <DropdownMenuSeparator />
            <DropdownMenuItem
              onClick={onClearOriginHistory}
              className="text-xs text-destructive"
            >
              Clear history
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      )}

      {/* Stats */}
      {(nodeCount > 0 || edgeCount > 0) && (
        <div className="flex items-center gap-1.5">
          <Badge variant="secondary" className="h-5 gap-1 px-1.5 text-[10px] font-normal">
            <span className="font-semibold">{nodeCount}</span> nodes
          </Badge>
          <Badge variant="secondary" className="h-5 gap-1 px-1.5 text-[10px] font-normal">
            <span className="font-semibold">{edgeCount}</span> edges
          </Badge>
        </div>
      )}

      {/* Clear */}
      {nodeCount > 0 && (
        <Tooltip>
          <TooltipTrigger asChild>
            <Button
              variant="ghost"
              size="icon"
              className="h-8 w-8 text-foreground/60 hover:text-destructive"
              onClick={onClearGraph}
            >
              <Trash2 className="h-3.5 w-3.5" />
            </Button>
          </TooltipTrigger>
          <TooltipContent side="bottom">Clear graph</TooltipContent>
        </Tooltip>
      )}

      <div className="h-5 w-px bg-border" />

      {/* Property panel toggle */}
      <Tooltip>
        <TooltipTrigger asChild>
          <Button
            variant="ghost"
            size="icon"
            className="h-8 w-8"
            onClick={onTogglePropertyPanel}
          >
            <PanelRight
              className={`h-4 w-4 transition-transform ${isPropertyPanelOpen ? "" : "opacity-50"}`}
            />
          </Button>
        </TooltipTrigger>
        <TooltipContent side="bottom">
          {isPropertyPanelOpen ? "Hide properties" : "Show properties"}
        </TooltipContent>
      </Tooltip>

      {/* Graph settings (Obsidian-style forces/display) */}
      {onOpenGraphSettings && (
        <Tooltip>
          <TooltipTrigger asChild>
            <Button
              variant={isGraphSettingsOpen ? 'secondary' : 'ghost'}
              size="icon"
              className="h-8 w-8"
              onClick={onOpenGraphSettings}
            >
              <Layers className="h-4 w-4" />
            </Button>
          </TooltipTrigger>
          <TooltipContent side="bottom">Graph settings</TooltipContent>
        </Tooltip>
      )}

      {/* Settings */}
      <Tooltip>
        <TooltipTrigger asChild>
          <Button
            variant="ghost"
            size="icon"
            className="h-8 w-8"
            onClick={onOpenSettings}
          >
            <Settings className="h-4 w-4" />
          </Button>
        </TooltipTrigger>
        <TooltipContent side="bottom">Expansion settings</TooltipContent>
      </Tooltip>

      {/* Theme toggle */}
      <Tooltip>
        <TooltipTrigger asChild>
          <Button
            variant="ghost"
            size="icon"
            className="h-8 w-8"
            onClick={cycleTheme}
          >
            <ThemeIcon className="h-4 w-4" />
          </Button>
        </TooltipTrigger>
        <TooltipContent side="bottom">
          Theme: {theme}
        </TooltipContent>
      </Tooltip>
    </header>
  );
}

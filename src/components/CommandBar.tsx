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
  Check,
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

/** Matches the h-8 controls in the h-14 bar (search field, 3D viewer). */
const commandSelectTextClass = "text-xs font-normal text-foreground";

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
    <header className="flex h-14 min-w-0 shrink-0 items-center gap-2 border-b bg-card-background px-3">
      <div className="flex shrink-0 items-center gap-1.5">
      {/* Left: sidebar toggle + logo */}
      <Tooltip>
        <TooltipTrigger asChild>
          <Button
            variant="ghost"
            size="icon"
            className="h-8 w-8 shrink-0"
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

      <div className="flex shrink-0 items-center gap-1.5">
        <Share2 className="h-5 w-5 text-primary" />
        <span className="hidden whitespace-nowrap text-base font-semibold tracking-tight min-[1180px]:inline">
          Fusion Graph Viewer
        </span>
        {onNavigateToLanding ? (
          <Button
            variant="outline"
            size="sm"
            className="ml-2 h-7 shrink-0 text-xs"
            onClick={onNavigateToLanding}
          >
            3D viewer
          </Button>
        ) : null}
      </div>
      </div>

      <div className="mx-1 h-5 w-px shrink-0 bg-border" />

      <div className="flex min-w-0 flex-1 items-center gap-2">
      {/* Data Model selector */}
      <Select
        value={selectedModel ? makeModelKey(selectedModel) : undefined}
        onValueChange={(value) => {
          const model = dataModels.find((dm) => makeModelKey(dm) === value);
          if (model) onSelectModel(model);
        }}
        disabled={isLoadingModels}
      >
        <SelectTrigger className={`h-8 w-[25.5%] min-w-0 shrink grow-0 border-border bg-background shadow-none data-[placeholder]:text-foreground [&_svg]:opacity-80 ${commandSelectTextClass}`}>
          <SelectValue
            placeholder={isLoadingModels ? "Loading..." : "Data Model"}
          />
        </SelectTrigger>
        <SelectContent>
          {dataModels.map((dm) => (
            <SelectPrimitive.Item
              key={makeModelKey(dm)}
              value={makeModelKey(dm)}
              className={`relative flex w-full min-w-0 cursor-default select-none flex-col items-start rounded-sm py-1.5 pl-2 pr-8 outline-none focus:bg-accent focus:text-accent-foreground data-[disabled]:pointer-events-none data-[disabled]:opacity-50 ${commandSelectTextClass}`}
            >
              <span className="absolute right-2 top-2 flex h-3.5 w-3.5 items-center justify-center">
                <SelectPrimitive.ItemIndicator>
                  <Check className="h-4 w-4" />
                </SelectPrimitive.ItemIndicator>
              </span>
              <SelectItemText className="block max-w-full truncate">
                {dm.name || dm.externalId}
              </SelectItemText>
              <span className={`mt-0.5 max-w-full truncate ${commandSelectTextClass}`}>
                {dm.space} · v{dm.version}
              </span>
            </SelectPrimitive.Item>
          ))}
        </SelectContent>
      </Select>

      {/* View selector */}
      <div className="flex w-[28.33%] min-w-0 shrink grow-0 items-center gap-1">
        <Select
          value={selectedView ? makeViewKey(selectedView) : undefined}
          onValueChange={(value) => {
            const view = nodeViews.find((v) => makeViewKey(v) === value);
            if (view) onSelectView(view);
          }}
          disabled={isLoadingViews || nodeViews.length === 0}
        >
          <SelectTrigger className={`h-8 min-w-0 w-full border-border bg-background shadow-none data-[placeholder]:text-foreground [&_svg]:opacity-80 ${commandSelectTextClass}`}>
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
                  <SelectLabel className={commandSelectTextClass}>Views</SelectLabel>
                  {nodeViews
                    .filter((v) => !isCogniteCore3DView(v.space, v.externalId))
                    .map((v) => (
                      <SelectItem key={makeViewKey(v)} value={makeViewKey(v)} className={commandSelectTextClass}>
                        {v.name || v.externalId}
                      </SelectItem>
                    ))}
                </SelectGroup>
                {coreViews.length > 0 && (
                  <>
                    <SelectSeparator />
                    <SelectGroup>
                      <SelectLabel className={commandSelectTextClass}>
                        Cognite Core
                      </SelectLabel>
                      {coreViews.map((v) => (
                        <SelectItem key={makeViewKey(v)} value={makeViewKey(v)} className={commandSelectTextClass}>
                          {v.name || v.externalId}
                        </SelectItem>
                      ))}
                    </SelectGroup>
                  </>
                )}
              </>
            ) : (
              nodeViews.map((v) => (
                <SelectItem key={makeViewKey(v)} value={makeViewKey(v)} className={commandSelectTextClass}>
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
                className={`h-8 w-8 shrink-0 ${showCoreViews ? "text-link-foreground" : "text-foreground/60"}`}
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
      <div
        className="relative flex shrink-0 grow-0 items-center overflow-hidden"
        style={{ flex: "0 0 27.6%", width: "27.6%", maxWidth: "27.6%" }}
      >
        <Input
          placeholder={
            !selectedModel
              ? "Select a model first"
              : !selectedView
                ? "Select a view to search"
                : `Search ${selectedView.name || selectedView.externalId} nodes`
          }
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          onKeyDown={handleKeyDown}
          disabled={!selectedView || isSearching}
          className="h-8 w-full min-w-0 max-w-full pr-8 text-xs"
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
      </div>

      <div className="flex shrink-0 items-center gap-1">
      {originHistory.length > 0 && (
        <DropdownMenu>
          <Tooltip>
            <TooltipTrigger asChild>
              <DropdownMenuTrigger asChild>
                <Button variant="ghost" size="icon" className="h-8 w-8 shrink-0 relative">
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
        <div className="hidden shrink-0 items-center gap-1.5 min-[1100px]:flex">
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
              className="h-8 w-8 shrink-0 text-foreground/60 hover:text-destructive"
              onClick={onClearGraph}
            >
              <Trash2 className="h-3.5 w-3.5" />
            </Button>
          </TooltipTrigger>
          <TooltipContent side="bottom">Clear graph</TooltipContent>
        </Tooltip>
      )}

      <div className="h-5 w-px shrink-0 bg-border" />

      {/* Property panel toggle */}
      <Tooltip>
        <TooltipTrigger asChild>
          <Button
            variant="ghost"
            size="icon"
            className="h-8 w-8 shrink-0"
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
              className="h-8 w-8 shrink-0"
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
            className="h-8 w-8 shrink-0"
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
            className="h-8 w-8 shrink-0"
            onClick={cycleTheme}
          >
            <ThemeIcon className="h-4 w-4" />
          </Button>
        </TooltipTrigger>
        <TooltipContent side="bottom">
          Theme: {theme}
        </TooltipContent>
      </Tooltip>
      </div>
    </header>
  );
}

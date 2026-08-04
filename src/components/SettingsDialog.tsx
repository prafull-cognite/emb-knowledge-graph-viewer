/**
 * SettingsDialog - modal for configuring Direct Relation expansion exclusions.
 *
 * Exclusions are specified as a single comma-separated text string.
 * Editing is done in-place; changes are applied when the dialog is closed or
 * the "Apply" button is clicked.
 */

import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import { Textarea } from "@/components/ui/textarea";
import { useState, useEffect } from "react";
import { DEFAULT_EXCLUDED_CSV } from "@/hooks/useExpansionSettings";

interface SettingsDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Current exclusion list as a CSV string. */
  excludedCsv: string;
  /** Apply the updated CSV string. */
  onSetExcludedCsv: (csv: string) => void;
  /** Reset to defaults. */
  onResetDefaults: () => void;
  /** Whether to inspect expanded nodes to resolve their DM leaf view. */
  inspectAndEnrich: boolean;
  onSetInspectAndEnrich: (value: boolean) => void;
}

export function SettingsDialog({
  open,
  onOpenChange,
  excludedCsv,
  onSetExcludedCsv,
  onResetDefaults,
  inspectAndEnrich,
  onSetInspectAndEnrich,
}: SettingsDialogProps) {
  // Local draft state for the textarea, synced when dialog opens.
  const [draft, setDraft] = useState(excludedCsv);

  useEffect(() => {
    if (open) setDraft(excludedCsv);
  }, [open, excludedCsv]);

  const handleApply = () => {
    onSetExcludedCsv(draft);
  };

  const handleReset = () => {
    setDraft(DEFAULT_EXCLUDED_CSV);
    onResetDefaults();
  };

  const handleClose = (nextOpen: boolean) => {
    if (!nextOpen) {
      // Auto-apply on close
      onSetExcludedCsv(draft);
    }
    onOpenChange(nextOpen);
  };

  return (
    <Dialog open={open} onOpenChange={handleClose}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>Expansion Settings</DialogTitle>
        </DialogHeader>

        {/* Inspect & Enrich toggle */}
        <label className="flex items-center gap-2 px-2 py-1.5 rounded hover:bg-accent cursor-pointer">
          <input
            type="checkbox"
            checked={inspectAndEnrich}
            onChange={(e) => onSetInspectAndEnrich(e.target.checked)}
            className="rounded border-border"
          />
          <div className="flex-1">
            <span className="text-sm">Resolve exact views with inspect</span>
            <p className="text-xs text-foreground/60 mt-0.5">
              Inspect expanded nodes, resolve their most specific view in the
              data model, and fetch properties such as name. Use this when the
              target view is not part of the selected data model.
            </p>
          </div>
        </label>

        <Separator />

        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-sm font-medium">Excluded direct relation properties</span>
            <Button variant="outline" size="sm" onClick={handleReset}>
              Restore defaults
            </Button>
          </div>
          <p className="text-xs text-foreground/60">
            Enter comma-separated property names to skip during expansion.
          </p>
          <Textarea
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            rows={8}
            className="font-mono text-xs"
            placeholder="source, thumbnail, model3D, ..."
          />
        </div>

        <div className="flex justify-end gap-2 pt-2">
          <Button variant="outline" size="sm" onClick={() => handleClose(false)}>
            Cancel
          </Button>
          <Button size="sm" onClick={handleApply}>
            Apply
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

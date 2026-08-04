/**
 * DataModelSelector – dropdown to pick a CDF Data Model.
 */

import type { DataModelInfo } from "@/lib/graphTypes";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Label } from "@/components/ui/label";

interface DataModelSelectorProps {
  dataModels: DataModelInfo[];
  selectedModel: DataModelInfo | null;
  onSelect: (model: DataModelInfo) => void;
  isLoading: boolean;
}

export function DataModelSelector({
  dataModels,
  selectedModel,
  onSelect,
  isLoading,
}: DataModelSelectorProps) {
  const makeKey = (dm: DataModelInfo) =>
    `${dm.space}/${dm.externalId}/${dm.version}`;

  return (
    <div className="space-y-1.5">
      <Label className="text-xs font-medium text-foreground/60">
        Data Model
      </Label>
      <Select
        value={selectedModel ? makeKey(selectedModel) : undefined}
        onValueChange={(value) => {
          const model = dataModels.find((dm) => makeKey(dm) === value);
          if (model) onSelect(model);
        }}
        disabled={isLoading}
      >
        <SelectTrigger className="h-8 text-xs">
          <SelectValue
            placeholder={isLoading ? "Loading..." : "Select a Data Model"}
          />
        </SelectTrigger>
        <SelectContent>
          {dataModels.map((dm) => (
            <SelectItem key={makeKey(dm)} value={makeKey(dm)} className="text-xs">
              <span className="font-medium">
                {dm.name || dm.externalId}
              </span>
              <span className="ml-1 text-foreground/60">
                ({dm.space} v{dm.version})
              </span>
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
}

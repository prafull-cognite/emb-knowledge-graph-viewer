/**
 * NodeExpansionControls – controls for N-hop expansion from a selected node.
 *
 * Allows the user to specify:
 * - Number of hops (1-5)
 * - Direction (outwards / inwards / both)
 * - Optional edge type filter
 */

import { useState, useCallback, useMemo } from 'react';

import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { appConfig } from '@/lib/appConfig';
import type { ViewDefinition } from '@/lib/graphTypes';

interface NodeExpansionControlsProps {
  nodeId: string;
  edgeViews: ViewDefinition[];
  onExpand: (params: {
    nodeId: string;
    hops: number;
    direction: 'outwards' | 'inwards';
    edgeType?: { space: string; externalId: string };
  }) => void;
  isLoading: boolean;
}

export function NodeExpansionControls({
  nodeId,
  edgeViews,
  onExpand,
  isLoading,
}: NodeExpansionControlsProps) {
  const [hops, setHops] = useState(appConfig.expansion.defaultHops);
  const hopOptions = useMemo(
    () => Array.from({ length: appConfig.expansion.maxHops }, (_, i) => i + 1),
    [],
  );
  const [direction, setDirection] = useState<'outwards' | 'inwards'>('outwards');
  const [selectedEdgeType, setSelectedEdgeType] = useState<string>('all');

  const handleExpand = useCallback(() => {
    let edgeType: { space: string; externalId: string } | undefined;

    if (selectedEdgeType !== 'all') {
      const view = edgeViews.find(
        (v) => `${v.space}/${v.externalId}` === selectedEdgeType,
      );
      if (view) {
        edgeType = { space: view.space, externalId: view.externalId };
      }
    }

    onExpand({
      nodeId,
      hops,
      direction,
      edgeType,
    });
  }, [nodeId, hops, direction, selectedEdgeType, edgeViews, onExpand]);

  return (
    <div className="space-y-2 rounded-md border p-2">
      <h4 className="text-[10px] font-semibold uppercase tracking-wider text-foreground/60">
        N-Hop Expansion
      </h4>

      <div className="grid grid-cols-2 gap-2">
        {/* Hops */}
        <div className="space-y-0.5">
          <Label className="text-[10px] text-foreground/60">Hops</Label>
          <Select
            value={String(hops)}
            onValueChange={(v) => setHops(Number(v))}
          >
            <SelectTrigger className="h-7 text-[10px]">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {hopOptions.map((n) => (
                <SelectItem key={n} value={String(n)} className="text-[10px]">
                  {n} hop{n > 1 ? 's' : ''}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        {/* Direction */}
        <div className="space-y-0.5">
          <Label className="text-[10px] text-foreground/60">Direction</Label>
          <Select
            value={direction}
            onValueChange={(value: string) => {
              if (value === 'outwards' || value === 'inwards') {
                setDirection(value);
              }
            }}
          >
            <SelectTrigger className="h-7 text-[10px]">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="outwards" className="text-[10px]">
                Outwards
              </SelectItem>
              <SelectItem value="inwards" className="text-[10px]">
                Inwards
              </SelectItem>
            </SelectContent>
          </Select>
        </div>
      </div>

      {/* Edge Type Filter */}
      {edgeViews.length > 0 && (
        <div className="space-y-0.5">
          <Label className="text-[10px] text-foreground/60">
            Edge Type (optional)
          </Label>
          <Select
            value={selectedEdgeType}
            onValueChange={setSelectedEdgeType}
          >
            <SelectTrigger className="h-7 text-[10px]">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all" className="text-[10px]">
                All edge types
              </SelectItem>
              {edgeViews.map((v) => (
                <SelectItem
                  key={`${v.space}/${v.externalId}`}
                  value={`${v.space}/${v.externalId}`}
                  className="text-[10px]"
                >
                  {v.name || v.externalId}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      )}

      <Button
        size="sm"
        onClick={handleExpand}
        disabled={isLoading}
        className="w-full text-[10px]"
      >
        {isLoading ? 'Expanding...' : `Expand ${hops} hop${hops > 1 ? 's' : ''}`}
      </Button>
    </div>
  );
}

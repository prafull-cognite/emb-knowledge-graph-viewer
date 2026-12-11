import { useEffect, useRef, type CSSProperties, type ReactNode } from 'react';

import { ScrollArea } from '@/components/ui/scroll-area';
import { cn } from '@/lib/utils';

export type FloatingSidePanelProps = {
  side: 'left' | 'right';
  title: string;
  widthPx: number;
  panelRightPx?: number;
  resizable?: boolean;
  scrollable?: boolean;
  isInteractive?: boolean;
  panelClassName?: string;
  contentClassName?: string;
  headerActions?: ReactNode;
  onWidthChange?: (width: number) => void;
  children: ReactNode;
};

export function FloatingSidePanel({
  side,
  title,
  widthPx,
  panelRightPx,
  resizable = false,
  scrollable = true,
  isInteractive = true,
  panelClassName,
  contentClassName,
  headerActions,
  onWidthChange,
  children,
}: FloatingSidePanelProps) {
  const panelRef = useRef<HTMLDivElement>(null);
  const skipNextResizeRef = useRef(true);

  useEffect(() => {
    if (!resizable || !onWidthChange || !panelRef.current) {
      return undefined;
    }

    const node = panelRef.current;
    const observer = new ResizeObserver((entries) => {
      const width = entries[0]?.contentRect.width;
      if (!width || width <= 0) return;
      if (skipNextResizeRef.current) {
        skipNextResizeRef.current = false;
        return;
      }
      onWidthChange(Math.round(width));
    });
    observer.observe(node);
    return () => observer.disconnect();
  }, [onWidthChange, resizable]);

  useEffect(() => {
    skipNextResizeRef.current = true;
  }, [widthPx]);

  const positionStyle: CSSProperties =
    side === 'right'
      ? { width: widthPx, right: panelRightPx ?? 12 }
      : { width: widthPx, left: 12 };

  /** Right columns: RTL moves the native resize grip to the canvas-facing edge. */
  const resizeDirection = side === 'right' && resizable ? 'rtl' : 'ltr';

  return (
    <div
      ref={panelRef}
      dir={resizeDirection}
      style={positionStyle}
      className={cn(
        'absolute top-3 z-30 h-[calc(100%-1.5rem)] min-h-0',
        resizable ? 'resize-x overflow-auto' : 'overflow-hidden',
        side === 'left' &&
          resizable &&
          'max-w-[min(320px,calc(100%-1.5rem))]',
        side === 'right' && resizable && 'min-w-[220px] max-w-[calc(100%-1.5rem)]',
        !isInteractive && 'pointer-events-none',
        panelClassName,
      )}
    >
      <div
        dir="ltr"
        className={cn(
          'flex h-full min-h-0 w-full flex-col overflow-hidden rounded-xl border bg-card-background shadow-lg transition-[transform,opacity] duration-300',
        )}
      >
        <div className="flex shrink-0 items-center justify-between gap-2 border-b px-3 py-2.5">
          <h2 className="text-xs font-semibold uppercase tracking-widest text-foreground/60">
            {title}
          </h2>
          {headerActions}
        </div>

        {scrollable ? (
          <div className="min-h-0 flex-1 overflow-hidden">
            <ScrollArea className="h-full">
              <div className={cn('p-3 pe-4', contentClassName)}>{children}</div>
            </ScrollArea>
          </div>
        ) : (
          <div className="flex min-h-0 flex-1 flex-col overflow-hidden">{children}</div>
        )}
      </div>
    </div>
  );
}
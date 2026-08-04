/**
 * DataTable – displays properties in a flat table format.
 *
 * Shows all properties from all views in a single table, optionally
 * prepending identity rows (name, externalId, nodeTypes) at the top.
 */

interface Identity {
  name: string;
  space: string;
  externalId: string;
  nodeTypes?: string[];
}

interface DataTableProps {
  properties: Record<string, Record<string, unknown>>;
  label: string;
  identity?: Identity;
}

export function DataTable({ properties, identity }: DataTableProps) {
  const rows: Array<{ view: string; key: string; value: unknown; isIdentity?: boolean }> = [];

  // Prepend synthetic identity rows
  if (identity) {
    rows.push({ view: "_id", key: "name", value: identity.name, isIdentity: true });
    rows.push({ view: "_id", key: "space", value: identity.space, isIdentity: true });
    rows.push({ view: "_id", key: "externalId", value: identity.externalId, isIdentity: true });
    if (identity.nodeTypes && identity.nodeTypes.length > 0) {
      rows.push({
        view: "_id",
        key: "nodeType",
        value: identity.nodeTypes.join(", "),
        isIdentity: true,
      });
    }
  }

  for (const [viewKey, props] of Object.entries(properties)) {
    for (const [key, value] of Object.entries(props)) {
      if (value !== null && value !== undefined) {
        rows.push({ view: viewKey, key, value });
      }
    }
  }

  const hasViewProps = rows.some((r) => !r.isIdentity);

  if (rows.length === 0) {
    return (
      <div className="py-4 text-center text-xs text-foreground/60">
        No properties to display
      </div>
    );
  }

  return (
    <div className="overflow-hidden rounded-md border">
      <table className="w-full text-[11px]">
        <thead>
          <tr className="border-b bg-muted-background/50">
            <th className="px-2 py-1.5 text-left font-medium text-foreground/60">
              Property
            </th>
            <th className="px-2 py-1.5 text-left font-medium text-foreground/60">
              Value
            </th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row, idx) => {
            const isLastIdentity =
              row.isIdentity && (idx === rows.length - 1 || !rows[idx + 1]?.isIdentity);
            return (
              <tr
                key={`${row.view}-${row.key}-${idx}`}
                className={
                  row.isIdentity
                    ? "bg-muted-background/30"
                    : idx % 2 === 0
                      ? ""
                      : "bg-muted-background/20"
                }
              >
                <td
                  className={`px-2 py-1 font-medium text-foreground/60${isLastIdentity && hasViewProps ? " border-b border-border/60" : ""}`}
                >
                  <span
                    className="block truncate max-w-[120px]"
                    title={row.isIdentity ? row.key : `${row.view} → ${row.key}`}
                  >
                    {row.key}
                  </span>
                </td>
                <td
                  className={`px-2 py-1 break-all${isLastIdentity && hasViewProps ? " border-b border-border/60" : ""}`}
                >
                  {formatCellValue(row.value)}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

function formatCellValue(value: unknown): string {
  if (value === null || value === undefined) return "—";
  if (typeof value === "object") {
    if (
      "space" in (value as Record<string, unknown>) &&
      "externalId" in (value as Record<string, unknown>)
    ) {
      const ref = value as { space: string; externalId: string };
      return `${ref.space}:${ref.externalId}`;
    }
    return JSON.stringify(value, null, 1);
  }
  if (typeof value === "boolean") return value ? "true" : "false";
  return String(value);
}

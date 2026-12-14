/** CSV for Excel/Sheets: UTF-8 BOM, quoted cells, and a leading ' on cells that could be read as formulas. */
export const csvCell = (v: unknown) => {
  let s = v == null ? "" : v instanceof Date ? v.toISOString() : String(v);
  if (/^[=+\-@\t\r]/.test(s)) s = "'" + s;
  return `"${s.replace(/"/g, '""')}"`;
};
export function toCsv(rows: Record<string, unknown>[]) {
  const headers = rows.length ? Object.keys(rows[0]) : ["no_data"];
  return "﻿" + [headers.map(csvCell).join(","), ...rows.map((r) => headers.map((h) => csvCell(r[h])).join(","))].join("\r\n");
}
export const csvResponse = (csv: string, name: string) => new Response(csv, { headers: { "Content-Type": "text/csv; charset=utf-8",
  "Content-Disposition": `attachment; filename="${name}-${new Date().toISOString().slice(0, 10)}.csv"`, "Cache-Control": "no-store" } });

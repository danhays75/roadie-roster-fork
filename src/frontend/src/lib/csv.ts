/**
 * Build a CSV string from a header row and data rows. Every cell is quoted and
 * internal quotes are doubled, so a value containing a comma, quote or newline
 * survives the round trip. Rows are joined with CRLF, which Excel and Sheets
 * both read correctly.
 */
export function buildCsv(headers: string[], rows: string[][]): string {
  const quote = (value: string): string => `"${value.replaceAll('"', '""')}"`;
  const lines = [headers, ...rows].map((row) => row.map(quote).join(","));
  return lines.join("\r\n");
}
/**
 * Download a CSV string through an anchor element, following the same pattern
 * the Excel export uses: build a Blob, create an object URL, click a temporary
 * anchor, then revoke the URL. A UTF-8 BOM is prepended so Excel opens accented
 * Spanish text correctly.
 */
export function downloadCsv(
  csv: string,
  filename: string,
  mimeType = "text/csv;charset=utf-8",
): void {
  const blob = new Blob([`\uFEFF${csv}`], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  anchor.rel = "noopener";
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(url);
}

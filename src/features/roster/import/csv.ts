/**
 * Small RFC 4180 CSV parser: comma separated unless told otherwise, double-quoted fields with "" escapes,
 * CRLF / LF / CR line endings, an optional UTF-8 BOM. Blank lines are skipped; each
 * record keeps the (1-based) line it starts on so errors can name spreadsheet rows.
 */
export type CsvRecord = { line: number; cells: string[] };

export class CsvParseError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "CsvParseError";
  }
}

export function parseCsv(input: string, separator: "," | ";" | "\t" = ","): CsvRecord[] {
  const text = input.charCodeAt(0) === 0xfeff ? input.slice(1) : input;
  const records: CsvRecord[] = [];
  let cells: string[] = [];
  let field = "";
  let quotedRecord = false; // the record contains a quoted field (so `""` alone isn't a blank line)
  let line = 1;
  let recordLine = 1;
  let i = 0;

  const endRecord = () => {
    cells.push(field);
    if (cells.length > 1 || cells[0] !== "" || quotedRecord) records.push({ line: recordLine, cells });
    cells = [];
    field = "";
    quotedRecord = false;
  };

  while (i < text.length) {
    const ch = text[i];
    if (ch === '"' && field === "") {
      // Quoted field: read to the closing quote.
      quotedRecord = true;
      const startLine = line;
      i++;
      for (;;) {
        if (i >= text.length) throw new CsvParseError(`A quoted value that starts on line ${startLine} is never closed.`);
        const c = text[i];
        if (c === '"') {
          if (text[i + 1] === '"') {
            field += '"';
            i += 2;
            continue;
          }
          i++;
          break;
        }
        if (c === "\n" || (c === "\r" && text[i + 1] !== "\n")) line++;
        field += c;
        i++;
      }
      continue;
    }
    if (ch === separator) {
      cells.push(field);
      field = "";
      i++;
      continue;
    }
    if (ch === "\r" || ch === "\n") {
      endRecord();
      i += ch === "\r" && text[i + 1] === "\n" ? 2 : 1;
      line++;
      recordLine = line;
      continue;
    }
    field += ch;
    i++;
  }
  if (field !== "" || cells.length > 0 || quotedRecord) endRecord();
  return records;
}

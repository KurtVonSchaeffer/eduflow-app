import { describe, expect, it } from "vitest";
import { CsvParseError, parseCsv } from "@/features/roster/import/csv";

const cells = (text: string) => parseCsv(text).map((r) => r.cells);

describe("parseCsv", () => {
  it("splits simple records and fields", () => {
    expect(cells("a,b,c\n1,2,3")).toEqual([
      ["a", "b", "c"],
      ["1", "2", "3"],
    ]);
  });

  it("keeps empty fields", () => {
    expect(cells("a,,c,\n")).toEqual([["a", "", "c", ""]]);
  });

  it("handles quoted fields with commas", () => {
    expect(cells('name,class\n"Mokoena, Lerato","Grade 4, B"')).toEqual([
      ["name", "class"],
      ["Mokoena, Lerato", "Grade 4, B"],
    ]);
  });

  it("unescapes doubled quotes inside quoted fields", () => {
    expect(cells('"She said ""hi""",x')).toEqual([['She said "hi"', "x"]]);
    expect(cells('""""')).toEqual([['"']]);
  });

  it("keeps line breaks inside quoted fields", () => {
    expect(cells('"line one\r\nline two",b\nc,d')).toEqual([
      ["line one\r\nline two", "b"],
      ["c", "d"],
    ]);
  });

  it("accepts CRLF, LF and lone CR line endings", () => {
    expect(cells("a,b\r\n1,2\r\n")).toEqual([
      ["a", "b"],
      ["1", "2"],
    ]);
    expect(cells("a,b\r1,2")).toEqual([
      ["a", "b"],
      ["1", "2"],
    ]);
  });

  it("strips a UTF-8 byte order mark", () => {
    expect(cells("﻿admission_number,first_name\nA1,Zoë")).toEqual([
      ["admission_number", "first_name"],
      ["A1", "Zoë"],
    ]);
  });

  it("ignores a trailing newline and blank lines", () => {
    expect(cells("a\n\n1\n\r\n2\n")).toEqual([["a"], ["1"], ["2"]]);
  });

  it("returns nothing for an empty file", () => {
    expect(parseCsv("")).toEqual([]);
    expect(parseCsv("﻿\r\n\n")).toEqual([]);
  });

  it("records the line each record starts on", () => {
    const records = parseCsv('h1,h2\n\n"multi\nline",x\ny,z\n');
    expect(records.map((r) => r.line)).toEqual([1, 3, 5]);
  });

  it("keeps an explicitly quoted empty value on its own line", () => {
    expect(cells('a\n""\nb')).toEqual([["a"], [""], ["b"]]);
  });

  it("rejects an unclosed quote", () => {
    expect(() => parseCsv('a,b\n"open,1')).toThrow(CsvParseError);
    expect(() => parseCsv('a,b\n"open,1')).toThrow(/line 2/);
  });
});

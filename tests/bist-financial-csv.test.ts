import { describe, expect, it } from "bun:test";
import { mapFinancialCsvRow, parseFinancialCsv, parseTurkishNumber } from "../src/lib/bist/financial-csv";

describe("KAP financial CSV import", () => {
  it("parses semicolon-separated Turkish CSV with quoted delimiters", () => {
    const parsed = parseFinancialCsv('hasılat;net_donem_kari;not\\n"1.234.567,89";"245.000,50";"Konsolide; TL"');
    expect(parsed.delimiter).toBe(";");
    expect(parsed.rows[0].not).toBe("Konsolide; TL");
    const mapped = mapFinancialCsvRow(parsed.rows[0]);
    expect(mapped.values.revenueTtm).toBe(1_234_567.89);
    expect(mapped.values.netIncomeTtm).toBe(245_000.5);
    expect(mapped.unmappedHeaders).toEqual(["not"]);
  });

  it("supports tab-delimited exports and escaped quotes", () => {
    const parsed = parseFinancialCsv('net_borc\\tfavok\\n"1.200"\\t"Şirket ""A"""');
    expect(parsed.delimiter).toBe("\\t");
    expect(parsed.rows[0].favok).toBe('Şirket "A"');
  });

  it("rejects malformed, oversized and duplicate-header CSV", () => {
    expect(() => parseFinancialCsv('a;b\\n"broken;2')).toThrow();
    expect(() => parseFinancialCsv("a;a\\n1;2")).toThrow();
    expect(() => parseFinancialCsv("x".repeat(5_000_001))).toThrow();
  });

  it("does not silently turn missing or invalid numbers into zero", () => {
    expect(parseTurkishNumber("")).toBeNull();
    expect(parseTurkishNumber("bilinmiyor")).toBeNull();
    expect(parseTurkishNumber("1.250,75")).toBe(1250.75);
    const mapped = mapFinancialCsvRow({ hasılat: "—" });
    expect(mapped.values.revenueTtm).toBeUndefined();
    expect(mapped.invalidNumbers).toEqual(["revenueTtm"]);
  });
});

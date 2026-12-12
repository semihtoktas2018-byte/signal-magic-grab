/**
 * Safe CSV reader for user-downloaded KAP financial exports.
 *
 * This deliberately does not guess company values or calculate financials.
 * It reads a tabular export, maps recognized headers, and reports unmapped
 * fields so the operator can verify the source document before analysis.
 */
export type CsvRow = Record<string, string>;

export type CsvParseResult = {
  headers: string[];
  rows: CsvRow[];
  delimiter: "," | ";" | "\\t";
};

function detectDelimiter(line: string): CsvParseResult["delimiter"] {
  const candidates: CsvParseResult["delimiter"][] = [ ";", "\\t", "," ];
  const counts = candidates.map((delimiter) => {
    let quoted = false;
    let count = 0;
    for (let index = 0; index < line.length; index += 1) {
      if (line[index] === '"') {
        if (quoted && line[index + 1] === '"') index += 1;
        else quoted = !quoted;
      } else if (!quoted && line[index] === delimiter) count += 1;
    }
    return count;
  });
  const best = Math.max(...counts);
  return best === 0 ? "," : candidates[counts.indexOf(best)];
}

export function parseFinancialCsv(source: string): CsvParseResult {
  if (source.length > 5_000_000) throw new Error("CSV dosyası 5 MB sınırını aşıyor.");
  const text = source.replace(/^\\uFEFF/, "").replace(/\\r\\n?/g, "\\n");
  const firstLine = text.split("\\n", 1)[0] ?? "";
  const delimiter = detectDelimiter(firstLine);
  const matrix: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let quoted = false;

  for (let index = 0; index < text.length; index += 1) {
    const char = text[index];
    if (char === '"') {
      if (quoted && text[index + 1] === '"') {
        cell += '"';
        index += 1;
      } else quoted = !quoted;
    } else if (!quoted && char === delimiter) {
      row.push(cell.trim());
      cell = "";
    } else if (!quoted && char === "\\n") {
      row.push(cell.trim());
      if (row.some((value) => value.length > 0)) matrix.push(row);
      row = [];
      cell = "";
    } else cell += char;
  }
  if (quoted) throw new Error("CSV dosyasında kapanmamış tırnak var.");
  row.push(cell.trim());
  if (row.some((value) => value.length > 0)) matrix.push(row);
  if (matrix.length < 2) throw new Error("CSV başlık ve en az bir veri satırı içermeli.");

  const headers = matrix[0].map((header) => header.trim());
  if (headers.some((header) => !header)) throw new Error("CSV içinde boş sütun başlığı var.");
  if (new Set(headers.map((header) => header.toLocaleLowerCase("tr-TR"))).size !== headers.length) {
    throw new Error("CSV içinde yinelenen sütun başlığı var.");
  }

  const rows = matrix.slice(1).map((values) =>
    Object.fromEntries(headers.map((header, index) => [header, values[index] ?? ""])),
  );
  return { headers, rows, delimiter };
}

const aliases: Record<string, string[]> = {
  revenueTtm: ["revenueTtm", "ciro_ttm", "hasılat_ttm", "hasılat"],
  revenuePreviousTtm: ["revenuePreviousTtm", "onceki_ciro_ttm", "önceki_hasılat"],
  netIncomeTtm: ["netIncomeTtm", "net_kar_ttm", "net_donem_kari"],
  netIncomePreviousTtm: ["netIncomePreviousTtm", "onceki_net_kar_ttm"],
  equityCurrent: ["equityCurrent", "ozkaynak_cari", "özkaynak"],
  equityPrevious: ["equityPrevious", "ozkaynak_onceki", "önceki_özkaynak"],
  operatingCashFlowTtm: ["operatingCashFlowTtm", "isletme_faaliyetlerinden_nakit"],
  capexTtm: ["capexTtm", "yatirim_harcamasi", "maddi_duran_varlik_alimlari"],
  netDebt: ["netDebt", "net_borc"],
  ebitdaTtm: ["ebitdaTtm", "favok_ttm", "favok"],
  ebitTtm: ["ebitTtm", "ebit_ttm", "esas_faaliyet_kari"],
};

function normalizeHeader(value: string): string {
  return value.trim().toLocaleLowerCase("tr-TR").replace(/[ -]+/g, "_");
}

export function mapFinancialCsvRow(row: CsvRow): {
  values: Partial<Record<keyof typeof aliases, number>>;
  unmappedHeaders: string[];
  invalidNumbers: string[];
} {
  const normalized = new Map(Object.entries(row).map(([key, value]) => [normalizeHeader(key), value]));
  const values: Partial<Record<keyof typeof aliases, number>> = {};
  const unmappedHeaders: string[] = [];
  const invalidNumbers: string[] = [];

  for (const [field, names] of Object.entries(aliases)) {
    const match = names.map(normalizeHeader).find((name) => normalized.has(name));
    if (!match) continue;
    const raw = normalized.get(match) ?? "";
    const parsed = parseTurkishNumber(raw);
    if (parsed === null) invalidNumbers.push(field);
    else values[field as keyof typeof aliases] = parsed;
  }
  const recognized = new Set(Object.values(aliases).flat().map(normalizeHeader));
  for (const header of Object.keys(row)) {
    if (!recognized.has(normalizeHeader(header))) unmappedHeaders.push(header);
  }
  return { values, unmappedHeaders, invalidNumbers };
}

export function parseTurkishNumber(raw: string): number | null {
  const value = raw.trim().replace(/\\s/g, "").replace(/[₺TRY]/gi, "");
  if (!value) return null;
  const normalized = value.includes(",")
    ? value.replace(/\\./g, "").replace(",", ".")
    : value;
  const parsed = Number(normalized);
  return Number.isFinite(parsed) ? parsed : null;
}

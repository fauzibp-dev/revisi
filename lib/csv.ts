import type { Athlete } from "./types";

function splitCsvLine(line: string): string[] {
  const result: string[] = [];
  let current = "";
  let insideQuote = false;

  for (let i = 0; i < line.length; i += 1) {
    const char = line[i];
    const next = line[i + 1];

    if (char === '"' && insideQuote && next === '"') {
      current += '"';
      i += 1;
    } else if (char === '"') {
      insideQuote = !insideQuote;
    } else if (char === "," && !insideQuote) {
      result.push(current);
      current = "";
    } else {
      current += char;
    }
  }

  result.push(current);
  return result.map((value) => value.trim());
}

export function parseAthleteCsv(csvText: string): Athlete[] {
  const lines = csvText
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);

  const [, ...dataLines] = lines;

  return dataLines
    .map((line, index) => {
      const [tinggi, berat, jenisKelamin, usia, cabang] = splitCsvLine(line);
      return {
        id: index + 1,
        tinggi_badan: Number(tinggi),
        berat_badan: Number(berat),
        jenis_kelamin: jenisKelamin,
        usia: Number(usia),
        cabang_olahraga: cabang
      } satisfies Athlete;
    })
    .filter(
      (row) =>
        Number.isFinite(row.tinggi_badan) &&
        Number.isFinite(row.berat_badan) &&
        Number.isFinite(row.usia) &&
        row.jenis_kelamin.length > 0 &&
        row.cabang_olahraga.length > 0
    );
}

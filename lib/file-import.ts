import * as XLSX from "xlsx";
import type { AthleteInput } from "./types";

export type UploadedPredictionRow = AthleteInput & {
  rowNumber: number;
  nama?: string;
  cabang_olahraga?: string;
};

export type BulkPredictionExportRow = UploadedPredictionRow & {
  hasil_prediksi: string;
  confidence: number;
  status?: string;
};

const HEADER_ALIASES: Record<string, string[]> = {
  nama: ["nama", "nama lengkap", "nama_lengkap", "name", "atlet", "nama atlet"],
  tinggi_badan: ["tinggi", "tinggi badan", "tinggi_badan", "tb", "height", "tinggi cm"],
  berat_badan: ["berat", "berat badan", "berat_badan", "bb", "weight", "berat kg"],
  jenis_kelamin: ["jenis kelamin", "jenis_kelamin", "gender", "jk", "kelamin", "sex"],
  usia: ["usia", "umur", "age", "usia 2022", "usia_2022"],
  tanggal_lahir: ["tanggal lahir", "tanggal_lahir", "tgl lahir", "tgl_lahir", "ttl", "birth date", "birthdate"],
  cabang_olahraga: ["cabang olahraga", "cabang_olahraga", "cabang", "cabor", "olahraga", "label", "target"]
};

function normalizeHeader(value: unknown) {
  return String(value ?? "")
    .trim()
    .toLowerCase()
    .replace(/\s+/g, " ")
    .replace(/[()]/g, "")
    .replace(/-/g, " ");
}

function findHeaderKey(headers: string[], field: keyof typeof HEADER_ALIASES) {
  const aliases = HEADER_ALIASES[field];
  return headers.find((header) => aliases.includes(normalizeHeader(header)));
}

function parseNumber(value: unknown): number | null {
  if (typeof value === "number" && Number.isFinite(value)) return value;
  const cleaned = String(value ?? "")
    .replace(/cm|kg|tahun/gi, "")
    .replace(",", ".")
    .trim();
  if (!cleaned) return null;
  const number = Number(cleaned);
  return Number.isFinite(number) ? number : null;
}

function normalizeGender(value: unknown): string {
  const text = String(value ?? "").trim().toLowerCase();
  if (["l", "lk", "laki", "laki laki", "laki-laki", "putra", "male"].includes(text)) {
    return "Laki-laki";
  }
  if (["p", "pr", "perempuan", "wanita", "putri", "female"].includes(text)) {
    return "Perempuan";
  }
  return String(value ?? "").trim();
}

function ageFromBirthDate(value: unknown, referenceYear = 2022): number | null {
  if (value === null || typeof value === "undefined" || value === "") return null;

  if (typeof value === "number") {
    const parsed = XLSX.SSF.parse_date_code(value);
    if (parsed?.y) return referenceYear - parsed.y;
    if (value > 1900 && value < referenceYear) return referenceYear - value;
  }

  const text = String(value).trim();
  const yearMatch = text.match(/(19|20)\d{2}/);
  if (!yearMatch) return null;

  const year = Number(yearMatch[0]);
  if (!Number.isFinite(year)) return null;
  return referenceYear - year;
}

function getValue(row: Record<string, unknown>, key?: string) {
  return key ? row[key] : undefined;
}

export async function parsePredictionFile(file: File) {
  const extension = file.name.split(".").pop()?.toLowerCase();
  const workbook = extension === "csv"
    ? XLSX.read(await file.text(), { type: "string" })
    : XLSX.read(await file.arrayBuffer(), { type: "array" });

  const firstSheetName = workbook.SheetNames[0];
  if (!firstSheetName) {
    throw new Error("File tidak memiliki sheet/data yang bisa dibaca.");
  }

  const rawRows = XLSX.utils.sheet_to_json<Record<string, unknown>>(workbook.Sheets[firstSheetName], {
    defval: "",
    raw: false
  });

  if (rawRows.length === 0) {
    throw new Error("File kosong atau header tabel tidak terbaca.");
  }

  const headers = Object.keys(rawRows[0] ?? {});
  const keyTinggi = findHeaderKey(headers, "tinggi_badan");
  const keyBerat = findHeaderKey(headers, "berat_badan");
  const keyGender = findHeaderKey(headers, "jenis_kelamin");
  const keyUsia = findHeaderKey(headers, "usia");
  const keyTanggalLahir = findHeaderKey(headers, "tanggal_lahir");
  const keyNama = findHeaderKey(headers, "nama");
  const keyCabang = findHeaderKey(headers, "cabang_olahraga");

  if (!keyTinggi || !keyBerat || !keyGender || (!keyUsia && !keyTanggalLahir)) {
    throw new Error(
      "Kolom wajib belum lengkap. Minimal file harus punya tinggi badan, berat badan, jenis kelamin, dan usia atau tanggal lahir."
    );
  }

  const rows: UploadedPredictionRow[] = [];
  const errors: string[] = [];

  rawRows.forEach((row, index) => {
    const rowNumber = index + 2;
    const tinggi = parseNumber(getValue(row, keyTinggi));
    const berat = parseNumber(getValue(row, keyBerat));
    const usia = keyUsia
      ? parseNumber(getValue(row, keyUsia))
      : ageFromBirthDate(getValue(row, keyTanggalLahir));
    const jenisKelamin = normalizeGender(getValue(row, keyGender));

    if (!tinggi || !berat || !usia || !jenisKelamin) {
      errors.push(`Baris ${rowNumber}: data tinggi/berat/usia/gender tidak lengkap`);
      return;
    }

    rows.push({
      rowNumber,
      nama: String(getValue(row, keyNama) ?? "").trim() || undefined,
      tinggi_badan: Math.round(tinggi),
      berat_badan: Math.round(berat),
      jenis_kelamin: jenisKelamin,
      usia: Math.round(usia),
      cabang_olahraga: String(getValue(row, keyCabang) ?? "").trim() || undefined
    });
  });

  return { rows, errors };
}

function escapeCsv(value: unknown) {
  const text = String(value ?? "");
  if (/[",\n;]/.test(text)) return `"${text.replace(/"/g, '""')}"`;
  return text;
}

export function exportBulkPredictionCsv(rows: BulkPredictionExportRow[]) {
  const header = [
    "No",
    "Nama",
    "Tinggi Badan",
    "Berat Badan",
    "Jenis Kelamin",
    "Usia",
    "Cabang Aktual",
    "Hasil Prediksi",
    "Confidence",
    "Status"
  ];

  const lines = rows.map((row, index) => [
    index + 1,
    row.nama ?? "",
    row.tinggi_badan,
    row.berat_badan,
    row.jenis_kelamin,
    row.usia,
    row.cabang_olahraga ?? "",
    row.hasil_prediksi,
    `${(row.confidence * 100).toFixed(2)}%`,
    row.status ?? ""
  ].map(escapeCsv).join(","));

  return [header.join(","), ...lines].join("\n");
}

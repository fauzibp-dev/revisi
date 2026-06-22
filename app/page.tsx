"use client";

import { useEffect, useMemo, useState, type ChangeEvent, type CSSProperties } from "react";
import {
  Activity,
  AlertTriangle,
  BarChart3,
  BrainCircuit,
  CheckCircle2,
  ChevronRight,
  Database,
  Download,
  FileSpreadsheet,
  Gauge,
  Layers3,
  LineChart,
  Search,
  ShieldCheck,
  Sparkles,
  Target,
  Trophy,
  UploadCloud
} from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Scatter,
  ScatterChart,
  Tooltip,
  XAxis,
  YAxis
} from "recharts";
import { parseAthleteCsv } from "@/lib/csv";
import {
  averageByClass,
  evaluateFeatureImportance,
  evaluateModel,
  splitTrainTest,
  topCounts,
  trainNaiveBayes
} from "@/lib/naive-bayes";
import {
  exportBulkPredictionCsv,
  parsePredictionFile,
  type BulkPredictionExportRow,
  type UploadedPredictionRow
} from "@/lib/file-import";
import { fetchAthletesFromSupabase } from "@/lib/supabase";
import type { Athlete, AthleteInput } from "@/lib/types";

const COLORS = [
  "#9cecff",
  "#a78bfa",
  "#f0abfc",
  "#8bf5c8",
  "#ffd166",
  "#ff9aa2",
  "#93c5fd",
  "#c4b5fd",
  "#67e8f9",
  "#fda4af"
];

const initialInput: AthleteInput = {
  tinggi_badan: 165,
  berat_badan: 52,
  jenis_kelamin: "Laki-laki",
  usia: 14
};

function formatPercent(value: number) {
  return `${(value * 100).toFixed(2)}%`;
}

function formatNumber(value: number) {
  return new Intl.NumberFormat("id-ID").format(value);
}

function compactFileName(name: string) {
  return name.length > 32 ? `${name.slice(0, 18)}...${name.slice(-10)}` : name;
}

function downloadTextFile(fileName: string, text: string, type = "text/csv;charset=utf-8") {
  const blob = new Blob([text], { type });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = fileName;
  anchor.click();
  URL.revokeObjectURL(url);
}

function StatCard({
  icon: Icon,
  label,
  value,
  sub
}: {
  icon: typeof Database;
  label: string;
  value: string;
  sub: string;
}) {
  return (
    <div className="metric-card glass-soft">
      <div className="metric-label">
        <Icon size={17} />
        {label}
      </div>
      <div className="metric-value gradient-text">{value}</div>
      <div className="metric-sub">{sub}</div>
    </div>
  );
}

function EmptyState() {
  return (
    <main className="liquid-page">
      <div className="aurora aurora-one" />
      <div className="aurora aurora-two" />
      <div className="aurora aurora-three" />
      <section className="hero-card glass" style={{ marginTop: 48 }}>
        <span className="badge">
          <Sparkles size={16} /> Memuat dataset
        </span>
        <h1>
          <span className="gradient-text">SportMind AI</span>
        </h1>
        <p>Website sedang mengambil data atlet dari Supabase atau file seed lokal.</p>
      </section>
    </main>
  );
}

export default function HomePage() {
  const [rows, setRows] = useState<Athlete[]>([]);
  const [source, setSource] = useState("Local CSV seed");
  const [input, setInput] = useState<AthleteInput>(initialInput);
  const [bulkRows, setBulkRows] = useState<UploadedPredictionRow[]>([]);
  const [bulkFileName, setBulkFileName] = useState("");
  const [bulkError, setBulkError] = useState("");
  const [isParsingBulk, setIsParsingBulk] = useState(false);

  useEffect(() => {
    let mounted = true;

    async function loadRows() {
      const supabaseRows = await fetchAthletesFromSupabase();

      if (mounted && supabaseRows && supabaseRows.length > 0) {
        setRows(supabaseRows);
        setSource("Supabase");
        return;
      }

      const response = await fetch("/data_atlet_seed.csv");
      const csvText = await response.text();
      const parsedRows = parseAthleteCsv(csvText);

      if (mounted) {
        setRows(parsedRows);
        setSource("Local CSV seed");
      }
    }

    loadRows().catch((error) => console.error(error));

    return () => {
      mounted = false;
    };
  }, []);

  const { trainingRows, testingRows } = useMemo(() => splitTrainTest(rows), [rows]);
  const model = useMemo(
    () => (trainingRows.length > 0 ? trainNaiveBayes(trainingRows) : null),
    [trainingRows]
  );
  const evaluation = useMemo(
    () =>
      trainingRows.length > 0 && testingRows.length > 0
        ? evaluateModel(trainingRows, testingRows)
        : null,
    [trainingRows, testingRows]
  );
  const prediction = useMemo(() => model?.predict(input) ?? null, [model, input]);
  const featureImportance = useMemo(
    () =>
      trainingRows.length > 0 && testingRows.length > 0
        ? evaluateFeatureImportance(trainingRows, testingRows)
        : [],
    [trainingRows, testingRows]
  );
  const strongestFeature = featureImportance[0];

  const bulkResults = useMemo<BulkPredictionExportRow[]>(() => {
    if (!model) return [];
    return bulkRows.map((row) => {
      const result = model.predict(row);
      const status = row.cabang_olahraga
        ? result.predictedClass === row.cabang_olahraga
          ? "Sesuai"
          : "Berbeda"
        : "-";
      return {
        ...row,
        hasil_prediksi: result.predictedClass,
        confidence: result.confidence,
        status
      };
    });
  }, [bulkRows, model]);

  const bulkDistribution = useMemo(() => {
    const counts = bulkResults.reduce<Record<string, number>>((acc, row) => {
      acc[row.hasil_prediksi] = (acc[row.hasil_prediksi] ?? 0) + 1;
      return acc;
    }, {});
    return Object.entries(counts)
      .map(([name, count]) => ({ name, count }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 8);
  }, [bulkResults]);

  const bulkComparedRows = bulkResults.filter((row) => row.cabang_olahraga);
  const bulkCorrectRows = bulkComparedRows.filter((row) => row.status === "Sesuai");
  const averageBulkConfidence =
    bulkResults.length === 0
      ? 0
      : bulkResults.reduce((sum, row) => sum + row.confidence, 0) / bulkResults.length;

  const distribution = useMemo(() => topCounts(rows, "cabang_olahraga", 10), [rows]);
  const allDistribution = useMemo(() => topCounts(rows, "cabang_olahraga"), [rows]);
  const genderDistribution = useMemo(() => topCounts(rows, "jenis_kelamin"), [rows]);
  const averages = useMemo(
    () => averageByClass(rows).sort((a, b) => b.tinggi - a.tinggi).slice(0, 10),
    [rows]
  );
  const scatterRows = useMemo(
    () =>
      rows.slice(0, 420).map((row) => ({
        tinggi: row.tinggi_badan,
        berat: row.berat_badan,
        cabang: row.cabang_olahraga,
        usia: row.usia
      })),
    [rows]
  );

  async function handleBulkFileUpload(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) return;

    setIsParsingBulk(true);
    setBulkError("");
    setBulkFileName(file.name);

    try {
      const parsed = await parsePredictionFile(file);
      setBulkRows(parsed.rows);
      if (parsed.errors.length > 0) {
        setBulkError(
          `${parsed.errors.length} baris dilewati. Contoh: ${parsed.errors.slice(0, 3).join(" · ")}`
        );
      }
    } catch (error) {
      setBulkRows([]);
      setBulkError(error instanceof Error ? error.message : "File gagal dibaca.");
    } finally {
      setIsParsingBulk(false);
      event.target.value = "";
    }
  }

  function handleDownloadBulkResults() {
    if (bulkResults.length === 0) return;
    const baseName = bulkFileName.replace(/\.(xlsx|xls|csv)$/i, "") || "hasil-prediksi";
    downloadTextFile(`${baseName}-hasil-prediksi.csv`, exportBulkPredictionCsv(bulkResults));
  }

  if (rows.length === 0 || !model || !evaluation || !prediction) {
    return <EmptyState />;
  }

  const confidenceAngle = `${Math.round(prediction.confidence * 360)}deg`;

  return (
    <main className="liquid-page">
      <div className="aurora aurora-one" />
      <div className="aurora aurora-two" />
      <div className="aurora aurora-three" />

      <nav className="navbar glass">
        <a className="brand" href="#top" aria-label="SportMind AI">
          <span className="brand-mark">
            <BrainCircuit size={23} />
          </span>
          <span>SportMind AI</span>
        </a>
        <div className="nav-links">
          <a href="#dashboard">Dashboard</a>
          <a href="#atribut">Atribut</a>
          <a href="#prediksi">Prediksi</a>
          <a href="#massal">Massal</a>
          <a href="#proses">Naive Bayes</a>
          <a href="#dataset">Dataset</a>
        </div>
        <span className="pill">
          <span className="status-dot" /> {source}
        </span>
      </nav>

      <section id="top" className="hero">
        <div className="hero-card glass">
          <div className="hero-content">
            <span className="badge">
              <Sparkles size={16} /> Liquid glass data mining system
            </span>
            <h1>
              Klasifikasi <span className="gradient-text">Cabang Olahraga</span> Atlet
            </h1>
            <p>
              Website elegan untuk memprediksi cabang olahraga atlet berdasarkan tinggi badan,
              berat badan, jenis kelamin, dan usia menggunakan metode Gaussian Naive Bayes.
              Dataset sudah memakai usia tahun 2022 sesuai data POPDA 2022.
            </p>
            <div className="hero-actions">
              <a className="btn btn-primary" href="#prediksi">
                Coba Prediksi <ChevronRight size={18} />
              </a>
              <a className="btn" href="#massal">
                Upload Excel/CSV <FileSpreadsheet size={18} />
              </a>
              <a className="btn" href="#dashboard">
                Lihat Dashboard <BarChart3 size={18} />
              </a>
            </div>
          </div>
        </div>

        <div className="hero-visual glass">
          <div className="hero-orbit" />
          <div className="preview-card glass-soft">
            <div className="preview-top">
              <span className="pill">
                <Target size={15} /> Live prediction
              </span>
              <span className="pill">{formatNumber(rows.length)} data</span>
            </div>
            <div className="prediction-glow">
              <div>
                <div className="label">Prediksi saat ini</div>
                <div className="value gradient-text">{prediction.predictedClass}</div>
                <div
                  className="confidence-ring"
                  style={{ "--angle": confidenceAngle } as CSSProperties}
                >
                  {Math.round(prediction.confidence * 100)}%
                </div>
              </div>
            </div>
            <div className="prob-list">
              {prediction.scores.slice(0, 3).map((score) => (
                <div className="prob-row" key={score.cabang_olahraga}>
                  <span>{score.cabang_olahraga}</span>
                  <div className="prob-track">
                    <div
                      className="prob-bar"
                      style={{ width: `${Math.max(score.probability * 100, 2)}%` }}
                    />
                  </div>
                  <b>{Math.round(score.probability * 100)}%</b>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      <section id="dashboard" className="section">
        <div className="section-head">
          <div>
            <h2>Dashboard model</h2>
            <p>
              Ringkasan data, pembagian training-testing, akurasi model, dan visualisasi
              distribusi cabang olahraga dari dataset final yang siap masuk sistem.
            </p>
          </div>
        </div>

        <div className="grid-4">
          <StatCard
            icon={Database}
            label="Total dataset"
            value={formatNumber(rows.length)}
            sub="Data siap masuk sistem"
          />
          <StatCard
            icon={Layers3}
            label="Cabang olahraga"
            value={formatNumber(model.classes.length)}
            sub="Label target klasifikasi"
          />
          <StatCard
            icon={Gauge}
            label="Akurasi testing"
            value={formatPercent(evaluation.accuracy)}
            sub={`${evaluation.correct}/${evaluation.total} data testing benar`}
          />
          <StatCard
            icon={ShieldCheck}
            label="Split data"
            value="80:20"
            sub={`${formatNumber(evaluation.trainingCount)} training · ${formatNumber(evaluation.testingCount)} testing`}
          />
        </div>

        <div className="dashboard-grid section">
          <div className="chart-card glass">
            <h3>Distribusi cabang olahraga terbesar</h3>
            <p className="card-caption">
              Sepuluh cabang olahraga dengan jumlah data terbanyak pada dataset.
            </p>
            <div className="chart-wrap">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={distribution} layout="vertical" margin={{ top: 8, right: 24, left: 18, bottom: 8 }}>
                  <CartesianGrid stroke="rgba(255,255,255,.08)" horizontal={false} />
                  <XAxis type="number" stroke="rgba(255,255,255,.55)" />
                  <YAxis dataKey="name" type="category" stroke="rgba(255,255,255,.7)" width={116} />
                  <Tooltip cursor={{ fill: "rgba(255,255,255,.06)" }} />
                  <Bar dataKey="count" radius={[0, 12, 12, 0]}>
                    {distribution.map((entry, index) => (
                      <Cell key={`dist-${entry.name}`} fill={COLORS[index % COLORS.length]} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="chart-card glass">
            <h3>Komposisi jenis kelamin</h3>
            <p className="card-caption">Perbandingan jumlah atlet laki-laki dan perempuan.</p>
            <div className="chart-wrap small">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Tooltip />
                  <Pie
                    data={genderDistribution}
                    dataKey="count"
                    nameKey="name"
                    innerRadius={70}
                    outerRadius={108}
                    paddingAngle={4}
                  >
                    {genderDistribution.map((entry, index) => (
                      <Cell key={`gender-${entry.name}`} fill={COLORS[index % COLORS.length]} />
                    ))}
                  </Pie>
                </PieChart>
              </ResponsiveContainer>
            </div>
            <div className="prob-list">
              {genderDistribution.map((item, index) => (
                <div className="prob-row" key={item.name}>
                  <span>{item.name}</span>
                  <div className="prob-track">
                    <div
                      className="prob-bar"
                      style={{
                        width: `${(item.count / rows.length) * 100}%`,
                        background: COLORS[index % COLORS.length]
                      }}
                    />
                  </div>
                  <b>{item.count}</b>
                </div>
              ))}
            </div>
          </div>
        </div>

        <div className="two-col section">
          <div className="chart-card glass">
            <h3>Relasi tinggi dan berat badan</h3>
            <p className="card-caption">
              Scatter plot sample 420 data pertama untuk melihat pola sebaran fisik atlet.
            </p>
            <div className="chart-wrap">
              <ResponsiveContainer width="100%" height="100%">
                <ScatterChart margin={{ top: 10, right: 22, bottom: 18, left: 2 }}>
                  <CartesianGrid stroke="rgba(255,255,255,.08)" />
                  <XAxis
                    type="number"
                    dataKey="tinggi"
                    name="Tinggi"
                    unit=" cm"
                    stroke="rgba(255,255,255,.62)"
                  />
                  <YAxis
                    type="number"
                    dataKey="berat"
                    name="Berat"
                    unit=" kg"
                    stroke="rgba(255,255,255,.62)"
                  />
                  <Tooltip cursor={{ strokeDasharray: "3 3" }} />
                  <Scatter name="Atlet" data={scatterRows} fill="#9cecff" fillOpacity={0.72} />
                </ScatterChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="chart-card glass">
            <h3>Rata-rata tinggi per cabang</h3>
            <p className="card-caption">
              Sepuluh cabang dengan rata-rata tinggi badan terbesar pada dataset.
            </p>
            <div className="chart-wrap">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={averages} layout="vertical" margin={{ top: 8, right: 24, left: 18, bottom: 8 }}>
                  <CartesianGrid stroke="rgba(255,255,255,.08)" horizontal={false} />
                  <XAxis type="number" domain={[120, 185]} stroke="rgba(255,255,255,.55)" />
                  <YAxis dataKey="className" type="category" stroke="rgba(255,255,255,.7)" width={122} />
                  <Tooltip />
                  <Bar dataKey="tinggi" radius={[0, 12, 12, 0]} fill="#a78bfa" />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>
      </section>

      <section id="atribut" className="section">
        <div className="section-head">
          <div>
            <h2>Analisis pengaruh atribut</h2>
            <p>
              Bagian ini menjawab feedback dosen: faktor mana yang paling berpengaruh.
              Sistem mengacak satu atribut pada data testing, lalu melihat penurunan akurasi.
              Penurunan terbesar berarti atribut tersebut paling berpengaruh.
            </p>
          </div>
        </div>

        <div className="dashboard-grid">
          <div className="chart-card glass">
            <h3>Ranking atribut paling berpengaruh</h3>
            <p className="card-caption">
              Dihitung dengan permutation feature importance terhadap akurasi model Naive Bayes.
            </p>
            <div className="chart-wrap">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={featureImportance}
                  layout="vertical"
                  margin={{ top: 8, right: 24, left: 18, bottom: 8 }}
                >
                  <CartesianGrid stroke="rgba(255,255,255,.08)" horizontal={false} />
                  <XAxis
                    type="number"
                    tickFormatter={(value) => `${Number(value * 100).toFixed(0)}%`}
                    stroke="rgba(255,255,255,.55)"
                  />
                  <YAxis dataKey="label" type="category" stroke="rgba(255,255,255,.7)" width={122} />
                  <Tooltip formatter={(value) => formatPercent(Number(value))} />
                  <Bar dataKey="importanceDrop" radius={[0, 12, 12, 0]}>
                    {featureImportance.map((entry, index) => (
                      <Cell key={`importance-${entry.feature}`} fill={COLORS[index % COLORS.length]} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="form-card glass">
            <h3>Kesimpulan atribut</h3>
            <p className="card-caption">
              Atribut tertinggi adalah atribut yang jika nilainya diacak membuat akurasi turun paling besar.
            </p>
            {strongestFeature ? (
              <div className="result-box">
                <div className="result-label">Faktor paling berpengaruh</div>
                <div className="result-title gradient-text">{strongestFeature.label}</div>
                <div className="metric-sub">
                  Penurunan akurasi: {formatPercent(strongestFeature.importanceDrop)}
                </div>
              </div>
            ) : null}
            <div className="importance-rank">
              {featureImportance.map((item, index) => (
                <div className="importance-row glass-soft" key={item.feature}>
                  <span className="rank-number">#{index + 1}</span>
                  <div>
                    <b>{item.label}</b>
                    <small>
                      Akurasi normal {formatPercent(item.baselineAccuracy)} → setelah diacak {formatPercent(item.shuffledAccuracy)}
                    </small>
                  </div>
                  <span className="chip">-{formatPercent(item.importanceDrop)}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      <section id="prediksi" className="section">
        <div className="section-head">
          <div>
            <h2>Prediksi atlet baru</h2>
            <p>
              Form ini adalah inti sistem. User memasukkan data fisik atlet, lalu sistem
              menghitung probabilitas setiap cabang olahraga menggunakan Naive Bayes.
            </p>
          </div>
        </div>

        <div className="dashboard-grid">
          <div className="form-card glass">
            <h3>Input data atlet</h3>
            <p className="card-caption">Masukkan data tinggi, berat, jenis kelamin, dan usia.</p>
            <div className="form-grid">
              <div className="field">
                <label htmlFor="tinggi">Tinggi badan (cm)</label>
                <input
                  id="tinggi"
                  type="number"
                  value={input.tinggi_badan}
                  onChange={(event) =>
                    setInput((prev) => ({ ...prev, tinggi_badan: Number(event.target.value) }))
                  }
                />
              </div>
              <div className="field">
                <label htmlFor="berat">Berat badan (kg)</label>
                <input
                  id="berat"
                  type="number"
                  value={input.berat_badan}
                  onChange={(event) =>
                    setInput((prev) => ({ ...prev, berat_badan: Number(event.target.value) }))
                  }
                />
              </div>
              <div className="field">
                <label htmlFor="gender">Jenis kelamin</label>
                <select
                  id="gender"
                  value={input.jenis_kelamin}
                  onChange={(event) =>
                    setInput((prev) => ({ ...prev, jenis_kelamin: event.target.value }))
                  }
                >
                  {model.genders.map((gender) => (
                    <option key={gender} value={gender}>
                      {gender}
                    </option>
                  ))}
                </select>
              </div>
              <div className="field">
                <label htmlFor="usia">Usia tahun 2022</label>
                <input
                  id="usia"
                  type="number"
                  value={input.usia}
                  onChange={(event) =>
                    setInput((prev) => ({ ...prev, usia: Number(event.target.value) }))
                  }
                />
              </div>
            </div>
          </div>

          <div className="form-card glass">
            <h3>Hasil klasifikasi</h3>
            <p className="card-caption">
              Cabang olahraga dengan probabilitas tertinggi menjadi hasil prediksi.
            </p>
            <div className="result-box">
              <div className="result-label">Cabang olahraga yang diprediksi</div>
              <div className="result-title gradient-text">{prediction.predictedClass}</div>
              <div className="metric-sub">Confidence: {formatPercent(prediction.confidence)}</div>
            </div>
            <div className="prob-list">
              {prediction.scores.slice(0, 6).map((score) => (
                <div className="prob-row" key={score.cabang_olahraga}>
                  <span>{score.cabang_olahraga}</span>
                  <div className="prob-track">
                    <div
                      className="prob-bar"
                      style={{ width: `${Math.max(score.probability * 100, 2)}%` }}
                    />
                  </div>
                  <b>{Math.round(score.probability * 100)}%</b>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      <section id="massal" className="section">
        <div className="section-head">
          <div>
            <h2>Prediksi massal Excel/CSV</h2>
            <p>
              Client bisa upload banyak data sekaligus dalam format CSV, XLS, atau XLSX.
              Hasil prediksi langsung keluar di browser tanpa input satu-satu dan tanpa menyimpan file client ke database.
            </p>
          </div>
        </div>

        <div className="dashboard-grid">
          <div className="form-card glass">
            <h3>Upload data client</h3>
            <p className="card-caption">
              Kolom wajib: tinggi badan, berat badan, jenis kelamin, dan usia. Jika tidak ada usia,
              sistem juga bisa membaca tanggal lahir lalu menghitung usia berdasarkan tahun 2022.
            </p>
            <label className="upload-zone" htmlFor="bulk-upload">
              <FileSpreadsheet size={34} />
              <b>{isParsingBulk ? "Membaca file..." : "Pilih atau drag file Excel/CSV"}</b>
              <span>Format: .csv, .xls, .xlsx · hasil keluar otomatis</span>
              <input
                id="bulk-upload"
                type="file"
                accept=".csv,.xls,.xlsx"
                onChange={handleBulkFileUpload}
              />
            </label>

            {bulkFileName ? (
              <div className="file-info glass-soft">
                <CheckCircle2 size={18} />
                <span>{compactFileName(bulkFileName)}</span>
              </div>
            ) : null}

            {bulkError ? (
              <div className="alert-box">
                <AlertTriangle size={18} />
                <span>{bulkError}</span>
              </div>
            ) : null}

            <div className="mini-grid">
              <StatCard
                icon={FileSpreadsheet}
                label="Data terbaca"
                value={formatNumber(bulkResults.length)}
                sub="Baris yang valid untuk prediksi"
              />
              <StatCard
                icon={Gauge}
                label="Rata-rata confidence"
                value={formatPercent(averageBulkConfidence)}
                sub="Rata-rata keyakinan model"
              />
            </div>

            <div className="file-actions">
              <button className="btn btn-primary" onClick={handleDownloadBulkResults} disabled={bulkResults.length === 0}>
                Download Hasil <Download size={18} />
              </button>
              <a className="btn" href="/template_prediksi_massal.csv" download>
                Download Template <Download size={18} />
              </a>
              <button className="btn" onClick={() => setBulkRows([])} disabled={bulkResults.length === 0}>
                Reset Data
              </button>
            </div>
          </div>

          <div className="chart-card glass">
            <h3>Distribusi hasil prediksi massal</h3>
            <p className="card-caption">
              Ringkasan cabang olahraga yang paling banyak keluar dari file yang diupload.
            </p>
            {bulkResults.length > 0 ? (
              <div className="chart-wrap small">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={bulkDistribution} layout="vertical" margin={{ top: 8, right: 24, left: 18, bottom: 8 }}>
                    <CartesianGrid stroke="rgba(255,255,255,.08)" horizontal={false} />
                    <XAxis type="number" stroke="rgba(255,255,255,.55)" />
                    <YAxis dataKey="name" type="category" stroke="rgba(255,255,255,.7)" width={116} />
                    <Tooltip />
                    <Bar dataKey="count" radius={[0, 12, 12, 0]}>
                      {bulkDistribution.map((entry, index) => (
                        <Cell key={`bulk-${entry.name}`} fill={COLORS[index % COLORS.length]} />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            ) : (
              <div className="empty-upload glass-soft">
                <UploadCloud size={40} />
                <b>Belum ada file diupload</b>
                <span>Upload file untuk melihat hasil klasifikasi massal.</span>
              </div>
            )}

            {bulkComparedRows.length > 0 ? (
              <div className="result-box">
                <div className="result-label">Akurasi terhadap label aktual pada file</div>
                <div className="result-title gradient-text">
                  {formatPercent(bulkCorrectRows.length / bulkComparedRows.length)}
                </div>
                <div className="metric-sub">
                  {bulkCorrectRows.length}/{bulkComparedRows.length} data sesuai label aktual
                </div>
              </div>
            ) : null}
          </div>
        </div>

        {bulkResults.length > 0 ? (
          <div className="table-card glass section">
            <h3>Tabel hasil prediksi massal</h3>
            <p className="card-caption">
              Preview 80 data pertama dari file client. Hasil lengkap bisa diunduh lewat tombol Download Hasil.
            </p>
            <div className="table-scroll tall">
              <table>
                <thead>
                  <tr>
                    <th>No</th>
                    <th>Nama</th>
                    <th>Tinggi</th>
                    <th>Berat</th>
                    <th>Gender</th>
                    <th>Usia</th>
                    <th>Aktual</th>
                    <th>Prediksi</th>
                    <th>Confidence</th>
                    <th>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {bulkResults.slice(0, 80).map((row, index) => (
                    <tr key={`${row.rowNumber}-${index}`}>
                      <td>{index + 1}</td>
                      <td>{row.nama ?? "-"}</td>
                      <td>{row.tinggi_badan}</td>
                      <td>{row.berat_badan}</td>
                      <td>{row.jenis_kelamin}</td>
                      <td>{row.usia}</td>
                      <td>{row.cabang_olahraga ?? "-"}</td>
                      <td>{row.hasil_prediksi}</td>
                      <td>{formatPercent(row.confidence)}</td>
                      <td>{row.status}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        ) : null}
      </section>

      <section id="proses" className="section">
        <div className="section-head">
          <div>
            <h2>Proses Naive Bayes</h2>
            <p>
              Sistem memakai Gaussian Naive Bayes untuk fitur numerik dan Laplace smoothing
              untuk fitur kategori jenis kelamin.
            </p>
          </div>
        </div>

        <div className="two-col">
          <div className="code-card">
            <code>
              P(Cabang | Data Atlet) = P(Cabang) × P(Tinggi | Cabang) × P(Berat | Cabang) × P(Usia | Cabang) × P(Jenis Kelamin | Cabang)
              <br />
              <br />
              Fitur numerik: tinggi badan, berat badan, usia
              <br />
              Fitur kategori: jenis kelamin
              <br />
              Label target: cabang olahraga
            </code>
          </div>

          <div className="table-card glass">
            <h3>Prior probability</h3>
            <p className="card-caption">Peluang awal setiap cabang olahraga berdasarkan data training.</p>
            <div className="table-scroll">
              <table>
                <thead>
                  <tr>
                    <th>Cabang</th>
                    <th>Data</th>
                    <th>Prior</th>
                  </tr>
                </thead>
                <tbody>
                  {model.classes.map((className) => (
                    <tr key={className}>
                      <td>{className}</td>
                      <td>{model.classStats[className].count}</td>
                      <td>{formatPercent(model.classStats[className].prior)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>

        <div className="table-card glass section">
          <h3>Parameter Gaussian per cabang olahraga</h3>
          <p className="card-caption">
            Mean dan standar deviasi dipakai untuk menghitung peluang fitur numerik.
          </p>
          <div className="table-scroll">
            <table>
              <thead>
                <tr>
                  <th>Cabang</th>
                  <th>Mean tinggi</th>
                  <th>Std tinggi</th>
                  <th>Mean berat</th>
                  <th>Std berat</th>
                  <th>Mean usia</th>
                  <th>Std usia</th>
                </tr>
              </thead>
              <tbody>
                {model.classes.map((className) => {
                  const stat = model.classStats[className].numeric;
                  return (
                    <tr key={className}>
                      <td>{className}</td>
                      <td>{stat.tinggi_badan.mean.toFixed(2)}</td>
                      <td>{stat.tinggi_badan.std.toFixed(2)}</td>
                      <td>{stat.berat_badan.mean.toFixed(2)}</td>
                      <td>{stat.berat_badan.std.toFixed(2)}</td>
                      <td>{stat.usia.mean.toFixed(2)}</td>
                      <td>{stat.usia.std.toFixed(2)}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      </section>

      <section id="dataset" className="section">
        <div className="section-head">
          <div>
            <h2>Dataset final</h2>
            <p>
              Data yang ditampilkan adalah data olahan yang sudah siap dimasukkan ke sistem.
              Kolom identitas sensitif tidak dimasukkan ke website.
            </p>
          </div>
        </div>

        <div className="two-col">
          <div className="table-card glass">
            <h3>Semua cabang olahraga</h3>
            <p className="card-caption">Jumlah data per label target.</p>
            <div className="table-scroll">
              <table>
                <thead>
                  <tr>
                    <th>Cabang</th>
                    <th>Jumlah</th>
                  </tr>
                </thead>
                <tbody>
                  {allDistribution.map((item) => (
                    <tr key={item.name}>
                      <td>{item.name}</td>
                      <td>{item.count}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="table-card glass">
            <h3>Preview data atlet</h3>
            <p className="card-caption">Contoh 18 data pertama yang masuk ke model.</p>
            <div className="table-scroll">
              <table>
                <thead>
                  <tr>
                    <th>Tinggi</th>
                    <th>Berat</th>
                    <th>Gender</th>
                    <th>Usia</th>
                    <th>Cabang</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.slice(0, 18).map((row, index) => (
                    <tr key={`${row.cabang_olahraga}-${index}`}>
                      <td>{row.tinggi_badan}</td>
                      <td>{row.berat_badan}</td>
                      <td>{row.jenis_kelamin}</td>
                      <td>{row.usia}</td>
                      <td>{row.cabang_olahraga}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </section>

      <footer className="footer glass-soft">
        <span>
          <Trophy size={16} /> Sistem data mining klasifikasi cabang olahraga atlet.
        </span>
        <span>
          <UploadCloud size={16} /> Next.js · Supabase · Vercel · Naive Bayes
        </span>
      </footer>
    </main>
  );
}

# SportMind AI — Website Klasifikasi Cabang Olahraga Atlet

Starter project ini dibuat untuk proyek sistem data mining:

**Klasifikasi Cabang Olahraga Atlet Berdasarkan Tinggi Badan, Berat Badan, Jenis Kelamin, dan Usia Menggunakan Metode Naive Bayes**

Desain website dibuat dengan konsep **luxury liquid glass**, dashboard chart, form prediksi, proses Naive Bayes, dan preview dataset.

---

## Stack

- **Next.js** untuk website
- **TypeScript** untuk coding yang lebih rapi
- **Recharts** untuk chart dashboard
- **Supabase** untuk database online
- **Vercel** untuk deploy
- **Naive Bayes** dibuat manual di TypeScript, bukan cuma library jadi

---

## Data yang dipakai

File seed ada di:

```txt
public/data_atlet_seed.csv
```

Kolom:

```txt
tinggi_badan, berat_badan, jenis_kelamin, usia, cabang_olahraga
```

Jumlah data: **1.265 data**  
Jumlah cabang olahraga: **18 cabang**  
Usia dihitung berdasarkan tahun **2022**.

Website akan mencoba mengambil data dari Supabase dulu. Kalau Supabase belum diatur, website tetap jalan memakai CSV lokal ini.

---

## Cara menjalankan di laptop

1. Install Node.js versi LTS.
2. Buka terminal di folder project ini.
3. Jalankan:

```bash
npm install
npm run dev
```

4. Buka browser:

```txt
http://localhost:3000
```

---

## Cara setup Supabase dari nol

### 1. Buat project Supabase

1. Buka Supabase.
2. Klik **New Project**.
3. Isi nama project, password database, dan region.
4. Tunggu sampai project selesai dibuat.

### 2. Buat tabel database

1. Masuk ke menu **SQL Editor**.
2. Klik **New query**.
3. Copy isi file ini:

```txt
database/supabase_schema.sql
```

4. Klik **Run**.

Setelah itu akan terbentuk tabel:

- `data_atlet`
- `hasil_prediksi`

### 3. Import dataset

1. Masuk ke **Table Editor**.
2. Pilih tabel **data_atlet**.
3. Klik **Insert** atau **Import data from CSV**.
4. Upload file:

```txt
public/data_atlet_seed.csv
```

5. Pastikan kolomnya masuk seperti ini:

```txt
tinggi_badan -> integer
berat_badan -> integer
jenis_kelamin -> text
usia -> integer
cabang_olahraga -> text
```

Kolom `id` dan `created_at` tidak perlu diisi karena otomatis dibuat oleh Supabase.

### 4. Ambil API Key Supabase

1. Masuk ke **Project Settings**.
2. Pilih **API**.
3. Copy:

```txt
Project URL
anon public key
```

### 5. Buat file `.env.local`

Di root project, buat file:

```txt
.env.local
```

Isi:

```env
NEXT_PUBLIC_SUPABASE_URL=https://project-id.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=isi_anon_key_supabase_kamu
```

Setelah itu jalankan ulang:

```bash
npm run dev
```

Kalau berhasil, bagian kanan navbar akan menampilkan sumber data **Supabase**.

---

## Cara deploy ke Vercel

1. Upload project ke GitHub.
2. Buka Vercel.
3. Klik **Add New Project**.
4. Pilih repository project ini.
5. Tambahkan environment variable:

```txt
NEXT_PUBLIC_SUPABASE_URL
NEXT_PUBLIC_SUPABASE_ANON_KEY
```

6. Klik **Deploy**.

---

## Struktur folder penting

```txt
app/
  layout.tsx        Metadata dan root layout
  page.tsx          Tampilan utama website
  globals.css       Desain luxury liquid glass

lib/
  naive-bayes.ts    Algoritma Gaussian Naive Bayes
  supabase.ts       Koneksi Supabase
  csv.ts            Parser CSV lokal
  types.ts          Type data atlet

public/
  data_atlet_seed.csv

database/
  supabase_schema.sql
```

---

## Fitur yang sudah dibuat

- Dashboard total data
- Dashboard jumlah cabang olahraga
- Chart distribusi cabang olahraga
- Chart komposisi jenis kelamin
- Scatter plot tinggi vs berat badan
- Chart rata-rata tinggi per cabang
- Form prediksi atlet baru
- Output prediksi cabang olahraga
- Probabilitas tiap cabang olahraga
- Proses Naive Bayes
- Prior probability
- Mean dan standar deviasi tiap fitur numerik
- Preview dataset final

---

## Catatan presentasi

Kalimat aman untuk menjelaskan sistem:

> Dataset mentah diolah terlebih dahulu secara manual. Kolom yang tidak relevan seperti identitas pribadi tidak dimasukkan ke sistem. Data yang digunakan sistem hanya tinggi badan, berat badan, jenis kelamin, usia, dan cabang olahraga. Setelah data siap, sistem melakukan pembagian data training dan testing, menghitung model Naive Bayes, menampilkan akurasi, dan memprediksi cabang olahraga atlet baru berdasarkan probabilitas tertinggi.


## Format file untuk prediksi massal

Menu **Prediksi Massal Excel/CSV** menerima file `.csv`, `.xls`, atau `.xlsx`.
Kolom wajib minimal:

| Kolom | Alias yang bisa dibaca |
|---|---|
| tinggi badan | `tinggi`, `tinggi_badan`, `TB`, `height` |
| berat badan | `berat`, `berat_badan`, `BB`, `weight` |
| jenis kelamin | `jenis_kelamin`, `gender`, `JK` |
| usia | `umur`, `age`, `usia 2022` |

Jika tidak ada kolom `usia`, sistem bisa membaca `tanggal lahir` / `tgl_lahir` lalu menghitung usia berdasarkan tahun 2022.
Kolom opsional yang juga didukung: `nama` dan `cabang olahraga`. Jika file memiliki kolom cabang olahraga, sistem akan menampilkan status `Sesuai` atau `Berbeda` antara label aktual dan hasil prediksi.

## Analisis pengaruh atribut

Bagian **Analisis Pengaruh Atribut** memakai permutation feature importance. Sistem menghitung akurasi normal, lalu mengacak satu atribut pada data testing. Atribut dengan penurunan akurasi terbesar dianggap sebagai faktor yang paling berpengaruh terhadap klasifikasi cabang olahraga.

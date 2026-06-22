export type Gender = "Laki-laki" | "Perempuan" | string;

export type Athlete = {
  id?: number;
  tinggi_badan: number;
  berat_badan: number;
  jenis_kelamin: Gender;
  usia: number;
  cabang_olahraga: string;
};

export type AthleteInput = Omit<Athlete, "id" | "cabang_olahraga">;

export type PredictionScore = {
  cabang_olahraga: string;
  probability: number;
  logScore: number;
};

export type PredictionResult = {
  predictedClass: string;
  confidence: number;
  scores: PredictionScore[];
};

// Reference lookup table mapping hardware categories to synthetic benchmark metrics
const BENCHMARK_PROFILES = {
  RAM: {
    category: "RAM",
    benchmarkLabel: "AIDA64 Read",
    benchmarkScore: 92400,
    normalizedScore: 9600
  },
  GPU: {
    category: "GPU",
    benchmarkLabel: "3DMark TimeSpy",
    benchmarkScore: 22850,
    normalizedScore: 22850
  },
  CPU: {
    category: "CPU",
    benchmarkLabel: "PassMark CPU",
    benchmarkScore: 34280,
    normalizedScore: 34280
  },
  SSD: {
    category: "SSD",
    benchmarkLabel: "CrystalDisk Seq",
    benchmarkScore: 7450,
    normalizedScore: 14900
  }
};

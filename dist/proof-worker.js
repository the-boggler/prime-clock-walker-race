import { analyzeProofNumber } from './proof-math.js';

self.onmessage = ({ data }) => {
  const { jobId, value, budgetMs } = data;
  try {
    const result = analyzeProofNumber(BigInt(value), budgetMs);
    self.postMessage({ jobId, result: Object.fromEntries(Object.entries(result).map(([key, item]) => [key, typeof item === 'bigint' ? item.toString() : item])) });
  } catch (error) {
    self.postMessage({ jobId, error: error instanceof Error ? error.message : 'Analysis stopped.' });
  }
};

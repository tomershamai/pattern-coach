// Made by tools/level-norms.mjs from 2092 rated Lichess games (November 2026, CC0).
// The share of games with each mistake, for players rated 750, 1050, 1350, 1650, 1950, 2250. The last number: how alike people of one level are (higher = more alike).
export const MID = [750,1050,1350,1650,1950,2250];
export const NORMS = {
  hung_piece: [0.2,0.155,0.102,0.069,0.051,0.047,9.1],
  bad_trade: [0.135,0.112,0.08,0.059,0.051,0.041,11.7],
  ignored_threat: [0.207,0.171,0.123,0.088,0.074,0.075,20],
  left_undefended: [0.1,0.082,0.061,0.047,0.037,0.032,20],
  walked_into_tactic: [0.438,0.449,0.454,0.419,0.391,0.384,20],
  allowed_mate: [0.093,0.089,0.08,0.071,0.065,0.062,20],
  missed_capture: [0.223,0.183,0.16,0.15,0.126,0.114,20],
  missed_tactic: [0.27,0.235,0.22,0.222,0.228,0.225,20],
  missed_mate: [0.055,0.04,0.026,0.017,0.013,0.013,10.8],
  wrong_capture: [0.263,0.24,0.227,0.23,0.226,0.213,20],
  lost_pawn: [0.337,0.373,0.419,0.411,0.376,0.357,20],
  king_exposed: [0.091,0.079,0.078,0.083,0.079,0.074,20],
  passed_pawn: [0.023,0.026,0.031,0.036,0.037,0.039,20],
  opening: [0.166,0.171,0.149,0.104,0.076,0.062,5.1],
  endgame: [0.019,0.029,0.031,0.029,0.031,0.032,6.3],
  their_plan: [0.186,0.19,0.207,0.227,0.231,0.226,20],
  initiative: [0.125,0.14,0.154,0.151,0.147,0.143,20],
  passive: [0.09,0.101,0.108,0.094,0.084,0.081,20],
  pawn_break: [0.054,0.061,0.071,0.065,0.058,0.06,10.3],
  pawn_weak: [0.047,0.045,0.049,0.057,0.055,0.049,20],
  trade: [0.051,0.043,0.047,0.064,0.067,0.053,4.5],
  bad_square: [0.047,0.052,0.067,0.077,0.077,0.075,20],
};
// What is normal for this rating (Lichess scale).
export function norm(pattern, rating) {
  const l = NORMS[pattern]; if (!l) return null; const r = Math.max(MID[0], Math.min(MID.at(-1), rating)), i = Math.min(MID.length - 2, MID.findLastIndex(m => m <= r)), t = (r - MID[i]) / (MID[i + 1] - MID[i]);
  return { mu: l[i] + (l[i + 1] - l[i]) * t, a: l.at(-1) };
}

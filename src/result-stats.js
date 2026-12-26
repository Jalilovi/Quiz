// Accept only the completed player's own authoritative review and score gap.
export function finishedStats(result, { streak = false, rival = false } = {}) {
  const stats = {}
  if (result?.phase !== 'finished') return stats
  const rows = result.review
  if (streak && Array.isArray(rows) && rows.length && rows.length === result.total) {
    let best = 0, run = 0
    for (const row of rows) {
      const valid = Number.isInteger(row?.choice) && row.choice >= 0 && row.choice < 4
      run = valid && row.choice === row.correct ? run + 1 : 0
      best = Math.max(best, run)
    }
    stats.streak = best
  }
  if (rival && Number.isSafeInteger(result.nextGap) && result.nextGap > 0)
    stats.gap = result.nextGap
  return stats
}

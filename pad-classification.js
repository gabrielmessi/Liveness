// Classificação temporal descritiva; não representa probabilidade calibrada nem decisão antifraude.
export const PAD_WINDOW_SIZE = 8;
export const PAD_MIN_PREDICTIONS = 6;

export function summarizePadWindow(history) {
  const samples = history.length;
  const votes = history.filter(item => item.live).length;
  const nonLiveVotes = samples - votes;
  const meanLiveScore = samples
    ? history.reduce((sum, item) => sum + item.score, 0) / samples
    : 0;

  let verdict = "inconclusivo";
  if (samples === PAD_WINDOW_SIZE) {
    if (votes >= PAD_MIN_PREDICTIONS) verdict = "classe-1-predominante";
    else if (nonLiveVotes >= PAD_MIN_PREDICTIONS) verdict = "classes-0-2-predominantes";
  }

  return { verdict, votes, nonLiveVotes, samples, meanLiveScore };
}

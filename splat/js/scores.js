const KEY = "splat-trail-scores-v1";

function emptyBoard() {
  return { runs: [], bestByCharacter: {} };
}

export function loadScores() {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return emptyBoard();
    const data = JSON.parse(raw);
    return {
      runs: Array.isArray(data.runs) ? data.runs : [],
      bestByCharacter: data.bestByCharacter && typeof data.bestByCharacter === "object" ? data.bestByCharacter : {},
    };
  } catch {
    return emptyBoard();
  }
}

export function recordRun(run) {
  const board = loadScores();
  const entry = {
    character: run.character,
    score: run.score,
    time: run.time,
    splats: run.splats,
    at: Date.now(),
  };
  board.runs.push(entry);
  board.runs.sort((a, b) => b.score - a.score || b.time - a.time);
  board.runs = board.runs.slice(0, 10);
  const prev = board.bestByCharacter[run.character];
  const isBest = !prev || run.score > prev.score;
  if (isBest) board.bestByCharacter[run.character] = entry;
  localStorage.setItem(KEY, JSON.stringify(board));
  return { board, isBest, best: board.bestByCharacter[run.character] };
}

export function bestScore(character) {
  const board = loadScores();
  return board.bestByCharacter[character]?.score ?? 0;
}

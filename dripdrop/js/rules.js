export const COLS = 8;
export const ROWS = 12;
export const DANGER_ROW = 2;
export const COLORS = 5;
export const HIGH_KEY = "drip_drop_high_v1";

export const KIND = { BLOB: 0, SHROOM: 1, RAINBOW: 2, BOMB: 3, GARBAGE: 4 };

const DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1]];
const ROT = [[0, -1], [1, 0], [0, 1], [-1, 0]];

export function mulberry32(seed) {
  let a = seed >>> 0;
  return function rng() {
    a |= 0; a = a + 0x6D2B79F5 | 0;
    let t = Math.imul(a ^ a >>> 15, 1 | a);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}

export function emptyBoard() {
  return Array.from({ length: ROWS }, () => Array(COLS).fill(null));
}

export function cloneBoard(board) {
  return board.map((row) => row.map((cell) => (cell ? { ...cell } : null)));
}

export function inBounds(x, y) {
  return x >= 0 && x < COLS && y >= 0 && y < ROWS;
}

export function colorCountForLevel(level) {
  return level >= 3 ? 5 : 4;
}

export function fallInterval(level) {
  return Math.max(6, 50 - (level - 1) * 3);
}

function randInt(rng, n) {
  return Math.floor(rng() * n);
}

export function makePiece(kind, color) {
  return { kind, color };
}

export function randomPiece(rng, level) {
  const colors = colorCountForLevel(level);
  const roll = rng();
  if (roll < 0.04) return makePiece(KIND.BOMB, 0);
  if (roll < 0.08) return makePiece(KIND.RAINBOW, 0);
  if (roll < 0.22) return makePiece(KIND.SHROOM, randInt(rng, colors));
  return makePiece(KIND.BLOB, randInt(rng, colors));
}

export function randomPair(rng, level) {
  return { axis: randomPiece(rng, level), child: randomPiece(rng, level) };
}

export function pairCells(pair) {
  const [dx, dy] = ROT[pair.rot & 3];
  return [
    { x: pair.x, y: pair.y, piece: pair.axis, role: "axis" },
    { x: pair.x + dx, y: pair.y + dy, piece: pair.child, role: "child" },
  ];
}

export function cellFree(board, x, y) {
  if (x < 0 || x >= COLS || y >= ROWS) return false;
  if (y < 0) return true;
  return !board[y][x];
}

export function pairFits(board, pair) {
  return pairCells(pair).every((c) => cellFree(board, c.x, c.y));
}

export function spawnPair(board, pieces) {
  const pair = { axis: pieces.axis, child: pieces.child, x: 3, y: 1, rot: 0 };
  return pairFits(board, pair) ? pair : null;
}

export function tryMove(board, pair, dx, dy) {
  const next = { ...pair, x: pair.x + dx, y: pair.y + dy };
  return pairFits(board, next) ? next : pair;
}

export function tryRotate(board, pair, dir) {
  const rot = (pair.rot + dir + 4) & 3;
  const kicks = [[0, 0], [-1, 0], [1, 0], [0, -1], [-1, -1], [1, -1], [0, 1]];
  for (const [kx, ky] of kicks) {
    const next = { ...pair, rot, x: pair.x + kx, y: pair.y + ky };
    if (pairFits(board, next)) return next;
  }
  return pair;
}

export function ghostPair(board, pair) {
  let g = { ...pair };
  while (true) {
    const next = { ...g, y: g.y + 1 };
    if (!pairFits(board, next)) return g;
    g = next;
  }
}

export function lockPair(board, pair) {
  const next = cloneBoard(board);
  for (const c of pairCells(pair)) {
    if (c.y >= 0 && c.y < ROWS && c.x >= 0 && c.x < COLS) next[c.y][c.x] = { ...c.piece };
  }
  return next;
}

export function applyGravity(board) {
  const next = emptyBoard();
  for (let x = 0; x < COLS; x++) {
    let write = ROWS - 1;
    for (let y = ROWS - 1; y >= 0; y--) {
      if (board[y][x]) next[write--][x] = { ...board[y][x] };
    }
  }
  return next;
}

function matches(a, b) {
  if (!a || !b) return false;
  if (a.kind === KIND.GARBAGE || b.kind === KIND.GARBAGE) return false;
  if (a.kind === KIND.BOMB || b.kind === KIND.BOMB) return false;
  if (a.kind === KIND.RAINBOW || b.kind === KIND.RAINBOW) return true;
  return a.color === b.color;
}

export function findGroups(board) {
  const seen = Array.from({ length: ROWS }, () => Array(COLS).fill(false));
  const groups = [];
  for (let y = 0; y < ROWS; y++) {
    for (let x = 0; x < COLS; x++) {
      const cell = board[y][x];
      if (!cell || seen[y][x] || cell.kind === KIND.GARBAGE || cell.kind === KIND.BOMB) continue;
      const stack = [[x, y]];
      const cells = [];
      seen[y][x] = true;
      while (stack.length) {
        const [cx, cy] = stack.pop();
        cells.push([cx, cy]);
        for (const [dx, dy] of DIRS) {
          const nx = cx + dx, ny = cy + dy;
          if (!inBounds(nx, ny) || seen[ny][nx]) continue;
          if (matches(board[cy][cx], board[ny][nx]) || matches(cell, board[ny][nx])) {
            seen[ny][nx] = true;
            stack.push([nx, ny]);
          }
        }
      }
      const colored = cells.filter(([cx, cy]) => board[cy][cx].kind !== KIND.RAINBOW);
      if (cells.length >= 4 && (colored.length >= 1 || cells.length >= 4)) groups.push(cells);
    }
  }
  return groups;
}

function bombBlast(board, x, y, marked) {
  for (let yy = y - 1; yy <= y + 1; yy++) {
    for (let xx = x - 1; xx <= x + 1; xx++) {
      if (inBounds(xx, yy) && board[yy][xx]) marked[yy][xx] = true;
    }
  }
}

export function resolvePops(board) {
  const groups = findGroups(board);
  const marked = Array.from({ length: ROWS }, () => Array(COLS).fill(false));
  let popped = 0;
  const colors = new Set();
  for (const group of groups) {
    for (const [x, y] of group) {
      marked[y][x] = true;
      const cell = board[y][x];
      if (cell && cell.kind !== KIND.RAINBOW) colors.add(cell.color);
    }
  }
  for (let y = 0; y < ROWS; y++) {
    for (let x = 0; x < COLS; x++) {
      if (!marked[y][x]) continue;
      for (const [dx, dy] of DIRS) {
        const nx = x + dx, ny = y + dy;
        if (inBounds(nx, ny) && board[ny][nx] && board[ny][nx].kind === KIND.BOMB) {
          bombBlast(board, nx, ny, marked);
        }
      }
      if (board[y][x] && board[y][x].kind === KIND.BOMB) bombBlast(board, x, y, marked);
    }
  }
  // Bombs sitting on the board also tick if a neighbouring group popped; already handled.
  // Isolated bombs do not pop on their own.
  const next = cloneBoard(board);
  const poppedCells = [];
  for (let y = 0; y < ROWS; y++) {
    for (let x = 0; x < COLS; x++) {
      if (marked[y][x] && next[y][x]) {
        poppedCells.push({ x, y, piece: next[y][x] });
        next[y][x] = null;
        popped++;
      }
    }
  }
  return { board: next, popped, poppedCells, groupCount: groups.length, colorCount: colors.size, groups };
}

export function scorePop(popped, chain, groupCount, colorCount, level) {
  if (popped <= 0) return 0;
  const chainBonus = [0, 0, 8, 16, 32, 64, 96, 128, 160, 192, 224, 256, 288, 320, 352, 384][Math.min(chain, 15)];
  const groupBonus = groupCount > 1 ? (groupCount - 1) * 8 : 0;
  const colorBonus = colorCount > 1 ? (colorCount - 1) * 4 : 0;
  const sizeBonus = popped >= 11 ? 16 : popped >= 8 ? 8 : popped >= 5 ? 2 : 0;
  const mult = Math.max(1, chainBonus + groupBonus + colorBonus + sizeBonus);
  return 10 * popped * mult * Math.max(1, level);
}

export function stackPastDanger(board) {
  for (let y = 0; y < DANGER_ROW; y++) {
    for (let x = 0; x < COLS; x++) if (board[y][x]) return true;
  }
  return false;
}

export function highestOccupied(board) {
  for (let y = 0; y < ROWS; y++) {
    for (let x = 0; x < COLS; x++) if (board[y][x]) return y;
  }
  return ROWS;
}

export function loadHigh() {
  try { return Math.max(0, Number(localStorage.getItem(HIGH_KEY)) || 0); } catch { return 0; }
}

export function saveHigh(score) {
  const high = Math.max(loadHigh(), score | 0);
  try { localStorage.setItem(HIGH_KEY, String(high)); } catch {}
  return high;
}

export function createGame(seed = (Date.now() ^ 0x9e3779b9) >>> 0) {
  const rng = mulberry32(seed);
  const next = randomPair(rng, 1);
  return {
    rng,
    seed,
    board: emptyBoard(),
    pair: null,
    next,
    hold: null,
    holdUsed: false,
    score: 0,
    high: 0,
    level: 1,
    chain: 0,
    lastChain: 0,
    fever: 0,
    feverTime: 0,
    pieces: 0,
    phase: "idle",
    phaseT: 0,
    fallT: 0,
    lockT: 0,
    poppedCells: [],
    pendingScore: 0,
    gameOver: false,
  };
}

export function startRound(game) {
  game.board = emptyBoard();
  game.score = 0;
  game.level = 1;
  game.chain = 0;
  game.lastChain = 0;
  game.fever = 0;
  game.feverTime = 0;
  game.pieces = 0;
  game.hold = null;
  game.holdUsed = false;
  game.gameOver = false;
  game.phase = "fall";
  game.phaseT = 0;
  game.fallT = 0;
  game.lockT = 0;
  game.poppedCells = [];
  game.pendingScore = 0;
  game.next = randomPair(game.rng, game.level);
  game.pair = spawnPair(game.board, game.next);
  game.next = randomPair(game.rng, game.level);
  if (!game.pair) {
    game.gameOver = true;
    game.phase = "over";
  }
  return game;
}

function afterLock(game) {
  game.board = lockPair(game.board, game.pair);
  game.pair = null;
  game.holdUsed = false;
  game.pieces += 1;
  if (game.pieces % 18 === 0) game.level = Math.min(15, game.level + 1);
  game.chain = 0;
  game.phase = "settle";
  game.phaseT = 0;
}

export function hardDrop(game) {
  if (!game.pair || game.phase !== "fall") return;
  game.pair = ghostPair(game.board, game.pair);
  afterLock(game);
}

export function holdPair(game) {
  if (!game.pair || game.phase !== "fall" || game.holdUsed) return false;
  const current = { axis: game.pair.axis, child: game.pair.child };
  if (game.hold) {
    const swapped = spawnPair(game.board, game.hold);
    if (!swapped) return false;
    game.pair = swapped;
    game.hold = current;
  } else {
    game.hold = current;
    game.pair = spawnPair(game.board, game.next);
    game.next = randomPair(game.rng, game.level);
    if (!game.pair) {
      game.gameOver = true;
      game.phase = "over";
      return true;
    }
  }
  game.holdUsed = true;
  game.fallT = 0;
  game.lockT = 0;
  return true;
}

export function stepGame(game, input) {
  if (game.gameOver || game.phase === "over") return game;
  if (game.feverTime > 0) game.feverTime--;

  if (game.phase === "fall" && game.pair) {
    if (input.left) game.pair = tryMove(game.board, game.pair, -1, 0);
    if (input.right) game.pair = tryMove(game.board, game.pair, 1, 0);
    if (input.rotCW) game.pair = tryRotate(game.board, game.pair, 1);
    if (input.rotCCW) game.pair = tryRotate(game.board, game.pair, -1);
    if (input.hold) holdPair(game);
    if (input.hard) {
      hardDrop(game);
      return game;
    }
    const interval = input.down ? 2 : fallInterval(game.level);
    game.fallT++;
    const dropped = tryMove(game.board, game.pair, 0, 1);
    const grounded = dropped === game.pair;
    if (game.fallT >= interval) {
      game.fallT = 0;
      if (!grounded) game.pair = dropped;
    }
    if (grounded) {
      game.lockT++;
      if (game.lockT >= 18 || input.down) afterLock(game);
    } else {
      game.lockT = 0;
    }
    return game;
  }

  if (game.phase === "settle") {
    game.phaseT++;
    if (game.phaseT === 1) game.board = applyGravity(game.board);
    if (game.phaseT >= 8) {
      const result = resolvePops(game.board);
      if (result.popped > 0) {
        game.chain += 1;
        game.lastChain = game.chain;
        game.poppedCells = result.poppedCells;
        game.pendingScore = scorePop(result.popped, game.chain, result.groupCount, result.colorCount, game.level);
        game.score += game.pendingScore;
        game.fever = Math.min(14, game.fever + Math.max(1, game.chain) + (result.popped >= 8 ? 2 : 0));
        if (game.fever >= 14) {
          game.feverTime = 60 * 8;
          game.fever = 14;
        }
        game.board = result.board;
        game.phase = "pop";
        game.phaseT = 0;
      } else {
        game.lastChain = game.chain;
        if (game.feverTime <= 0 && game.fever > 0 && game.chain === 0) game.fever = Math.max(0, game.fever - 1);
        if (stackPastDanger(game.board) && !spawnPair(game.board, game.next)) {
          game.gameOver = true;
          game.phase = "over";
          return game;
        }
        game.pair = spawnPair(game.board, game.next);
        game.next = randomPair(game.rng, game.level);
        if (!game.pair || stackPastDanger(game.board)) {
          game.gameOver = true;
          game.phase = "over";
        } else {
          game.phase = "fall";
          game.fallT = 0;
          game.lockT = 0;
        }
      }
    }
    return game;
  }

  if (game.phase === "pop") {
    game.phaseT++;
    if (game.phaseT >= 16) {
      game.poppedCells = [];
      game.pendingScore = 0;
      game.phase = "settle";
      game.phaseT = 0;
    }
  }
  return game;
}

export function neighbors(board, x, y) {
  const cell = board[y] && board[y][x];
  if (!cell) return { u: 0, d: 0, l: 0, r: 0 };
  const same = (nx, ny) => {
    if (!inBounds(nx, ny) || !board[ny][nx]) return 0;
    const o = board[ny][nx];
    if (cell.kind === KIND.GARBAGE || o.kind === KIND.GARBAGE) return cell.kind === o.kind ? 1 : 0;
    if (cell.kind === KIND.BOMB || o.kind === KIND.BOMB) return 0;
    return matches(cell, o) ? 1 : 0;
  };
  return { u: same(x, y - 1), d: same(x, y + 1), l: same(x - 1, y), r: same(x + 1, y) };
}

export function blobCol(conn) {
  const { u, d, l, r } = conn;
  const n = u + d + l + r;
  if (n === 0) return 0;
  if (n === 4) return 12;
  if (n === 3) return 12;
  if (l && r && !u && !d) return 4;
  if (u && d && !l && !r) return 7;
  if (r && !l && !u && !d) return 2;
  if (l && !r && !u && !d) return 3;
  if (d && !u && !l && !r) return 5;
  if (u && !d && !l && !r) return 6;
  if (d && r) return 8;
  if (d && l) return 9;
  if (u && r) return 10;
  if (u && l) return 11;
  return 0;
}

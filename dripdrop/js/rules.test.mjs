import {
  COLS, KIND, applyGravity, createGame, emptyBoard, findGroups, lockPair,
  resolvePops, spawnPair, stackPastDanger, startRound, stepGame,
} from "./rules.js";

function assert(cond, msg) {
  if (!cond) throw new Error(msg);
}

const board = emptyBoard();
board[11][0] = { kind: KIND.BLOB, color: 0 };
board[11][1] = { kind: KIND.BLOB, color: 0 };
board[10][0] = { kind: KIND.BLOB, color: 0 };
board[10][1] = { kind: KIND.BLOB, color: 0 };
assert(findGroups(board).length === 1, "four lime blobs should group");
const popped = resolvePops(board);
assert(popped.popped === 4, "four lime blobs should pop");
assert(popped.board[11][0] === null, "popped cells clear");

const gap = emptyBoard();
gap[11][2] = { kind: KIND.BLOB, color: 1 };
gap[9][2] = { kind: KIND.BLOB, color: 2 };
const fallen = applyGravity(gap);
assert(fallen[11][2].color === 1 && fallen[10][2].color === 2 && fallen[9][2] === null, "gravity drops blobs");

const game = createGame(1);
startRound(game);
assert(game.pair, "round spawns a pair");
assert(!game.gameOver, "fresh well is playable");

const over = emptyBoard();
for (let y = 0; y < 12; y++) over[y][3] = { kind: KIND.BLOB, color: 1 };
assert(stackPastDanger(over), "stack in rows 0-1 passes the danger line");
assert(!spawnPair(over, { axis: { kind: KIND.BLOB, color: 0 }, child: { kind: KIND.BLOB, color: 1 } }), "blocked spawn");

const chainGame = createGame(7);
startRound(chainGame);
chainGame.board = emptyBoard();
chainGame.board[11][0] = { kind: KIND.BLOB, color: 3 };
chainGame.board[11][1] = { kind: KIND.BLOB, color: 3 };
chainGame.board[10][0] = { kind: KIND.BLOB, color: 3 };
chainGame.board[10][1] = { kind: KIND.BLOB, color: 3 };
chainGame.pair = null;
chainGame.phase = "settle";
chainGame.phaseT = 0;
for (let i = 0; i < 12; i++) stepGame(chainGame, {});
assert(chainGame.score > 0, "settling a 4-group scores");
assert(chainGame.board[11][0] === null, "chain clear removes the group");

console.log("drip drop rules ok", { cols: COLS, score: chainGame.score });

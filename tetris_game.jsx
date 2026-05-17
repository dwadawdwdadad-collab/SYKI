import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";

const ROWS = 20;
const COLS = 10;
const EMPTY = "";

const SHAPES = {
  I: [[1, 1, 1, 1]],
  J: [
    [1, 0, 0],
    [1, 1, 1],
  ],
  L: [
    [0, 0, 1],
    [1, 1, 1],
  ],
  O: [
    [1, 1],
    [1, 1],
  ],
  S: [
    [0, 1, 1],
    [1, 1, 0],
  ],
  T: [
    [0, 1, 0],
    [1, 1, 1],
  ],
  Z: [
    [1, 1, 0],
    [0, 1, 1],
  ],
};

const COLORS = {
  I: "bg-cyan-400 border-2 border-cyan-100 shadow-[0_0_6px_#fff,0_0_14px_#22d3ee,0_0_30px_#22d3ee]",
  J: "bg-blue-500 border-2 border-blue-100 shadow-[0_0_6px_#fff,0_0_14px_#3b82f6,0_0_30px_#3b82f6]",
  L: "bg-orange-400 border-2 border-orange-100 shadow-[0_0_6px_#fff,0_0_14px_#fb923c,0_0_30px_#fb923c]",
  O: "bg-yellow-300 border-2 border-yellow-50 shadow-[0_0_6px_#fff,0_0_14px_#fde047,0_0_30px_#fde047]",
  S: "bg-green-400 border-2 border-green-100 shadow-[0_0_6px_#fff,0_0_14px_#4ade80,0_0_30px_#4ade80]",
  T: "bg-fuchsia-500 border-2 border-fuchsia-100 shadow-[0_0_6px_#fff,0_0_14px_#d946ef,0_0_30px_#d946ef]",
  Z: "bg-red-500 border-2 border-red-100 shadow-[0_0_6px_#fff,0_0_14px_#ef4444,0_0_30px_#ef4444]",
};

const TYPES = Object.keys(SHAPES);

function emptyBoard() {
  return Array.from({ length: ROWS }, () => Array(COLS).fill(EMPTY));
}

function randomPiece() {
  const type = TYPES[Math.floor(Math.random() * TYPES.length)];
  return {
    type,
    shape: SHAPES[type],
    row: 0,
    col: Math.floor(COLS / 2) - Math.ceil(SHAPES[type][0].length / 2),
  };
}

function rotate(shape) {
  return shape[0].map((_, i) => shape.map((row) => row[i]).reverse());
}

function isValid(board, piece, next = {}) {
  const shape = next.shape ?? piece.shape;
  const row = next.row ?? piece.row;
  const col = next.col ?? piece.col;

  for (let r = 0; r < shape.length; r++) {
    for (let c = 0; c < shape[r].length; c++) {
      if (!shape[r][c]) continue;
      const nr = row + r;
      const nc = col + c;
      if (nc < 0 || nc >= COLS || nr >= ROWS) return false;
      if (nr >= 0 && board[nr][nc]) return false;
    }
  }
  return true;
}

function merge(board, piece) {
  const next = board.map((row) => [...row]);
  piece.shape.forEach((row, r) => {
    row.forEach((cell, c) => {
      if (cell && piece.row + r >= 0) next[piece.row + r][piece.col + c] = piece.type;
    });
  });
  return next;
}

function clearLines(board) {
  let cleared = 0;
  const kept = board.filter((row) => {
    const full = row.every(Boolean);
    if (full) cleared++;
    return !full;
  });
  while (kept.length < ROWS) kept.unshift(Array(COLS).fill(EMPTY));
  return { board: kept, cleared };
}

function ghostPosition(board, piece) {
  let row = piece.row;
  while (isValid(board, piece, { row: row + 1 })) row++;
  return row;
}

export default function TetrisGame() {
  const [board, setBoard] = useState(emptyBoard);
  const [piece, setPiece] = useState(randomPiece);
  const [nextPiece, setNextPiece] = useState(randomPiece);
  const [score, setScore] = useState(0);
  const [lines, setLines] = useState(0);
  const [level, setLevel] = useState(1);
  const [paused, setPaused] = useState(false);
  const [gameOver, setGameOver] = useState(false);
  const gameRef = useRef(null);

  const speed = Math.max(26, (650 - (level - 1) * 55) / 3.5);

  const spawnNext = useCallback((lockedBoard) => {
    const fresh = nextPiece;
    const upcoming = randomPiece();
    if (!isValid(lockedBoard, fresh)) {
      setGameOver(true);
      setBoard(lockedBoard);
      return;
    }
    setPiece(fresh);
    setNextPiece(upcoming);
  }, [nextPiece]);

  const lockPiece = useCallback(() => {
    setBoard((current) => {
      const merged = merge(current, piece);
      const result = clearLines(merged);
      if (result.cleared) {
        setLines((l) => l + result.cleared);
        setScore((s) => s + [0, 100, 300, 500, 800][result.cleared] * level);
        setLevel((lv) => Math.floor((lines + result.cleared) / 10) + 1);
      }
      spawnNext(result.board);
      return result.board;
    });
  }, [piece, level, lines, spawnNext]);

  const move = useCallback((dr, dc) => {
    if (paused || gameOver) return;
    setPiece((p) => {
      if (isValid(board, p, { row: p.row + dr, col: p.col + dc })) {
        return { ...p, row: p.row + dr, col: p.col + dc };
      }
      if (dr === 1 && dc === 0) lockPiece();
      return p;
    });
  }, [board, paused, gameOver, lockPiece]);

  const rotatePiece = useCallback(() => {
    if (paused || gameOver) return;
    setPiece((p) => {
      const rotated = rotate(p.shape);
      for (const offset of [0, -1, 1, -2, 2]) {
        if (isValid(board, p, { shape: rotated, col: p.col + offset })) {
          return { ...p, shape: rotated, col: p.col + offset };
        }
      }
      return p;
    });
  }, [board, paused, gameOver]);

  const hardDrop = useCallback(() => {
    if (paused || gameOver) return;
    setPiece((p) => ({ ...p, row: ghostPosition(board, p) }));
    setTimeout(lockPiece, 0);
  }, [board, paused, gameOver, lockPiece]);

  const restart = useCallback(() => {
    setBoard(emptyBoard());
    setPiece(randomPiece());
    setNextPiece(randomPiece());
    setScore(0);
    setLines(0);
    setLevel(1);
    setPaused(false);
    setGameOver(false);
    setTimeout(() => gameRef.current?.focus(), 0);
  }, []);

  useEffect(() => {
    if (paused || gameOver) return;
    const id = setInterval(() => move(1, 0), speed);
    return () => clearInterval(id);
  }, [move, speed, paused, gameOver]);

  useEffect(() => {
    const onKey = (e) => {
      if (["ArrowLeft", "ArrowRight", "ArrowDown", "ArrowUp", " ", "a", "d", "s", "w", "A", "D", "S", "W"].includes(e.key)) e.preventDefault();
      if (e.key === "ArrowLeft" || e.key.toLowerCase() === "a") move(0, -1);
      if (e.key === "ArrowRight" || e.key.toLowerCase() === "d") move(0, 1);
      if (e.key === "ArrowDown" || e.key.toLowerCase() === "s") move(1, 0);
      if (e.key === "ArrowUp" || e.key.toLowerCase() === "w") rotatePiece();
      if (e.key === " ") hardDrop();
      if (e.key.toLowerCase() === "p") setPaused((p) => !p);
      if (e.key.toLowerCase() === "r") restart();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [move, rotatePiece, hardDrop, restart]);

  const displayBoard = useMemo(() => {
    const temp = board.map((row) => [...row]);
    const ghostRow = ghostPosition(board, piece);

    piece.shape.forEach((row, r) => {
      row.forEach((cell, c) => {
        if (!cell) return;
        const gr = ghostRow + r;
        const gc = piece.col + c;
        if (gr >= 0 && gr < ROWS && gc >= 0 && gc < COLS && !temp[gr][gc]) temp[gr][gc] = "ghost";
      });
    });

    piece.shape.forEach((row, r) => {
      row.forEach((cell, c) => {
        if (!cell) return;
        const pr = piece.row + r;
        const pc = piece.col + c;
        if (pr >= 0 && pr < ROWS && pc >= 0 && pc < COLS) temp[pr][pc] = piece.type;
      });
    });

    return temp;
  }, [board, piece]);

  return (
    <main
      ref={gameRef}
      tabIndex={0}
      className="min-h-screen bg-[radial-gradient(circle_at_top,#1a0033_0%,#050816_45%,#020308_100%)] text-white flex items-center justify-center p-4 outline-none overflow-hidden relative before:absolute before:inset-0 before:bg-[linear-gradient(rgba(0,255,255,0.05)_1px,transparent_1px),linear-gradient(90deg,rgba(255,0,255,0.05)_1px,transparent_1px)] before:bg-[size:40px_40px] before:pointer-events-none after:absolute after:inset-0 after:bg-[radial-gradient(circle_at_center,rgba(0,255,255,0.12),transparent_60%)] after:pointer-events-none"
    >
      <div className="grid lg:grid-cols-[auto_240px] gap-6 items-start">
        <Card className="bg-black/40 backdrop-blur-xl border-cyan-400/40 shadow-[0_0_30px_rgba(34,211,238,0.35)] rounded-2xl">
          <CardContent className="p-4">
            <div className="grid gap-[3px] bg-black/60 border border-cyan-400/30 shadow-[inset_0_0_25px_rgba(0,255,255,0.15)] p-3 rounded-xl" style={{ gridTemplateColumns: `repeat(${COLS}, 1.7rem)` }}>
              {displayBoard.flatMap((row, r) =>
                row.map((cell, c) => (
                  <div
                    key={`${r}-${c}`}
                    className={`h-7 w-7 rounded-sm border transition-all duration-75 ${
                      cell === "ghost"
                        ? "bg-white/10 border-cyan-400/40 shadow-[0_0_10px_rgba(34,211,238,0.5)]"
                        : cell
                        ? COLORS[cell]
                        : "bg-slate-950 border-slate-900"
                    }`}
                  />
                ))
              )}
            </div>
          </CardContent>
        </Card>

        <aside className="space-y-4">
          <Card className="bg-black/40 backdrop-blur-xl border-fuchsia-500/40 rounded-2xl shadow-[0_0_30px_rgba(217,70,239,0.3)]">
            <CardContent className="p-5 space-y-4">
              <div>
                <h1 className="text-3xl font-black tracking-tight text-transparent bg-clip-text bg-gradient-to-r from-cyan-300 via-fuchsia-400 to-cyan-300 drop-shadow-[0_0_12px_rgba(0,255,255,0.8)]">Tetris</h1>
                <p className="text-sm text-slate-400">WASD / Pfeiltasten, Leertaste, P, R</p>
              </div>

              <div className="grid grid-cols-3 gap-2 text-center">
                <div className="bg-black/50 border border-cyan-400/20 shadow-[0_0_15px_rgba(0,255,255,0.12)] rounded-xl p-3">
                  <div className="text-xs text-slate-400">Score</div>
                  <div className="font-bold">{score}</div>
                </div>
                <div className="bg-black/50 border border-cyan-400/20 shadow-[0_0_15px_rgba(0,255,255,0.12)] rounded-xl p-3">
                  <div className="text-xs text-slate-400">Lines</div>
                  <div className="font-bold">{lines}</div>
                </div>
                <div className="bg-black/50 border border-cyan-400/20 shadow-[0_0_15px_rgba(0,255,255,0.12)] rounded-xl p-3">
                  <div className="text-xs text-slate-400">Level</div>
                  <div className="font-bold">{level}</div>
                </div>
              </div>

              <div className="bg-black/50 border border-fuchsia-400/20 shadow-[0_0_15px_rgba(217,70,239,0.15)] rounded-xl p-4">
                <div className="text-sm text-slate-400 mb-2">Next</div>
                <div className="grid gap-[3px] w-fit mx-auto" style={{ gridTemplateColumns: `repeat(${nextPiece.shape[0].length}, 1.5rem)` }}>
                  {nextPiece.shape.flatMap((row, r) =>
                    row.map((cell, c) => (
                      <div key={`${r}-${c}`} className={`h-6 w-6 rounded-sm ${cell ? COLORS[nextPiece.type] : "bg-transparent"}`} />
                    ))
                  )}
                </div>
              </div>

              {(paused || gameOver) && (
                <div className="rounded-xl bg-slate-800 p-3 text-center font-bold">
                  {gameOver ? "Game Over" : "Paused"}
                </div>
              )}

              <div className="grid grid-cols-2 gap-2">
                <Button onClick={() => setPaused((p) => !p)} className="rounded-xl">
                  {paused ? "Weiter" : "Pause"}
                </Button>
                <Button onClick={restart} variant="secondary" className="rounded-xl">
                  Neustart
                </Button>
              </div>
            </CardContent>
          </Card>

          <Card className="bg-black/40 backdrop-blur-xl border-cyan-500/30 rounded-2xl shadow-[0_0_25px_rgba(0,255,255,0.2)]">
            <CardContent className="p-5 text-sm text-slate-300 space-y-2">
              <p>A / ← bewegen links</p>
              <p>D / → bewegen rechts</p>
              <p>S / ↓ schneller fallen</p>
              <p>W / ↑ drehen</p>
              <p>Leertaste: Hard Drop</p>
            </CardContent>
          </Card>
        </aside>
      </div>
    </main>
  );
}

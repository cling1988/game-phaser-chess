import type { PieceColor, PieceType } from "./types";

export const BOARD_SIZE = 8;
export const TILE_SIZE = 78;
export const BOARD_OFFSET_X = 168;
export const BOARD_OFFSET_Y = 72;

export const PIECE_ORDER: PieceType[] = [
  "rook",
  "knight",
  "bishop",
  "queen",
  "king",
  "bishop",
  "knight",
  "rook",
];

export const OPPOSITE_COLOR: Record<PieceColor, PieceColor> = {
  white: "black",
  black: "white",
};

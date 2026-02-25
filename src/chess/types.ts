export type PieceColor = "white" | "black";

export type AiMode = "human" | "first" | "gemini";

export type AiStyle = "balanced" | "aggressive" | "positional" | "endgame";

export type PieceType =
  | "king"
  | "queen"
  | "rook"
  | "bishop"
  | "knight"
  | "pawn";

export interface Piece {
  color: PieceColor;
  type: PieceType;
  hasMoved: boolean;
}

export interface Square {
  file: number;
  rank: number;
}

export interface LegalMove {
  from: Square;
  to: Square;
  isCapture: boolean;
  isEnPassant: boolean;
  isCastle: boolean;
  promotionRequired: boolean;
}

export type GameStatus = "active" | "check" | "checkmate" | "stalemate";

export interface MoveResult {
  success: boolean;
  status: GameStatus;
  winner: PieceColor | null;
  nextTurn: PieceColor;
  message: string;
}

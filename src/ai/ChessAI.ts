import type { LegalMove, PieceColor } from "../chess/types";

export interface ChessAI {
  chooseMove(boardSnapshot: string, turn: PieceColor, legalMoves: LegalMove[]): LegalMove | null;
}

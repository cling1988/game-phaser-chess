import type { ChessAI } from "./ChessAI";
import type { LegalMove, PieceColor } from "../chess/types";

export class NoopAI implements ChessAI {
  async chooseMove(
    _boardSnapshot: string,
    _turn: PieceColor,
    _legalMoves: LegalMove[],
  ): Promise<LegalMove | null> {
    return null;
  }
}

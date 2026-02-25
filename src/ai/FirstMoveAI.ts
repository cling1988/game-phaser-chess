import type { ChessAI } from "./ChessAI";
import type { LegalMove, PieceColor } from "../chess/types";

export class FirstMoveAI implements ChessAI {
  async chooseMove(
    _boardSnapshot: string,
    _turn: PieceColor,
    legalMoves: LegalMove[],
  ): Promise<LegalMove | null> {
    return legalMoves.length > 0 ? legalMoves[0] : null;
  }
}

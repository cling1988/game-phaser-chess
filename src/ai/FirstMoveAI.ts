import type { ChessAI } from "./ChessAI";
import type { LegalMove, PieceColor } from "../chess/types";

export class FirstMoveAI implements ChessAI {
  chooseMove(_boardSnapshot: string, _turn: PieceColor, legalMoves: LegalMove[]): LegalMove | null {
    return legalMoves.length > 0 ? legalMoves[0] : null;
  }
}

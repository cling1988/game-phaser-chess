import type { AiStyle, LegalMove, PieceColor } from "../chess/types";

export interface ChessAI {
  chooseMove(
    boardSnapshot: string,
    turn: PieceColor,
    legalMoves: LegalMove[],
    options?: { style?: AiStyle },
  ): Promise<LegalMove | null>;
}

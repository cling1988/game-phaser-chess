import { BOARD_SIZE, OPPOSITE_COLOR, PIECE_ORDER } from "./constants";
import type {
  GameStatus,
  LegalMove,
  MoveResult,
  Piece,
  PieceColor,
  PieceType,
  Square,
} from "./types";

const KNIGHT_OFFSETS = [
  { file: -2, rank: -1 },
  { file: -2, rank: 1 },
  { file: -1, rank: -2 },
  { file: -1, rank: 2 },
  { file: 1, rank: -2 },
  { file: 1, rank: 2 },
  { file: 2, rank: -1 },
  { file: 2, rank: 1 },
];

const ORTHOGONAL_DIRECTIONS = [
  { file: 1, rank: 0 },
  { file: -1, rank: 0 },
  { file: 0, rank: 1 },
  { file: 0, rank: -1 },
];

const DIAGONAL_DIRECTIONS = [
  { file: 1, rank: 1 },
  { file: -1, rank: 1 },
  { file: 1, rank: -1 },
  { file: -1, rank: -1 },
];

interface CandidateMove extends LegalMove {
  capturedSquare: Square | null;
}

interface BoardSnapshot {
  board: (Piece | null)[][];
  turn: PieceColor;
  enPassantTarget: Square | null;
  enPassantPawn: Square | null;
}

export class ChessGame {
  private board: (Piece | null)[][] = [];

  private turn: PieceColor = "white";

  private status: GameStatus = "active";

  private winner: PieceColor | null = null;

  private enPassantTarget: Square | null = null;

  private enPassantPawn: Square | null = null;

  constructor() {
    this.reset();
  }

  reset(): void {
    this.board = Array.from({ length: BOARD_SIZE }, () =>
      Array.from({ length: BOARD_SIZE }, () => null),
    );

    for (let file = 0; file < BOARD_SIZE; file += 1) {
      this.board[1][file] = { color: "black", type: "pawn", hasMoved: false };
      this.board[6][file] = { color: "white", type: "pawn", hasMoved: false };

      this.board[0][file] = {
        color: "black",
        type: PIECE_ORDER[file],
        hasMoved: false,
      };
      this.board[7][file] = {
        color: "white",
        type: PIECE_ORDER[file],
        hasMoved: false,
      };
    }

    this.turn = "white";
    this.status = "active";
    this.winner = null;
    this.enPassantTarget = null;
    this.enPassantPawn = null;
  }

  getTurn(): PieceColor {
    return this.turn;
  }

  getStatus(): GameStatus {
    return this.status;
  }

  getWinner(): PieceColor | null {
    return this.winner;
  }

  getBoard(): (Piece | null)[][] {
    return this.board.map((row) => row.map((piece) => (piece ? { ...piece } : null)));
  }

  getPiece(square: Square): Piece | null {
    if (!this.isInsideBoard(square)) {
      return null;
    }
    const piece = this.board[square.rank][square.file];
    return piece ? { ...piece } : null;
  }

  getLegalMoves(square: Square): LegalMove[] {
    if (!this.isInsideBoard(square)) {
      return [];
    }

    const piece = this.board[square.rank][square.file];
    if (!piece || piece.color !== this.turn) {
      return [];
    }

    return this.generateLegalMovesForSquare(square, piece.color).map((move) => ({
      from: { ...move.from },
      to: { ...move.to },
      isCapture: move.isCapture,
      isEnPassant: move.isEnPassant,
      isCastle: move.isCastle,
      promotionRequired: move.promotionRequired,
    }));
  }

  move(move: LegalMove, promotionChoice?: PieceType): MoveResult {
    if (this.status === "checkmate" || this.status === "stalemate") {
      return {
        success: false,
        status: this.status,
        winner: this.winner,
        nextTurn: this.turn,
        message: "Game over. Restart to play again.",
      };
    }

    const legalMoves = this.getLegalMoves(move.from);
    const matchedMove = legalMoves.find((candidate) => this.isSameSquare(candidate.to, move.to));

    if (!matchedMove) {
      return {
        success: false,
        status: this.status,
        winner: this.winner,
        nextTurn: this.turn,
        message: "Illegal move.",
      };
    }

    if (matchedMove.promotionRequired && !promotionChoice) {
      return {
        success: false,
        status: this.status,
        winner: this.winner,
        nextTurn: this.turn,
        message: "Promotion choice is required.",
      };
    }

    if (promotionChoice && !["queen", "rook", "bishop", "knight"].includes(promotionChoice)) {
      return {
        success: false,
        status: this.status,
        winner: this.winner,
        nextTurn: this.turn,
        message: "Invalid promotion piece.",
      };
    }

    this.applyMove(matchedMove, promotionChoice);

    const sideToMove = this.turn;
    const inCheck = this.isKingInCheck(sideToMove);
    const sideMoves = this.getAllLegalMoves(sideToMove);

    if (sideMoves.length === 0) {
      if (inCheck) {
        this.status = "checkmate";
        this.winner = OPPOSITE_COLOR[sideToMove];
      } else {
        this.status = "stalemate";
        this.winner = null;
      }
    } else {
      this.status = inCheck ? "check" : "active";
      this.winner = null;
    }

    const message =
      this.status === "checkmate"
        ? `${this.capitalize(this.winner ?? "white")} wins by checkmate.`
        : this.status === "stalemate"
          ? "Stalemate."
          : this.status === "check"
            ? `${this.capitalize(sideToMove)} is in check.`
            : "Move played.";

    return {
      success: true,
      status: this.status,
      winner: this.winner,
      nextTurn: this.turn,
      message,
    };
  }

  private applyMove(move: LegalMove, promotionChoice?: PieceType): void {
    const movingPiece = this.board[move.from.rank][move.from.file];
    if (!movingPiece) {
      return;
    }

    this.board[move.from.rank][move.from.file] = null;

    if (move.isEnPassant) {
      const captureRank = movingPiece.color === "white" ? move.to.rank + 1 : move.to.rank - 1;
      this.board[captureRank][move.to.file] = null;
    }

    if (move.isCastle) {
      if (move.to.file === 6) {
        const rook = this.board[move.from.rank][7];
        this.board[move.from.rank][7] = null;
        this.board[move.from.rank][5] = rook ? { ...rook, hasMoved: true } : null;
      }
      if (move.to.file === 2) {
        const rook = this.board[move.from.rank][0];
        this.board[move.from.rank][0] = null;
        this.board[move.from.rank][3] = rook ? { ...rook, hasMoved: true } : null;
      }
    }

    const movedPiece: Piece = { ...movingPiece, hasMoved: true };

    if (move.promotionRequired && promotionChoice) {
      movedPiece.type = promotionChoice;
    }

    this.board[move.to.rank][move.to.file] = movedPiece;

    this.enPassantTarget = null;
    this.enPassantPawn = null;

    if (movingPiece.type === "pawn" && Math.abs(move.to.rank - move.from.rank) === 2) {
      const middleRank = (move.to.rank + move.from.rank) / 2;
      this.enPassantTarget = { file: move.to.file, rank: middleRank };
      this.enPassantPawn = { file: move.to.file, rank: move.to.rank };
    }

    this.turn = OPPOSITE_COLOR[this.turn];
  }

  private generateLegalMovesForSquare(square: Square, color: PieceColor): CandidateMove[] {
    const candidates = this.generatePseudoLegalMoves(square);
    return candidates.filter((candidate) => {
      const snapshot = this.snapshot();
      this.applyMove(candidate, candidate.promotionRequired ? "queen" : undefined);
      const stillInCheck = this.isKingInCheck(color);
      this.restore(snapshot);
      return !stillInCheck;
    });
  }

  private generatePseudoLegalMoves(square: Square): CandidateMove[] {
    const piece = this.board[square.rank][square.file];
    if (!piece) {
      return [];
    }

    switch (piece.type) {
      case "pawn":
        return this.generatePawnMoves(square, piece.color);
      case "knight":
        return this.generateKnightMoves(square, piece.color);
      case "bishop":
        return this.generateSlidingMoves(square, piece.color, DIAGONAL_DIRECTIONS);
      case "rook":
        return this.generateSlidingMoves(square, piece.color, ORTHOGONAL_DIRECTIONS);
      case "queen":
        return this.generateSlidingMoves(square, piece.color, [
          ...ORTHOGONAL_DIRECTIONS,
          ...DIAGONAL_DIRECTIONS,
        ]);
      case "king":
        return this.generateKingMoves(square, piece.color, piece.hasMoved);
      default:
        return [];
    }
  }

  private generatePawnMoves(square: Square, color: PieceColor): CandidateMove[] {
    const moves: CandidateMove[] = [];
    const direction = color === "white" ? -1 : 1;
    const startRank = color === "white" ? 6 : 1;
    const promotionRank = color === "white" ? 0 : 7;

    const forwardOne = { file: square.file, rank: square.rank + direction };
    if (this.isInsideBoard(forwardOne) && !this.board[forwardOne.rank][forwardOne.file]) {
      moves.push(this.createMove(square, forwardOne, false, false, false, forwardOne.rank === promotionRank));

      const forwardTwo = { file: square.file, rank: square.rank + direction * 2 };
      if (
        square.rank === startRank &&
        this.isInsideBoard(forwardTwo) &&
        !this.board[forwardTwo.rank][forwardTwo.file]
      ) {
        moves.push(this.createMove(square, forwardTwo, false, false, false, false));
      }
    }

    for (const fileOffset of [-1, 1]) {
      const target = { file: square.file + fileOffset, rank: square.rank + direction };
      if (!this.isInsideBoard(target)) {
        continue;
      }

      const occupant = this.board[target.rank][target.file];
      if (occupant && occupant.color !== color) {
        moves.push(this.createMove(square, target, true, false, false, target.rank === promotionRank));
        continue;
      }

      if (
        this.enPassantTarget &&
        this.isSameSquare(this.enPassantTarget, target) &&
        this.enPassantPawn &&
        this.board[this.enPassantPawn.rank][this.enPassantPawn.file]?.color !== color
      ) {
        moves.push(this.createMove(square, target, true, true, false, false));
      }
    }

    return moves;
  }

  private generateKnightMoves(square: Square, color: PieceColor): CandidateMove[] {
    const moves: CandidateMove[] = [];

    for (const offset of KNIGHT_OFFSETS) {
      const target = {
        file: square.file + offset.file,
        rank: square.rank + offset.rank,
      };
      if (!this.isInsideBoard(target)) {
        continue;
      }
      const occupant = this.board[target.rank][target.file];
      if (!occupant || occupant.color !== color) {
        moves.push(this.createMove(square, target, Boolean(occupant), false, false, false));
      }
    }

    return moves;
  }

  private generateSlidingMoves(
    square: Square,
    color: PieceColor,
    directions: Array<{ file: number; rank: number }>,
  ): CandidateMove[] {
    const moves: CandidateMove[] = [];

    for (const direction of directions) {
      let file = square.file + direction.file;
      let rank = square.rank + direction.rank;

      while (this.isInsideBoard({ file, rank })) {
        const occupant = this.board[rank][file];
        if (!occupant) {
          moves.push(this.createMove(square, { file, rank }, false, false, false, false));
        } else {
          if (occupant.color !== color) {
            moves.push(this.createMove(square, { file, rank }, true, false, false, false));
          }
          break;
        }

        file += direction.file;
        rank += direction.rank;
      }
    }

    return moves;
  }

  private generateKingMoves(square: Square, color: PieceColor, hasMoved: boolean): CandidateMove[] {
    const moves: CandidateMove[] = [];

    for (let fileOffset = -1; fileOffset <= 1; fileOffset += 1) {
      for (let rankOffset = -1; rankOffset <= 1; rankOffset += 1) {
        if (fileOffset === 0 && rankOffset === 0) {
          continue;
        }

        const target = {
          file: square.file + fileOffset,
          rank: square.rank + rankOffset,
        };

        if (!this.isInsideBoard(target)) {
          continue;
        }

        const occupant = this.board[target.rank][target.file];
        if (!occupant || occupant.color !== color) {
          moves.push(this.createMove(square, target, Boolean(occupant), false, false, false));
        }
      }
    }

    if (!hasMoved && !this.isKingInCheck(color)) {
      const rank = color === "white" ? 7 : 0;

      const kingSideRook = this.board[rank][7];
      if (
        kingSideRook &&
        kingSideRook.type === "rook" &&
        kingSideRook.color === color &&
        !kingSideRook.hasMoved &&
        !this.board[rank][5] &&
        !this.board[rank][6] &&
        !this.isSquareAttacked({ file: 5, rank }, OPPOSITE_COLOR[color]) &&
        !this.isSquareAttacked({ file: 6, rank }, OPPOSITE_COLOR[color])
      ) {
        moves.push(this.createMove(square, { file: 6, rank }, false, false, true, false));
      }

      const queenSideRook = this.board[rank][0];
      if (
        queenSideRook &&
        queenSideRook.type === "rook" &&
        queenSideRook.color === color &&
        !queenSideRook.hasMoved &&
        !this.board[rank][1] &&
        !this.board[rank][2] &&
        !this.board[rank][3] &&
        !this.isSquareAttacked({ file: 3, rank }, OPPOSITE_COLOR[color]) &&
        !this.isSquareAttacked({ file: 2, rank }, OPPOSITE_COLOR[color])
      ) {
        moves.push(this.createMove(square, { file: 2, rank }, false, false, true, false));
      }
    }

    return moves;
  }

  private getAllLegalMoves(color: PieceColor): LegalMove[] {
    const moves: LegalMove[] = [];

    for (let rank = 0; rank < BOARD_SIZE; rank += 1) {
      for (let file = 0; file < BOARD_SIZE; file += 1) {
        const piece = this.board[rank][file];
        if (piece && piece.color === color) {
          moves.push(...this.generateLegalMovesForSquare({ file, rank }, color));
        }
      }
    }

    return moves;
  }

  private isKingInCheck(color: PieceColor): boolean {
    const kingSquare = this.findKing(color);
    if (!kingSquare) {
      return false;
    }

    return this.isSquareAttacked(kingSquare, OPPOSITE_COLOR[color]);
  }

  private findKing(color: PieceColor): Square | null {
    for (let rank = 0; rank < BOARD_SIZE; rank += 1) {
      for (let file = 0; file < BOARD_SIZE; file += 1) {
        const piece = this.board[rank][file];
        if (piece && piece.color === color && piece.type === "king") {
          return { file, rank };
        }
      }
    }
    return null;
  }

  private isSquareAttacked(square: Square, byColor: PieceColor): boolean {
    const pawnDirection = byColor === "white" ? -1 : 1;
    for (const fileOffset of [-1, 1]) {
      const pawnSquare = {
        file: square.file + fileOffset,
        rank: square.rank - pawnDirection,
      };
      if (this.isInsideBoard(pawnSquare)) {
        const piece = this.board[pawnSquare.rank][pawnSquare.file];
        if (piece?.color === byColor && piece.type === "pawn") {
          return true;
        }
      }
    }

    for (const offset of KNIGHT_OFFSETS) {
      const knightSquare = {
        file: square.file + offset.file,
        rank: square.rank + offset.rank,
      };
      if (this.isInsideBoard(knightSquare)) {
        const piece = this.board[knightSquare.rank][knightSquare.file];
        if (piece?.color === byColor && piece.type === "knight") {
          return true;
        }
      }
    }

    for (const direction of ORTHOGONAL_DIRECTIONS) {
      if (this.scanDirectionForAttack(square, direction, byColor, ["rook", "queen"])) {
        return true;
      }
    }

    for (const direction of DIAGONAL_DIRECTIONS) {
      if (this.scanDirectionForAttack(square, direction, byColor, ["bishop", "queen"])) {
        return true;
      }
    }

    for (let fileOffset = -1; fileOffset <= 1; fileOffset += 1) {
      for (let rankOffset = -1; rankOffset <= 1; rankOffset += 1) {
        if (fileOffset === 0 && rankOffset === 0) {
          continue;
        }
        const kingSquare = {
          file: square.file + fileOffset,
          rank: square.rank + rankOffset,
        };
        if (this.isInsideBoard(kingSquare)) {
          const piece = this.board[kingSquare.rank][kingSquare.file];
          if (piece?.color === byColor && piece.type === "king") {
            return true;
          }
        }
      }
    }

    return false;
  }

  private scanDirectionForAttack(
    square: Square,
    direction: { file: number; rank: number },
    byColor: PieceColor,
    attackers: PieceType[],
  ): boolean {
    let file = square.file + direction.file;
    let rank = square.rank + direction.rank;

    while (this.isInsideBoard({ file, rank })) {
      const piece = this.board[rank][file];
      if (!piece) {
        file += direction.file;
        rank += direction.rank;
        continue;
      }

      return piece.color === byColor && attackers.includes(piece.type);
    }

    return false;
  }

  private createMove(
    from: Square,
    to: Square,
    isCapture: boolean,
    isEnPassant: boolean,
    isCastle: boolean,
    promotionRequired: boolean,
  ): CandidateMove {
    return {
      from: { ...from },
      to: { ...to },
      isCapture,
      isEnPassant,
      isCastle,
      promotionRequired,
      capturedSquare: isEnPassant
        ? { file: to.file, rank: from.rank }
        : isCapture
          ? { ...to }
          : null,
    };
  }

  private snapshot(): BoardSnapshot {
    return {
      board: this.board.map((row) => row.map((piece) => (piece ? { ...piece } : null))),
      turn: this.turn,
      enPassantTarget: this.enPassantTarget ? { ...this.enPassantTarget } : null,
      enPassantPawn: this.enPassantPawn ? { ...this.enPassantPawn } : null,
    };
  }

  private restore(snapshot: BoardSnapshot): void {
    this.board = snapshot.board.map((row) => row.map((piece) => (piece ? { ...piece } : null)));
    this.turn = snapshot.turn;
    this.enPassantTarget = snapshot.enPassantTarget ? { ...snapshot.enPassantTarget } : null;
    this.enPassantPawn = snapshot.enPassantPawn ? { ...snapshot.enPassantPawn } : null;
  }

  private isInsideBoard(square: Square): boolean {
    return (
      square.file >= 0 &&
      square.file < BOARD_SIZE &&
      square.rank >= 0 &&
      square.rank < BOARD_SIZE
    );
  }

  private isSameSquare(left: Square, right: Square): boolean {
    return left.file === right.file && left.rank === right.rank;
  }

  private capitalize(value: string): string {
    return `${value[0].toUpperCase()}${value.slice(1)}`;
  }
}

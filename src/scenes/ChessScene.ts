import Phaser from "phaser";
import {
  BOARD_OFFSET_X,
  BOARD_OFFSET_Y,
  BOARD_SIZE,
  TILE_SIZE,
} from "../chess/constants";
import { ChessGame } from "../chess/ChessGame";
import type { AiMode, AiStyle, GameStatus, LegalMove, PieceColor, PieceType, Square } from "../chess/types";
import { PromotionDialog } from "../ui/PromotionDialog";
import type { ChessAI } from "../ai/ChessAI";
import { NoopAI } from "../ai/NoopAI";
import { FirstMoveAI } from "../ai/FirstMoveAI";
import { GeminiAI } from "../ai/GeminiAI";

const FILE_LABELS = ["a", "b", "c", "d", "e", "f", "g", "h"];

const PIECE_KEY: Record<string, string> = {
  white_king: "w_king",
  white_queen: "w_queen",
  white_rook: "w_rook",
  white_bishop: "w_bishop",
  white_knight: "w_knight",
  white_pawn: "w_pawn",
  black_king: "b_king",
  black_queen: "b_queen",
  black_rook: "b_rook",
  black_bishop: "b_bishop",
  black_knight: "b_knight",
  black_pawn: "b_pawn",
};

interface MoveRecord {
  move: LegalMove;
  promotionChoice: PieceType | undefined;
}

interface ChessSceneData {
  playerSide?: PieceColor;
  aiMode?: AiMode;
  aiStyle?: AiStyle;
}

const AI_RETRY_LIMIT = 1;

export class ChessScene extends Phaser.Scene {
  private readonly gameState = new ChessGame();

  private readonly aiByMode: Record<AiMode, ChessAI> = {
    human: new NoopAI(),
    first: new FirstMoveAI(),
    gemini: new GeminiAI(),
  };

  private aiMode: AiMode = "human";

  private aiStyle: AiStyle = "balanced";

  private aiRequestId = 0;

  private playerSide: PieceColor = "white";

  private readonly pieceSprites = new Map<string, Phaser.GameObjects.Image>();

  private selection: Square | null = null;

  private legalMoves: LegalMove[] = [];

  private boardGraphics!: Phaser.GameObjects.Graphics;

  private highlightGraphics!: Phaser.GameObjects.Graphics;

  private statusText!: Phaser.GameObjects.Text;

  private resultText!: Phaser.GameObjects.Text;

  private moveHistoryText!: Phaser.GameObjects.Text;

  private moveHistoryInfoText!: Phaser.GameObjects.Text;

  private capturedWhiteText!: Phaser.GameObjects.Text;

  private capturedBlackText!: Phaser.GameObjects.Text;

  private promotionDialog!: PromotionDialog;

  private moveHistory: string[] = [];

  private capturedByWhite: PieceType[] = [];

  private capturedByBlack: PieceType[] = [];

  private playedMoves: MoveRecord[] = [];

  private redoMoves: MoveRecord[] = [];

  private lastMoveSquares: { from: Square; to: Square } | null = null;

  private historyScrollOffset = 0;

  private readonly visibleHistoryLines = 14;

  constructor() {
    super("chess-scene");
  }

  preload(): void {
    const pieceKeys = [
      "w_king",
      "w_queen",
      "w_rook",
      "w_bishop",
      "w_knight",
      "w_pawn",
      "b_king",
      "b_queen",
      "b_rook",
      "b_bishop",
      "b_knight",
      "b_pawn",
    ];

    pieceKeys.forEach((key) => {
      this.load.image(key, `/assets/pieces/${key}.svg`);
    });
  }

  create(data?: ChessSceneData): void {
    const incomingSide = data?.playerSide;
    const incomingAiMode = data?.aiMode;
    const incomingAiStyle = data?.aiStyle;
    this.playerSide = incomingSide === "black" ? "black" : "white";
    this.aiMode = incomingAiMode === "first" || incomingAiMode === "gemini" ? incomingAiMode : "human";
    this.aiStyle =
      incomingAiStyle === "aggressive" ||
      incomingAiStyle === "positional" ||
      incomingAiStyle === "endgame"
        ? incomingAiStyle
        : "balanced";
    this.gameState.reset();
    this.selection = null;
    this.legalMoves = [];
    this.moveHistory = [];
    this.capturedByWhite = [];
    this.capturedByBlack = [];
    this.playedMoves = [];
    this.redoMoves = [];
    this.lastMoveSquares = null;
    this.historyScrollOffset = 0;

    this.promotionDialog = new PromotionDialog(this);
    this.boardGraphics = this.add.graphics();
    this.highlightGraphics = this.add.graphics();

    this.statusText = this.add.text(BOARD_OFFSET_X, 20, "", {
      fontFamily: "Arial",
      fontSize: "22px",
      color: "#ffffff",
    });

    this.resultText = this.add
      .text(BOARD_OFFSET_X + (BOARD_SIZE * TILE_SIZE) / 2, 52, "", {
        fontFamily: "Arial",
        fontSize: "20px",
        color: "#ffe066",
      })
      .setOrigin(0.5, 0.5);

    this.add
      .text(20, 90, "Moves", {
        fontFamily: "Arial",
        fontSize: "24px",
        color: "#ffffff",
      })
      .setOrigin(0, 0.5);

    this.moveHistoryText = this.add.text(20, 120, "", {
      fontFamily: "Consolas",
      fontSize: "18px",
      color: "#f5f5f5",
      lineSpacing: 4,
    });

    this.moveHistoryInfoText = this.add.text(20, 500, "", {
      fontFamily: "Arial",
      fontSize: "14px",
      color: "#d0d0d0",
    });

    this.add.text(20, 520, "Legend", {
      fontFamily: "Arial",
      fontSize: "16px",
      color: "#ffffff",
    });

    this.add.rectangle(20, 542, 12, 12, 0xffd43b, 0.8).setOrigin(0, 0.5);
    this.add.text(38, 542, "Last move", {
      fontFamily: "Arial",
      fontSize: "14px",
      color: "#eaeaea",
    }).setOrigin(0, 0.5);

    this.add.rectangle(140, 542, 12, 12, 0x30d5ff, 0.8).setOrigin(0, 0.5);
    this.add.text(158, 542, "Selected", {
      fontFamily: "Arial",
      fontSize: "14px",
      color: "#eaeaea",
    }).setOrigin(0, 0.5);

    this.add.rectangle(20, 560, 12, 12, 0x2f9e44, 0.8).setOrigin(0, 0.5);
    this.add.text(38, 560, "Legal", {
      fontFamily: "Arial",
      fontSize: "14px",
      color: "#eaeaea",
    }).setOrigin(0, 0.5);

    this.add.rectangle(140, 560, 12, 12, 0xff3b3b, 0.8).setOrigin(0, 0.5);
    this.add.text(158, 560, "Capture", {
      fontFamily: "Arial",
      fontSize: "14px",
      color: "#eaeaea",
    }).setOrigin(0, 0.5);

    this.add
      .text(20, 590, "Captured by White", {
        fontFamily: "Arial",
        fontSize: "18px",
        color: "#ffffff",
      })
      .setOrigin(0, 0.5);

    this.capturedWhiteText = this.add.text(20, 616, "-", {
      fontFamily: "Arial",
      fontSize: "20px",
      color: "#f5f5f5",
    });

    this.add
      .text(20, 656, "Captured by Black", {
        fontFamily: "Arial",
        fontSize: "18px",
        color: "#ffffff",
      })
      .setOrigin(0, 0.5);

    this.capturedBlackText = this.add.text(20, 682, "-", {
      fontFamily: "Arial",
      fontSize: "20px",
      color: "#f5f5f5",
    });

    const controlsY = 20;
    const controlGap = 12;
    const boardRightX = BOARD_OFFSET_X + BOARD_SIZE * TILE_SIZE;
    const controlsX = boardRightX + 20;

    const undoButton = this.add
      .text(0, controlsY, "Undo", {
        fontFamily: "Arial",
        fontSize: "24px",
        color: "#111111",
        backgroundColor: "#dddddd",
        padding: { x: 12, y: 8 },
      })
      .setInteractive({ useHandCursor: true });

    undoButton.on("pointerdown", () => {
      this.undoMove();
    });

    const restartButton = this.add
      .text(0, controlsY, "Reset", {
        fontFamily: "Arial",
        fontSize: "24px",
        color: "#111111",
        backgroundColor: "#dddddd",
        padding: { x: 12, y: 8 },
      })
      .setInteractive({ useHandCursor: true });

    restartButton.on("pointerdown", () => {
      this.resetGame("New game started.");
    });

    const menuButton = this.add
      .text(0, controlsY, "Back", {
        fontFamily: "Arial",
        fontSize: "24px",
        color: "#111111",
        backgroundColor: "#dddddd",
        padding: { x: 12, y: 8 },
      })
      .setInteractive({ useHandCursor: true });

    menuButton.on("pointerdown", () => {
      this.aiRequestId += 1;
      this.scene.start("menu-scene");
    });

    const redoButton = this.add
      .text(0, controlsY, "Redo", {
        fontFamily: "Arial",
        fontSize: "24px",
        color: "#111111",
        backgroundColor: "#dddddd",
        padding: { x: 12, y: 8 },
      })
      .setInteractive({ useHandCursor: true });

    redoButton.on("pointerdown", () => {
      this.redoMove();
    });

    undoButton.setPosition(controlsX, controlsY);
    redoButton.setPosition(controlsX, undoButton.y + undoButton.height + controlGap);
    menuButton.setPosition(controlsX, redoButton.y + redoButton.height + controlGap);
    restartButton.setPosition(controlsX, menuButton.y + menuButton.height + controlGap);

    this.input.keyboard?.on("keydown-Z", () => {
      this.undoMove();
    });

    this.input.keyboard?.on("keydown-Y", () => {
      this.redoMove();
    });

    this.input.on("pointerdown", (pointer: Phaser.Input.Pointer) => {
      if (this.promotionDialog.isOpen()) {
        return;
      }

      const square = this.pointerToSquare(pointer.worldX, pointer.worldY);
      if (!square) {
        return;
      }

      this.onSquareClicked(square);
    });

    this.input.on(
      "wheel",
      (pointer: Phaser.Input.Pointer, _over: Phaser.GameObjects.GameObject[], _dx: number, dy: number) => {
        if (pointer.worldX < 0 || pointer.worldX > 320 || pointer.worldY < 110 || pointer.worldY > 510) {
          return;
        }

        const allLines = this.buildHistoryLines();
        const maxOffset = Math.max(0, allLines.length - this.visibleHistoryLines);
        const step = dy > 0 ? 1 : -1;
        this.historyScrollOffset = Phaser.Math.Clamp(this.historyScrollOffset + step, 0, maxOffset);
        this.refreshPanels();
      },
    );

    this.renderBoard();
    this.renderPieces();
    this.refreshPanels();
    this.updateStatus("Game started.");
    void this.tryAiTurn();
  }

  private onSquareClicked(square: Square): void {
    if (this.aiMode !== "human" && this.gameState.getTurn() === this.getAiSide()) {
      return;
    }

    if (this.selection) {
      const move = this.legalMoves.find(
        (candidate) => candidate.to.file === square.file && candidate.to.rank === square.rank,
      );

      if (move) {
        if (move.promotionRequired) {
          const movingPiece = this.gameState.getPiece(move.from);
          if (!movingPiece) {
            this.clearSelection();
            return;
          }

          this.promotionDialog.open(movingPiece.color, (choice) => {
            this.playMove(move, choice);
          });
          return;
        }

        this.playMove(move);
        return;
      }
    }

    const clickedPiece = this.gameState.getPiece(square);
    if (!clickedPiece || clickedPiece.color !== this.gameState.getTurn()) {
      this.clearSelection();
      return;
    }

    this.selection = square;
    this.legalMoves = this.gameState.getLegalMoves(square);
    this.renderBoard();
    this.renderHighlights();
  }

  private playMove(move: LegalMove, promotionChoice?: PieceType): void {
    const record: MoveRecord = {
      move: this.cloneMove(move),
      promotionChoice,
    };
    const result = this.applyNewMoveRecord(record);

    this.clearSelection();
    this.renderBoard();
    this.renderPieces();

    if (!result.success) {
      this.updateStatus(result.message);
      return;
    }

    const baseMessage = `${this.describeSquare(move.from)} → ${this.describeSquare(move.to)}`;
    this.updateStatus(`${baseMessage} · ${result.message}`);
    void this.tryAiTurn();
  }

  private async tryAiTurn(): Promise<void> {
    if (this.aiMode === "human" || this.gameState.getTurn() !== this.getAiSide()) {
      return;
    }

    const legalMoves = this.collectAllLegalMovesForCurrentTurn();
    if (legalMoves.length === 0) {
      return;
    }

    const requestId = ++this.aiRequestId;
    this.updateStatus("AI thinking...");

    const ai = this.aiByMode[this.aiMode];
    const boardSnapshot = JSON.stringify(this.gameState.getBoard());
    const turn = this.gameState.getTurn();

    let aiMove = await ai.chooseMove(boardSnapshot, turn, legalMoves, { style: this.aiStyle });
    if (requestId !== this.aiRequestId) {
      return;
    }

    if (!aiMove && this.aiMode === "gemini") {
      this.updateStatus("AI retrying...");
      for (let attempt = 0; attempt < AI_RETRY_LIMIT; attempt += 1) {
        aiMove = await ai.chooseMove(boardSnapshot, turn, legalMoves, { style: this.aiStyle });
        if (requestId !== this.aiRequestId) {
          return;
        }
        if (aiMove) {
          break;
        }
      }
    }

    if (!aiMove) {
      if (this.aiMode === "gemini") {
        const fallbackMove = await this.aiByMode.first.chooseMove(boardSnapshot, turn, legalMoves, {
          style: this.aiStyle,
        });
        if (requestId !== this.aiRequestId) {
          return;
        }

        if (!fallbackMove) {
          this.updateStatus("AI could not find a legal move.");
          return;
        }

        aiMove = fallbackMove;
        this.updateStatus("Gemini unavailable, used fallback move.");
      } else {
        this.updateStatus("AI could not find a legal move.");
        return;
      }
    }

    if (requestId !== this.aiRequestId) {
      return;
    }

    const promotionChoice = aiMove.promotionRequired ? "queen" : undefined;
    const result = this.applyNewMoveRecord({
      move: this.cloneMove(aiMove),
      promotionChoice,
    });

    this.clearSelection();
    this.renderBoard();
    this.renderPieces();
    this.updateStatus(result.message);
  }

  private applyNewMoveRecord(
    record: MoveRecord,
    options?: { clearRedo?: boolean },
  ): { success: boolean; message: string } {
    const movingPiece = this.gameState.getPiece(record.move.from);
    const capturedPiece = this.getCapturedPieceForMove(record.move);
    const result = this.gameState.move(record.move, record.promotionChoice);

    if (!result.success) {
      return {
        success: false,
        message: result.message,
      };
    }

    if (capturedPiece) {
      if (movingPiece?.color === "white") {
        this.capturedByWhite.push(capturedPiece.type);
      } else {
        this.capturedByBlack.push(capturedPiece.type);
      }
    }

    const movingPieceType = movingPiece?.type ?? "pawn";
    const san = this.formatSanNotation(record.move, movingPieceType, record.promotionChoice, result.status);
    this.moveHistory.push(san);
    this.playedMoves.push({
      move: this.cloneMove(record.move),
      promotionChoice: record.promotionChoice,
    });
    this.lastMoveSquares = {
      from: { ...record.move.from },
      to: { ...record.move.to },
    };
    if (options?.clearRedo !== false) {
      this.redoMoves = [];
    }
    this.historyScrollOffset = 0;
    this.refreshPanels();

    return {
      success: true,
      message: result.message,
    };
  }

  private undoMove(): void {
    if (this.playedMoves.length === 0 || this.promotionDialog.isOpen()) {
      return;
    }

    const undone = this.playedMoves.pop();
    if (!undone) {
      return;
    }

    this.redoMoves.push(undone);
    this.rebuildFromPlayedMoves();
    this.updateStatus("Undid last move.");
    void this.tryAiTurn();
  }

  private redoMove(): void {
    if (this.redoMoves.length === 0 || this.promotionDialog.isOpen()) {
      return;
    }

    const redone = this.redoMoves.pop();
    if (!redone) {
      return;
    }

    this.playedMoves.push(redone);
    this.rebuildFromPlayedMoves();
    this.updateStatus("Redid move.");
    void this.tryAiTurn();
  }

  private rebuildFromPlayedMoves(): void {
    const history = this.playedMoves.map((record) => ({
      move: this.cloneMove(record.move),
      promotionChoice: record.promotionChoice,
    }));

    this.gameState.reset();
    this.selection = null;
    this.legalMoves = [];
    this.moveHistory = [];
    this.capturedByWhite = [];
    this.capturedByBlack = [];
    this.promotionDialog.close();
    this.lastMoveSquares = null;

    this.playedMoves = [];
    for (const record of history) {
      const result = this.applyNewMoveRecord(record, { clearRedo: false });
      if (!result.success) {
        break;
      }
    }

    this.renderBoard();
    this.renderPieces();
    this.refreshPanels();
  }

  private resetGame(message: string): void {
    this.gameState.reset();
    this.selection = null;
    this.legalMoves = [];
    this.moveHistory = [];
    this.capturedByWhite = [];
    this.capturedByBlack = [];
    this.playedMoves = [];
    this.redoMoves = [];
    this.lastMoveSquares = null;
    this.historyScrollOffset = 0;
    this.promotionDialog.close();
    this.renderBoard();
    this.renderPieces();
    this.refreshPanels();
    this.updateStatus(message);
    void this.tryAiTurn();
  }

  private collectAllLegalMovesForCurrentTurn(): LegalMove[] {
    const moves: LegalMove[] = [];
    const board = this.gameState.getBoard();

    for (let rank = 0; rank < board.length; rank += 1) {
      for (let file = 0; file < board[rank].length; file += 1) {
        const piece = board[rank][file];
        if (piece?.color === this.gameState.getTurn()) {
          moves.push(...this.gameState.getLegalMoves({ file, rank }));
        }
      }
    }

    return moves;
  }

  private renderBoard(): void {
    this.boardGraphics.clear();

    for (let rank = 0; rank < BOARD_SIZE; rank += 1) {
      for (let file = 0; file < BOARD_SIZE; file += 1) {
        const light = (file + rank) % 2 === 0;
        const color = light ? 0xf0d9b5 : 0xb58863;
        this.boardGraphics.fillStyle(color, 1);
        this.boardGraphics.fillRect(
          BOARD_OFFSET_X + file * TILE_SIZE,
          BOARD_OFFSET_Y + rank * TILE_SIZE,
          TILE_SIZE,
          TILE_SIZE,
        );
      }
    }

    this.renderHighlights();
  }

  private renderHighlights(): void {
    this.highlightGraphics.clear();

    if (this.lastMoveSquares) {
      this.highlightGraphics.fillStyle(0xffd43b, 0.28);
      this.highlightGraphics.fillRect(
        BOARD_OFFSET_X + this.lastMoveSquares.from.file * TILE_SIZE,
        BOARD_OFFSET_Y + this.lastMoveSquares.from.rank * TILE_SIZE,
        TILE_SIZE,
        TILE_SIZE,
      );
      this.highlightGraphics.fillRect(
        BOARD_OFFSET_X + this.lastMoveSquares.to.file * TILE_SIZE,
        BOARD_OFFSET_Y + this.lastMoveSquares.to.rank * TILE_SIZE,
        TILE_SIZE,
        TILE_SIZE,
      );
    }

    if (this.selection) {
      this.highlightGraphics.lineStyle(3, 0x30d5ff, 0.95);
      this.highlightGraphics.strokeRect(
        BOARD_OFFSET_X + this.selection.file * TILE_SIZE + 2,
        BOARD_OFFSET_Y + this.selection.rank * TILE_SIZE + 2,
        TILE_SIZE - 4,
        TILE_SIZE - 4,
      );
    }

    for (const move of this.legalMoves) {
      const x = BOARD_OFFSET_X + move.to.file * TILE_SIZE + TILE_SIZE / 2;
      const y = BOARD_OFFSET_Y + move.to.rank * TILE_SIZE + TILE_SIZE / 2;
      this.highlightGraphics.fillStyle(move.isCapture ? 0xff3b3b : 0x2f9e44, 0.75);
      this.highlightGraphics.fillCircle(x, y, 10);
    }
  }

  private renderPieces(): void {
    for (const sprite of this.pieceSprites.values()) {
      sprite.destroy();
    }
    this.pieceSprites.clear();

    const board = this.gameState.getBoard();

    for (let rank = 0; rank < BOARD_SIZE; rank += 1) {
      for (let file = 0; file < BOARD_SIZE; file += 1) {
        const piece = board[rank][file];
        if (!piece) {
          continue;
        }

        const sprite = this.add.image(
          BOARD_OFFSET_X + file * TILE_SIZE + TILE_SIZE / 2,
          BOARD_OFFSET_Y + rank * TILE_SIZE + TILE_SIZE / 2,
          PIECE_KEY[`${piece.color}_${piece.type}`],
        );
        sprite.setDisplaySize(TILE_SIZE * 0.84, TILE_SIZE * 0.84);
        this.pieceSprites.set(this.squareKey({ file, rank }), sprite);
      }
    }
  }

  private pointerToSquare(x: number, y: number): Square | null {
    const localX = x - BOARD_OFFSET_X;
    const localY = y - BOARD_OFFSET_Y;

    if (localX < 0 || localY < 0) {
      return null;
    }

    const file = Math.floor(localX / TILE_SIZE);
    const rank = Math.floor(localY / TILE_SIZE);

    if (file < 0 || file >= BOARD_SIZE || rank < 0 || rank >= BOARD_SIZE) {
      return null;
    }

    return { file, rank };
  }

  private clearSelection(): void {
    this.selection = null;
    this.legalMoves = [];
    this.renderHighlights();
  }

  private squareKey(square: Square): string {
    return `${square.file},${square.rank}`;
  }

  private describeSquare(square: Square): string {
    const file = FILE_LABELS[square.file] ?? "?";
    return `${file}${8 - square.rank}`;
  }

  private updateStatus(message: string): void {
    const turnText = `${this.capitalize(this.gameState.getTurn())} to move`;
    this.statusText.setText(turnText);

    const status = this.gameState.getStatus();
    if (status === "checkmate" || status === "stalemate") {
      this.resultText.setText(message);
      return;
    }

    if (status === "check") {
      this.resultText.setText(message);
      return;
    }

    this.resultText.setText("");
  }

  private getCapturedPieceForMove(move: LegalMove): { type: PieceType } | null {
    if (!move.isCapture) {
      return null;
    }

    if (move.isEnPassant) {
      const movingPiece = this.gameState.getPiece(move.from);
      if (!movingPiece) {
        return null;
      }

      const captureRank = movingPiece.color === "white" ? move.to.rank + 1 : move.to.rank - 1;
      const capturePiece = this.gameState.getPiece({
        file: move.to.file,
        rank: captureRank,
      });
      return capturePiece ? { type: capturePiece.type } : null;
    }

    const targetPiece = this.gameState.getPiece(move.to);
    return targetPiece ? { type: targetPiece.type } : null;
  }

  private formatSanNotation(
    move: LegalMove,
    movingPieceType: PieceType,
    promotionChoice: PieceType | undefined,
    status: GameStatus,
  ): string {
    let san = "";

    if (move.isCastle) {
      san = move.to.file === 6 ? "O-O" : "O-O-O";
    } else {
      const isPawn = movingPieceType === "pawn";
      const piecePrefix = isPawn ? "" : this.pieceLabel(movingPieceType);
      const pawnCapturePrefix = isPawn && move.isCapture ? FILE_LABELS[move.from.file] : "";
      const capture = move.isCapture ? "x" : "";
      const destination = this.describeSquare(move.to);
      const promotion = promotionChoice ? `=${this.pieceLabel(promotionChoice)}` : "";
      san = `${piecePrefix}${pawnCapturePrefix}${capture}${destination}${promotion}`;
    }

    if (status === "checkmate") {
      return `${san}#`;
    }

    if (status === "check") {
      return `${san}+`;
    }

    return san;
  }

  private refreshPanels(): void {
    const historyLines = this.buildHistoryLines();
    const maxOffset = Math.max(0, historyLines.length - this.visibleHistoryLines);
    this.historyScrollOffset = Phaser.Math.Clamp(this.historyScrollOffset, 0, maxOffset);

    const start = Math.max(0, historyLines.length - this.visibleHistoryLines - this.historyScrollOffset);
    const end = Math.min(historyLines.length, start + this.visibleHistoryLines);
    const visible = historyLines.slice(start, end);

    this.moveHistoryText.setText(visible.length > 0 ? visible.join("\n") : "-");
    this.moveHistoryInfoText.setText(
      historyLines.length > 0
        ? `Scroll: ${start + 1}-${end} / ${historyLines.length}`
        : "Mouse wheel over moves to scroll",
    );
    this.capturedWhiteText.setText(this.formatCaptured(this.capturedByWhite));
    this.capturedBlackText.setText(this.formatCaptured(this.capturedByBlack));
  }

  private buildHistoryLines(): string[] {
    const lines: string[] = [];
    for (let index = 0; index < this.moveHistory.length; index += 2) {
      const turn = Math.floor(index / 2) + 1;
      const whiteMove = this.moveHistory[index] ?? "";
      const blackMove = this.moveHistory[index + 1] ?? "";
      lines.push(`${turn}. ${whiteMove}${blackMove ? `   ${blackMove}` : ""}`);
    }
    return lines;
  }

  private formatCaptured(captured: PieceType[]): string {
    if (captured.length === 0) {
      return "-";
    }

    return captured.map((pieceType) => this.pieceLabel(pieceType)).join(" ");
  }

  private pieceLabel(pieceType: PieceType): string {
    const labels: Record<PieceType, string> = {
      king: "K",
      queen: "Q",
      rook: "R",
      bishop: "B",
      knight: "N",
      pawn: "P",
    };

    return labels[pieceType];
  }

  private getAiSide(): PieceColor {
    return this.playerSide === "white" ? "black" : "white";
  }

  private cloneMove(move: LegalMove): LegalMove {
    return {
      from: { ...move.from },
      to: { ...move.to },
      isCapture: move.isCapture,
      isEnPassant: move.isEnPassant,
      isCastle: move.isCastle,
      promotionRequired: move.promotionRequired,
    };
  }

  private capitalize(value: string): string {
    return value.length > 0 ? `${value[0].toUpperCase()}${value.slice(1)}` : value;
  }
}

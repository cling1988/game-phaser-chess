import type { ChessAI } from "./ChessAI";
import type { AiStyle, LegalMove, Piece, PieceColor, PieceType, Square } from "../chess/types";

const GEMINI_MODEL = "gemini-2.5-flash-lite";

export class GeminiAI implements ChessAI {
  async chooseMove(
    boardSnapshot: string,
    turn: PieceColor,
    legalMoves: LegalMove[],
    options?: { style?: AiStyle },
  ): Promise<LegalMove | null> {
    if (legalMoves.length === 0) {
      this.log("No legal moves available.");
      return null;
    }

    const apiKey = import.meta.env.VITE_GEMINI_API_KEY;
    if (!apiKey) {
      this.log("Missing VITE_GEMINI_API_KEY.");
      return null;
    }

    const board = this.parseBoard(boardSnapshot);
    const style = options?.style ?? "balanced";
    const prompt = this.buildPrompt(turn, style, boardSnapshot, legalMoves, board);
    this.log(`Requesting move from Gemini. turn=${turn}, style=${style}, legalMoves=${legalMoves.length}`);

    try {
      const responseText = await this.callGemini(apiKey, prompt);
      if (!responseText) {
        this.log("Gemini returned empty response text.");
        return null;
      }
      this.log(`Gemini raw response: ${responseText}`);

      const move = this.resolveMove(responseText, legalMoves, board);
      if (!move) {
        this.log("Could not map Gemini response to a legal move.");
      }
      return move;
    } catch (error) {
      this.logError("Gemini chooseMove failed with exception.", error);
      return null;
    }
  }

  private async callGemini(apiKey: string, prompt: string): Promise<string | null> {
    const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${GEMINI_MODEL}:generateContent?key=${encodeURIComponent(apiKey)}`;
    this.log("Calling Gemini generateContent endpoint.");
    const response = await fetch(endpoint, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        contents: [
          {
            role: "user",
            parts: [{ text: prompt }],
          },
        ],
        generationConfig: {
          temperature: 0.1,
          maxOutputTokens: 24,
        },
      }),
    });

    if (!response.ok) {
      const errorText = await response.text();
      this.logError(`Gemini HTTP error ${response.status} ${response.statusText}: ${errorText}`);
      return null;
    }

    const payload = await response.json();
    this.log("Gemini response payload received.");
    const text = payload?.candidates?.[0]?.content?.parts
      ?.map((part: { text?: string }) => part.text ?? "")
      .join(" ")
      .trim();

    if (!text) {
      this.logError("Gemini payload had no text content.", payload);
    }

    return text || null;
  }

  private buildPrompt(
    turn: PieceColor,
    style: AiStyle,
    boardSnapshot: string,
    legalMoves: LegalMove[],
    board: (Piece | null)[][],
  ): string {
    const legalLines = legalMoves.map((move, index) => {
      const uci = this.moveToUci(move);
      const san = this.moveToSimpleSan(move, board);
      return `${index + 1}. UCI=${uci}; SAN=${san}`;
    });

    const styleInstructionByStyle: Record<AiStyle, string[]> = {
      balanced: [
        "Style: Balanced.",
        "Choose the objectively strongest move with stable risk management.",
      ],
      aggressive: [
        "Style: Aggressive.",
        "Prefer high-pressure continuations, initiative, attacking chances, and tactical complications when sound.",
      ],
      positional: [
        "Style: Positional.",
        "Prefer long-term advantages: piece activity, coordination, pawn structure, and prophylaxis.",
      ],
      endgame: [
        "Style: Endgame.",
        "Prefer simplifying into favorable endgames, improving king activity, and creating/using passed pawns.",
      ],
    };

    return [
      "You are a world-class chess grandmaster and calculation engine.",
      "Choose the strongest move from the provided legal moves only.",
      `Side to move: ${turn}.`,
      ...styleInstructionByStyle[style],
      "Evaluate candidate moves with grandmaster priorities:",
      "1) Forced tactics first (mate threats, checks, captures, tactical sequences).",
      "2) King safety and avoiding blunders.",
      "3) Piece activity, coordination, and initiative.",
      "4) Endgame conversion and pawn structure when relevant.",
      "Never output an illegal move.",
      "Return exactly one move string in UCI or SAN.",
      "No prose, no explanation, no markdown, no extra tokens.",
      "If uncertain, choose the safest strong legal move from the list.",
      "",
      "Legal moves:",
      ...legalLines,
      "",
      "Board snapshot JSON:",
      boardSnapshot,
    ].join("\n");
  }

  private resolveMove(
    responseText: string,
    legalMoves: LegalMove[],
    board: (Piece | null)[][],
  ): LegalMove | null {
    const byUci = this.matchByUci(responseText, legalMoves);
    if (byUci) {
      this.log(`Resolved move by UCI: ${this.moveToUci(byUci)}`);
      return byUci;
    }

    const bySan = this.matchBySan(responseText, legalMoves, board);
    if (bySan) {
      this.log(`Resolved move by SAN: ${this.moveToSimpleSan(bySan, board)}`);
      return bySan;
    }

    this.log("No UCI or SAN match found for response.");
    return null;
  }

  private matchByUci(text: string, legalMoves: LegalMove[]): LegalMove | null {
    const tokens = text.match(/[a-h][1-8][a-h][1-8][qrbn]?/gi) ?? [];
    if (tokens.length === 0) {
      this.log("No UCI-like token found in response.");
      return null;
    }

    this.log(`UCI-like tokens found: ${tokens.join(", ")}`);

    for (const tokenRaw of tokens) {
      const token = tokenRaw.toLowerCase();
      const exact = legalMoves.find((move) => this.moveToUci(move) === token);
      if (exact) {
        return exact;
      }

      if (token.length === 4) {
        const from = this.algebraicToSquare(token.slice(0, 2));
        const to = this.algebraicToSquare(token.slice(2, 4));
        if (!from || !to) {
          continue;
        }

        const matches = legalMoves.filter((move) => this.isSameSquare(move.from, from) && this.isSameSquare(move.to, to));
        if (matches.length === 1) {
          return matches[0];
        }
      }
    }

    this.log("UCI token(s) found but no legal move matched.");
    return null;
  }

  private matchBySan(text: string, legalMoves: LegalMove[], board: (Piece | null)[][]): LegalMove | null {
    const normalizedResponse = this.normalizeSan(text);
    if (!normalizedResponse) {
      this.log("SAN normalization produced empty value.");
      return null;
    }

    this.log(`Normalized SAN response: ${normalizedResponse}`);

    const matches = legalMoves.filter((move) => {
      const san = this.normalizeSan(this.moveToSimpleSan(move, board));
      return san === normalizedResponse;
    });

    if (matches.length === 1) {
      return matches[0];
    }

    this.log(`SAN match count: ${matches.length}`);

    return null;
  }

  private moveToUci(move: LegalMove): string {
    const from = this.squareToAlgebraic(move.from);
    const to = this.squareToAlgebraic(move.to);
    const promotion = move.promotionRequired ? "q" : "";
    return `${from}${to}${promotion}`;
  }

  private moveToSimpleSan(move: LegalMove, board: (Piece | null)[][]): string {
    if (move.isCastle) {
      return move.to.file === 6 ? "O-O" : "O-O-O";
    }

    const movingPiece = board[move.from.rank]?.[move.from.file] ?? null;
    const piecePrefix = movingPiece?.type ? this.pieceTypeToSanPrefix(movingPiece.type) : "";
    const isPawn = movingPiece?.type === "pawn";
    const pawnCapturePrefix = isPawn && move.isCapture ? this.fileToLabel(move.from.file) : "";
    const capture = move.isCapture ? "x" : "";
    const destination = this.squareToAlgebraic(move.to);
    const promotion = move.promotionRequired ? "=Q" : "";

    return `${piecePrefix}${pawnCapturePrefix}${capture}${destination}${promotion}`;
  }

  private normalizeSan(value: string): string {
    return value
      .replace(/[`*]/g, "")
      .replace(/\bmove[:\s]*/gi, "")
      .replace(/[+#?!]/g, "")
      .replace(/\s+/g, "")
      .trim();
  }

  private pieceTypeToSanPrefix(pieceType: PieceType): string {
    const labels: Record<PieceType, string> = {
      king: "K",
      queen: "Q",
      rook: "R",
      bishop: "B",
      knight: "N",
      pawn: "",
    };

    return labels[pieceType];
  }

  private squareToAlgebraic(square: Square): string {
    return `${this.fileToLabel(square.file)}${8 - square.rank}`;
  }

  private algebraicToSquare(value: string): Square | null {
    if (!/^[a-h][1-8]$/.test(value)) {
      return null;
    }

    const file = value.charCodeAt(0) - "a".charCodeAt(0);
    const rank = 8 - Number.parseInt(value[1], 10);
    return { file, rank };
  }

  private fileToLabel(file: number): string {
    return String.fromCharCode("a".charCodeAt(0) + file);
  }

  private isSameSquare(left: Square, right: Square): boolean {
    return left.file === right.file && left.rank === right.rank;
  }

  private parseBoard(boardSnapshot: string): (Piece | null)[][] {
    try {
      const parsed = JSON.parse(boardSnapshot) as (Piece | null)[][];
      if (!Array.isArray(parsed)) {
        this.log("Parsed board snapshot is not an array.");
        return [];
      }
      return parsed;
    } catch (error) {
      this.logError("Failed to parse board snapshot JSON.", error);
      return [];
    }
  }

  private isLoggingEnabled(): boolean {
    return import.meta.env.DEV || import.meta.env.VITE_GEMINI_DEBUG === "true";
  }

  private log(message: string, extra?: unknown): void {
    if (!this.isLoggingEnabled()) {
      return;
    }

    if (extra !== undefined) {
      console.log(`[GeminiAI] ${message}`, extra);
      return;
    }

    console.log(`[GeminiAI] ${message}`);
  }

  private logError(message: string, extra?: unknown): void {
    if (!this.isLoggingEnabled()) {
      return;
    }

    if (extra !== undefined) {
      console.error(`[GeminiAI] ${message}`, extra);
      return;
    }

    console.error(`[GeminiAI] ${message}`);
  }
}

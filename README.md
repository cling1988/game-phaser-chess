# Phaser Chess

Simple chess game built with Phaser 3 + TypeScript + Vite.

## Run

```bash
npm install
npm run dev
```

Then open the local URL shown by Vite.

## Build

```bash
npm run build
npm run preview
```

## Current features

- Menu scene and chess scene
- Full board setup and piece movement
- Turn-based move validation
- Check, checkmate, and stalemate detection
- Castling and en passant support
- Promotion with piece choice dialog
- Move history panel (latest 20 entries)
- SAN-style move notation list with mouse-wheel scrolling
- Captured pieces panel for each side
- Optional simple AI mode for Black (first legal move)
- Undo/redo support for move navigation
- Last move origin/destination highlight on board
- Side-panel legend for highlight colors
- Reset game and return to menu actions

## Controls

- Click one of your pieces to select it
- Click a highlighted square to move
- For pawn promotion, choose the piece in the dialog
- Use `AI: Off / AI: First` to toggle Black AI mode
- Use `Undo` and `Redo` to step through move history
- Keyboard: `Z` = Undo, `Y` = Redo
- Hover over move history and use mouse wheel to scroll

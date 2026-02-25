import Phaser from "phaser";
import type { AiMode, AiStyle, PieceColor } from "../chess/types";

export class MenuScene extends Phaser.Scene {
  private selectedSide: PieceColor = "white";

  private selectedMode: AiMode = "human";

  private selectedStyle: AiStyle = "balanced";

  private whiteSideButton!: Phaser.GameObjects.Text;

  private blackSideButton!: Phaser.GameObjects.Text;

  private localModeButton!: Phaser.GameObjects.Text;

  private firstModeButton!: Phaser.GameObjects.Text;

  private geminiModeButton!: Phaser.GameObjects.Text;

  private balancedStyleButton!: Phaser.GameObjects.Text;

  private aggressiveStyleButton!: Phaser.GameObjects.Text;

  private positionalStyleButton!: Phaser.GameObjects.Text;

  private endgameStyleButton!: Phaser.GameObjects.Text;

  constructor() {
    super("menu-scene");
  }

  create(): void {
    const { width, height } = this.scale;

    this.add
      .text(width / 2, height / 2 - 80, "Phaser Chess", {
        fontFamily: "Arial",
        fontSize: "56px",
        color: "#ffffff",
      })
      .setOrigin(0.5);

    this.add
      .text(width / 2, height / 2 - 6, "Choose your side", {
        fontFamily: "Arial",
        fontSize: "26px",
        color: "#ffffff",
      })
      .setOrigin(0.5);

    this.whiteSideButton = this.createSideButton(width / 2 - 90, height / 2 + 44, "White", "white");
    this.blackSideButton = this.createSideButton(width / 2 + 90, height / 2 + 44, "Black", "black");
    this.refreshSideButtons();

    this.add
      .text(width / 2, height / 2 + 104, "Choose mode", {
        fontFamily: "Arial",
        fontSize: "26px",
        color: "#ffffff",
      })
      .setOrigin(0.5);

    this.localModeButton = this.createModeButton(width / 2 - 220, height / 2 + 154, "2 Players", "human");
    this.firstModeButton = this.createModeButton(width / 2, height / 2 + 154, "AI: First", "first");
    this.geminiModeButton = this.createModeButton(width / 2 + 220, height / 2 + 154, "AI: Gemini", "gemini");
    this.refreshModeButtons();

    this.add
      .text(width / 2, height / 2 + 214, "Gemini style", {
        fontFamily: "Arial",
        fontSize: "22px",
        color: "#ffffff",
      })
      .setOrigin(0.5);

    this.balancedStyleButton = this.createStyleButton(width / 2 - 240, height / 2 + 254, "Balanced", "balanced");
    this.aggressiveStyleButton = this.createStyleButton(width / 2 - 80, height / 2 + 254, "Aggressive", "aggressive");
    this.positionalStyleButton = this.createStyleButton(width / 2 + 90, height / 2 + 254, "Positional", "positional");
    this.endgameStyleButton = this.createStyleButton(width / 2 + 250, height / 2 + 254, "Endgame", "endgame");
    this.refreshStyleButtons();

    const startButton = this.add
      .text(width / 2, height / 2 + 316, "Start", {
        fontFamily: "Arial",
        fontSize: "36px",
        color: "#111111",
        backgroundColor: "#d9d9d9",
        padding: {
          x: 24,
          y: 12,
        },
      })
      .setOrigin(0.5)
      .setInteractive({ useHandCursor: true });

    startButton.on("pointerover", () => {
      startButton.setStyle({ backgroundColor: "#ffffff" });
    });

    startButton.on("pointerout", () => {
      startButton.setStyle({ backgroundColor: "#d9d9d9" });
    });

    startButton.on("pointerdown", () => {
      this.scene.start("chess-scene", {
        playerSide: this.selectedSide,
        aiMode: this.selectedMode,
        aiStyle: this.selectedStyle,
      });
    });
  }

  private createSideButton(
    x: number,
    y: number,
    label: string,
    side: PieceColor,
  ): Phaser.GameObjects.Text {
    const button = this.add
      .text(x, y, label, {
        fontFamily: "Arial",
        fontSize: "28px",
        color: "#111111",
        backgroundColor: "#d9d9d9",
        padding: {
          x: 20,
          y: 10,
        },
      })
      .setOrigin(0.5)
      .setInteractive({ useHandCursor: true });

    button.on("pointerdown", () => {
      this.selectedSide = side;
      this.refreshSideButtons();
    });

    return button;
  }

  private refreshSideButtons(): void {
    const selectedColor = "#ffffff";
    const unselectedColor = "#d9d9d9";

    this.whiteSideButton.setStyle({
      backgroundColor: this.selectedSide === "white" ? selectedColor : unselectedColor,
    });
    this.blackSideButton.setStyle({
      backgroundColor: this.selectedSide === "black" ? selectedColor : unselectedColor,
    });
  }

  private createModeButton(
    x: number,
    y: number,
    label: string,
    mode: AiMode,
  ): Phaser.GameObjects.Text {
    const button = this.add
      .text(x, y, label, {
        fontFamily: "Arial",
        fontSize: "28px",
        color: "#111111",
        backgroundColor: "#d9d9d9",
        padding: {
          x: 20,
          y: 10,
        },
      })
      .setOrigin(0.5)
      .setInteractive({ useHandCursor: true });

    button.on("pointerdown", () => {
      this.selectedMode = mode;
      this.refreshModeButtons();
    });

    return button;
  }

  private refreshModeButtons(): void {
    const selectedColor = "#ffffff";
    const unselectedColor = "#d9d9d9";

    this.localModeButton.setStyle({
      backgroundColor: this.selectedMode === "human" ? selectedColor : unselectedColor,
    });
    this.firstModeButton.setStyle({
      backgroundColor: this.selectedMode === "first" ? selectedColor : unselectedColor,
    });
    this.geminiModeButton.setStyle({
      backgroundColor: this.selectedMode === "gemini" ? selectedColor : unselectedColor,
    });

    if (this.balancedStyleButton) {
      this.refreshStyleButtons();
    }
  }

  private createStyleButton(
    x: number,
    y: number,
    label: string,
    style: AiStyle,
  ): Phaser.GameObjects.Text {
    const button = this.add
      .text(x, y, label, {
        fontFamily: "Arial",
        fontSize: "22px",
        color: "#111111",
        backgroundColor: "#d9d9d9",
        padding: {
          x: 14,
          y: 8,
        },
      })
      .setOrigin(0.5)
      .setInteractive({ useHandCursor: true });

    button.on("pointerdown", () => {
      if (this.selectedMode !== "gemini") {
        return;
      }
      this.selectedStyle = style;
      this.refreshStyleButtons();
    });

    return button;
  }

  private refreshStyleButtons(): void {
    const styleSelectionEnabled = this.selectedMode === "gemini";
    const selectedColor = "#ffffff";
    const unselectedColor = "#d9d9d9";

    const styleButtons = [
      this.balancedStyleButton,
      this.aggressiveStyleButton,
      this.positionalStyleButton,
      this.endgameStyleButton,
    ];

    for (const button of styleButtons) {
      if (button.input) {
        button.input.enabled = styleSelectionEnabled;
      }
      button.setAlpha(styleSelectionEnabled ? 1 : 0.45);
    }

    this.balancedStyleButton.setStyle({
      backgroundColor:
        styleSelectionEnabled && this.selectedStyle === "balanced" ? selectedColor : unselectedColor,
    });
    this.aggressiveStyleButton.setStyle({
      backgroundColor:
        styleSelectionEnabled && this.selectedStyle === "aggressive" ? selectedColor : unselectedColor,
    });
    this.positionalStyleButton.setStyle({
      backgroundColor:
        styleSelectionEnabled && this.selectedStyle === "positional" ? selectedColor : unselectedColor,
    });
    this.endgameStyleButton.setStyle({
      backgroundColor:
        styleSelectionEnabled && this.selectedStyle === "endgame" ? selectedColor : unselectedColor,
    });
  }
}

import Phaser from "phaser";
import type { PieceColor, PieceType } from "../chess/types";

const PROMOTION_CHOICES: PieceType[] = ["queen", "rook", "bishop", "knight"];

export class PromotionDialog {
  private readonly scene: Phaser.Scene;

  private container: Phaser.GameObjects.Container | null = null;

  constructor(scene: Phaser.Scene) {
    this.scene = scene;
  }

  open(color: PieceColor, onSelect: (pieceType: PieceType) => void): void {
    this.close();

    const { width, height } = this.scene.scale;

    const bg = this.scene.add
      .rectangle(width / 2, height / 2, 360, 240, 0x000000, 0.86)
      .setStrokeStyle(2, 0xffffff, 0.8);

    const title = this.scene.add
      .text(width / 2, height / 2 - 80, `${this.capitalize(color)} promotion`, {
        fontFamily: "Arial",
        fontSize: "28px",
        color: "#ffffff",
      })
      .setOrigin(0.5);

    const buttons = PROMOTION_CHOICES.map((type, index) => {
      const button = this.scene.add
        .text(width / 2, height / 2 - 20 + index * 44, this.capitalize(type), {
          fontFamily: "Arial",
          fontSize: "24px",
          color: "#111111",
          backgroundColor: "#efefef",
          padding: {
            x: 16,
            y: 6,
          },
        })
        .setOrigin(0.5)
        .setInteractive({ useHandCursor: true });

      button.on("pointerover", () => {
        button.setStyle({ backgroundColor: "#ffffff" });
      });

      button.on("pointerout", () => {
        button.setStyle({ backgroundColor: "#efefef" });
      });

      button.on("pointerdown", () => {
        this.close();
        onSelect(type);
      });

      return button;
    });

    this.container = this.scene.add.container(0, 0, [bg, title, ...buttons]);
    this.container.setDepth(50);
  }

  close(): void {
    this.container?.destroy(true);
    this.container = null;
  }

  isOpen(): boolean {
    return this.container !== null;
  }

  private capitalize(value: string): string {
    return `${value[0].toUpperCase()}${value.slice(1)}`;
  }
}

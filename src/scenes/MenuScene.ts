import Phaser from "phaser";

export class MenuScene extends Phaser.Scene {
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

    const startButton = this.add
      .text(width / 2, height / 2 + 20, "Start", {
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
      this.scene.start("chess-scene");
    });
  }
}

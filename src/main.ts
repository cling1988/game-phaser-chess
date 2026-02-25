import Phaser from "phaser";
import { MenuScene } from "./scenes/MenuScene";
import { ChessScene } from "./scenes/ChessScene";

const gameConfig: Phaser.Types.Core.GameConfig = {
  type: Phaser.AUTO,
  parent: "game-container",
  width: 1080,
  height: 720,
  backgroundColor: "#111111",
  scene: [MenuScene, ChessScene],
};

new Phaser.Game(gameConfig);

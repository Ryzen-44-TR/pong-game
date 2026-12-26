import "@fontsource/cinzel/400.css";
import "@fontsource/cinzel/600.css";
import "@fontsource/cinzel/700.css";
import "@fontsource/cinzel/900.css";
import "./style.css";
import { Game } from "./game.js";

function start() {
  const stage = document.getElementById("stage");
  const canvas = document.getElementById("scene-canvas");
  if (!stage || !canvas) return;
  const game = new Game(stage);
  game.boot();
  // geliştirici konsolu ve Android geri tuşu köprüsü
  window.__gokyuzu = game;
  window.__gokyuzuBack = () => (game.handleBack() ? "handled" : "exit");
  window.__gokyuzuSave = () => game.saveNow();
}

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", start, { once: true });
} else {
  start();
}

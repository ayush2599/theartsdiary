import * as THREE from "three";
import { myWork } from "../../interface/myWork";
import { studioNotes } from "./notes";
import { Orientation } from "./bookMath";

const W = 1200,
  H = 1640;
export function canvasTexture(canvas: HTMLCanvasElement) {
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}
function paper() {
  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d")!;
  ctx.fillStyle = "#f5f0e5";
  ctx.fillRect(0, 0, W, H);
  // Deterministic, very fine paper fibres; no external material downloads.
  let seed = 37;
  for (let i = 0; i < 23000; i++) {
    seed = (seed * 16807) % 2147483647;
    const x = seed % W;
    seed = (seed * 16807) % 2147483647;
    const y = seed % H;
    ctx.fillStyle = i % 2 ? "rgba(98,77,48,.045)" : "rgba(255,255,255,.22)";
    ctx.fillRect(x, y, 1, 2);
  }
  const gutter = ctx.createLinearGradient(0, 0, 100, 0);
  gutter.addColorStop(0, "rgba(57,40,24,.19)");
  gutter.addColorStop(0.35, "rgba(57,40,24,.035)");
  gutter.addColorStop(1, "rgba(57,40,24,0)");
  ctx.fillStyle = gutter;
  ctx.fillRect(0, 0, 100, H);
  return { canvas, ctx };
}
function upright(ctx: CanvasRenderingContext2D, direction: Orientation) {
  if (direction === "landscape") {
    ctx.translate(0, H);
    ctx.rotate(-Math.PI / 2);
    return { width: H, height: W };
  }
  return { width: W, height: H };
}
function text(
  ctx: CanvasRenderingContext2D,
  value: string,
  x: number,
  y: number,
  max: number,
  font: string,
) {
  ctx.font = font;
  let result = value;
  while (result.length > 1 && ctx.measureText(result).width > max)
    result = result.slice(0, -2) + "…";
  ctx.fillText(result, x, y);
}
export function pageUnderlay(
  work: myWork,
  direction: Orientation,
  index: number,
  reversed = false,
) {
  const { canvas, ctx } = paper(),
    { width, height } = upright(ctx, direction);
  // Images stay in the CSS3D layer. This is the printed paper underneath.
  ctx.fillStyle = "#4b493f";
  text(ctx, work.title, 70, height - 82, width - 180, "25px Georgia, serif");
  ctx.fillStyle = "#777063";
  ctx.font = "18px Arial";
  ctx.fillText(String(work.year || ""), 70, height - 46);
  ctx.textAlign = "right";
  ctx.fillText(String(index + 1).padStart(2, "0"), width - 65, height - 46);
  return canvasTexture(canvas);
}
function wrap(
  ctx: CanvasRenderingContext2D,
  value: string,
  x: number,
  y: number,
  max: number,
  lineHeight: number,
  maxLines: number,
  font: string,
) {
  ctx.font = font;
  const words = value.split(/\s+/);
  let row = "",
    lines = 0;
  for (let i = 0; i < words.length; i++) {
    const next = row ? row + " " + words[i] : words[i];
    if (ctx.measureText(next).width > max && row) {
      text(ctx, row, x, y + lines * lineHeight, max, font);
      lines++;
      row = words[i];
      if (lines === maxLines - 1) {
        text(
          ctx,
          words.slice(i).join(" "),
          x,
          y + lines * lineHeight,
          max,
          font,
        );
        return lines + 1;
      }
    } else row = next;
  }
  if (row) {
    text(ctx, row, x, y + lines * lineHeight, max, font);
    lines++;
  }
  return lines;
}
export function titleTexture(
  work: myWork | undefined,
  direction: Orientation,
  total: number,
  reversed = false,
) {
  const { canvas, ctx } = paper(),
    { width, height } = upright(ctx, direction),
    notes = studioNotes(work),
    margin = width * 0.12,
    available = width - margin * 2;
  ctx.fillStyle = "#777568";
  ctx.font = "18px Arial";
  ctx.fillText("F R O M   T H E   S T U D I O", margin, height * 0.12);
  ctx.textAlign = "right";
  ctx.fillText(notes.year, width - margin, height * 0.12);
  ctx.textAlign = "left";
  ctx.fillStyle = "#41463c";
  const titleLines = wrap(
    ctx,
    notes.title,
    margin,
    height * 0.24,
    available,
    76,
    3,
    "62px Georgia",
  );
  let y = height * 0.24 + (titleLines - 1) * 76 + height * 0.055;
  ctx.strokeStyle = "#b5aa92";
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(margin, y);
  ctx.lineTo(width - margin, y);
  ctx.stroke();
  y += height * 0.065;
  for (const [label, value] of notes.facts.slice(0, 3)) {
    ctx.fillStyle = "#8a8272";
    ctx.font = "16px Arial";
    ctx.fillText(label.toUpperCase().split("").join(" "), margin, y);
    ctx.fillStyle = "#4c5146";
    const lines = wrap(
      ctx,
      value,
      margin,
      y + 35,
      available,
      34,
      2,
      "34px Georgia",
    );
    y += Math.max(86, lines * 34 + 44);
  }
  if (notes.story && y < height * 0.72) {
    ctx.fillStyle = "#7c7568";
    y += 10;
    wrap(
      ctx,
      notes.story,
      margin,
      y,
      available,
      36,
      Math.min(5, Math.floor((height * 0.84 - y) / 42)),
      "italic 30px Georgia",
    );
  }
  ctx.strokeStyle = "#c3b79e";
  ctx.beginPath();
  ctx.moveTo(margin, height * 0.88);
  ctx.lineTo(margin + 80, height * 0.88);
  ctx.stroke();
  ctx.fillStyle = "#686e5d";
  ctx.font = "italic 30px Georgia";
  ctx.fillText("Ayush Karn", margin, height * 0.925);
  ctx.fillStyle = "#8b8476";
  ctx.font = "15px Arial";
  ctx.textAlign = "right";
  ctx.fillText(
    "THE ARTS DIARY · " + total + " WORKS",
    width - margin,
    height * 0.925,
  );
  return canvasTexture(canvas);
}
export function coverTexture(
  logo?: HTMLImageElement,
  side: "front" | "back" = "front",
) {
  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d")!;
  ctx.fillStyle = "#33443d";
  ctx.fillRect(0, 0, W, H);
  for (let x = 0; x < W; x += 3) {
    ctx.fillStyle = x % 2 ? "rgba(255,255,255,.018)" : "rgba(0,0,0,.045)";
    ctx.fillRect(x, 0, 1, H);
  }
  for (let y = 0; y < H; y += 3) {
    ctx.fillStyle = "rgba(230,225,200,.025)";
    ctx.fillRect(0, y, W, 1);
  }
  ctx.strokeStyle = "#bca77d";
  ctx.lineWidth = 2;
  ctx.strokeRect(65, 65, W - 130, H - 130);
  ctx.strokeStyle = "rgba(188,167,125,.35)";
  ctx.strokeRect(76, 76, W - 152, H - 152);
  ctx.fillStyle = "rgba(0,0,0,.2)";
  ctx.fillRect(side === "back" ? W - 26 : 0, 0, 26, H);
  ctx.fillStyle = "rgba(255,255,255,.04)";
  ctx.fillRect(side === "back" ? W - 38 : 34, 0, 4, H);
  if (side === "back") {
    ctx.textAlign = "center";
    ctx.fillStyle = "#dfd1af";
    if (logo) {
      ctx.save();
      ctx.beginPath();
      ctx.arc(W / 2, 720, 90, 0, Math.PI * 2);
      ctx.fill();
      ctx.clip();
      ctx.drawImage(logo, W / 2 - 90, 630, 180, 180);
      ctx.restore();
    }
    ctx.font = "42px Georgia";
    ctx.fillText("The Arts Diary", W / 2, 925);
    ctx.fillStyle = "#aab29d";
    ctx.font = "italic 25px Georgia";
    ctx.fillText("Every page, a moment remembered.", W / 2, 985);
    ctx.font = "18px Arial";
    ctx.fillText("A Y U S H   K A R N", W / 2, 1430);
    return canvasTexture(canvas);
  }
  if (logo) {
    ctx.save();
    ctx.beginPath();
    ctx.arc(W / 2, 465, 128, 0, Math.PI * 2);
    ctx.fillStyle = "#dfd1af";
    ctx.fill();
    ctx.clip();
    ctx.drawImage(logo, W / 2 - 128, 337, 256, 256);
    ctx.restore();
  }
  ctx.textAlign = "center";
  ctx.fillStyle = "#dfd1af";
  ctx.font = "58px Georgia";
  ctx.fillText("The Arts Diary", W / 2, 725);
  ctx.font = "22px Arial";
  ctx.fillText("A R T I S T ’ S   S K E T C H B O O K", W / 2, 800);
  ctx.beginPath();
  ctx.moveTo(480, 875);
  ctx.lineTo(720, 875);
  ctx.stroke();
  ctx.fillStyle = "#b9bca7";
  ctx.font = "italic 27px Georgia";
  ctx.fillText("A collection of moments, drawn by hand.", W / 2, 965);
  ctx.font = "18px Arial";
  ctx.fillText("V O L U M E   0 1", W / 2, 1430);
  return canvasTexture(canvas);
}

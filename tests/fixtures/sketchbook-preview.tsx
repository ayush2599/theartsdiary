import { PageTurnSound } from "../../src/components/Sketchbook/PageTurnSound";
import { SketchbookScene } from "../../src/components/Sketchbook/SketchbookScene";
const actualTurn = SketchbookScene.prototype.turn;
SketchbookScene.prototype.turn = function (...args) {
  (window as any).__book = this;
  return actualTurn.apply(this, args);
};
import React, { useState } from "react";
import { createRoot } from "react-dom/client";
import { Sketchbook } from "../../src/components/Sketchbook/Sketchbook";
import { myWork } from "../../src/interface/myWork";
import "../../src/styles/color_variable.css";
import "../../src/components/Works/Works.css";
const works = [
  {
    id: "portrait",
    title: "The beauty within",
    year: 2018,
    mediums: ["graphite"],
    size: "A3",
    description: "A study of light, quiet spaces and fine pencil marks.",
    imageLink: "/assets/wall_mockup_beautyWithin.jpg",
  },
  {
    id: "landscape",
    title: "A study in graphite",
    year: 2020,
    mediums: ["ballpoint-pen"],
    size: "A5",
    description: "Every line remembers a little moment.",
    imageLink: "/assets/thumb_works.jpg",
  },
  {
    id: "portrait2",
    title: "Another little moment",
    year: 2024,
    imageLink: "/assets/wall_mockup_beautyWithin.jpg",
  },
] as myWork[];
function Preview() {
  const [mounted, setMounted] = useState(true),
    [dark, setDark] = useState(false),
    [selected, setSelected] = useState("");
  return (
    <main
      data-theme={dark ? "dark" : "light"}
      style={{
        fontFamily: "Arial,sans-serif",
        padding: "24px",
        background: "var(--background-color)",
        color: "var(--text-color)",
        minHeight: "100vh",
      }}
    >
      <button onClick={() => setDark(!dark)}>Toggle theme</button>
      <button onClick={() => setMounted(!mounted)}>Toggle mount</button>
      <p role="note">{selected}</p>
      {mounted && (
        <Sketchbook
          works={works}
          onSelect={(w) => setSelected(w.title)}
          onGrid={() => setSelected("Grid selected")}
        />
      )}
    </main>
  );
}
createRoot(document.getElementById("root")!).render(<Preview />);

(window as any).__renderPaperSound = async () => {
  const Native = window.AudioContext;
  const offline = new OfflineAudioContext(1, Math.floor(24000 * 0.7), 24000);
  const proxy = new Proxy(offline, {
    get(target, property) {
      if (property === "state") return "running";
      if (property === "close") return () => Promise.resolve();
      const value = Reflect.get(target, property, target);
      return typeof value === "function" ? value.bind(target) : value;
    },
  });
  (window as any).AudioContext = function () {
    return proxy;
  };
  const player = new PageTurnSound();
  player.setEnabled(true);
  await player.unlock();
  player.play();
  (window as any).AudioContext = Native;
  const buffer = await offline.startRendering();
  player.dispose();
  return Array.from(buffer.getChannelData(0));
};

const actualBend = (SketchbookScene.prototype as any).bend;
(SketchbookScene.prototype as any).bend = function (progress: number) {
  const host = window as any;
  (host.__turnSamples ||= []).push(progress);
  return actualBend.call(this, progress);
};

const actualPose = (SketchbookScene.prototype as any).poseCoverFlip;
(SketchbookScene.prototype as any).poseCoverFlip = function (progress: number) {
  const host = window as any;
  (host.__coverSamples ||= []).push(progress);
  return actualPose.call(this, progress);
};

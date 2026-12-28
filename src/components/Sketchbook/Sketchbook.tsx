import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { myWork } from "../../interface/myWork";
import { SketchbookScene } from "./SketchbookScene";
import { PageTurnSound } from "./PageTurnSound";
import { studioNotes } from "./notes";
import { ReadingOrder, readingSequence } from "./bookMath";
import "./Sketchbook.css";

interface BookProps {
  works: myWork[];
  onSelect: (work: myWork) => void;
  onGrid: () => void;
  requestedOrder?: ReadingOrder;
  onOrderChange?: (order: ReadingOrder) => void;
}
const phaseText: Record<string, string> = {
  idle: "",
  "loading-image": "Preparing the artwork…",
  opening: "Opening the sketchbook…",
  rotating: "Rotating the sketchbook…",
  turning: "Turning the page…",
  closing: "Closing the sketchbook…",
  "flipping-book": "Turning the sketchbook over…",
};
export function Sketchbook({
  works,
  onSelect,
  onGrid,
  requestedOrder,
  onOrderChange,
}: BookProps) {
  const [order, setOrder] = useState<ReadingOrder>("oldest");
  const edition = useMemo(() => readingSequence(works, order), [works, order]);
  const reverse = order === "newest";
  const sound = useRef<PageTurnSound | null>(null);
  const [soundOn, setSoundOn] = useState(true),
    [landscape, setLandscape] = useState(false);
  useEffect(() => {
    const player = new PageTurnSound();
    sound.current = player;
    setSoundOn(player.isEnabled);
    return () => {
      player.dispose();
      sound.current = null;
    };
  }, []);
  const stageRef = useRef<HTMLDivElement>(null);
  const host = useRef<HTMLDivElement>(null),
    engine = useRef<SketchbookScene | null>(null),
    locked = useRef(false),
    alive = useRef(false),
    pointer = useRef<{ x: number; y: number } | null>(null),
    swiped = useRef(false),
    retryTarget = useRef(0);
  const [index, setIndex] = useState(-1),
    [phase, setPhase] = useState("idle"),
    [ready, setReady] = useState(false),
    [unavailable, setUnavailable] = useState(false),
    [error, setError] = useState(""),
    [attempt, setAttempt] = useState(0);
  const selected = index >= 0 ? edition[index] : null;
  useEffect(() => {
    alive.current = true;
    setReady(false);
    setUnavailable(false);
    setIndex(-1);
    setOrder("oldest");
    setLandscape(false);
    setError("");
    setPhase("idle");
    locked.current = false;
    try {
      engine.current = new SketchbookScene(host.current!, () => {
        if (alive.current) {
          setUnavailable(true);
          setReady(false);
        }
      });
      setReady(true);
    } catch {
      setUnavailable(true);
    }
    return () => {
      alive.current = false;
      engine.current?.dispose();
      engine.current = null;
    };
  }, [works, attempt]);
  useEffect(() => {
    if (unavailable) {
      engine.current?.dispose();
      engine.current = null;
    }
  }, [unavailable]);
  const turn = useCallback(
    async (target: number) => {
      if (
        !engine.current ||
        locked.current ||
        target < 0 ||
        target >= works.length ||
        target === index
      )
        return;
      void sound.current?.unlock();
      const controller = engine.current;
      const isCurrent = () => alive.current && engine.current === controller;
      locked.current = true;
      retryTarget.current = target;
      setError("");
      try {
        await controller.turn(
          edition[target],
          target,
          works.length,
          (value) => {
            if (isCurrent()) {
              setPhase(value);
              if (["opening", "turning", "closing"].includes(value))
                sound.current?.play();
            }
          },
        );
        if (isCurrent()) {
          setIndex(target);
          setLandscape(controller.orientation === "landscape");
          stageRef.current?.focus({ preventScroll: true });
          engine.current?.preload(edition[target + 1]);
          engine.current?.preload(edition[target - 1]);
        }
      } catch {
        if (isCurrent())
          setError(
            "This page could not load. Please retry, or continue browsing in the grid.",
          );
      } finally {
        if (isCurrent()) {
          locked.current = false;
          setPhase("idle");
        }
      }
    },
    [index, works.length, edition],
  );
  const changeOrder = useCallback(
    async (next: ReadingOrder, notify = true, gesture = true) => {
      if (!engine.current || !ready || locked.current || next === order) return;
      const controller = engine.current,
        isCurrent = () => alive.current && engine.current === controller;
      const sequence = readingSequence(works, next);
      locked.current = true;
      retryTarget.current = 0;
      setError("");
      setIndex(-1);
      setLandscape(false);
      setOrder(next);
      setPhase("flipping-book");
      if (gesture) void sound.current?.unlock();
      if (notify) onOrderChange?.(next);
      controller.preload(sequence[0]);
      const updatePhase = (value: string) => {
        if (isCurrent()) {
          setPhase(value);
          if (["opening", "turning", "closing"].includes(value))
            sound.current?.play();
        }
      };
      try {
        await controller.setReadingOrder(next === "newest", updatePhase);
        if (!isCurrent()) return;
        await controller.turn(sequence[0], 0, sequence.length, updatePhase);
        if (isCurrent()) {
          setIndex(0);
          setLandscape(controller.orientation === "landscape");
          controller.preload(sequence[1]);
          stageRef.current?.focus({ preventScroll: true });
        }
      } catch {
        if (isCurrent())
          setError(
            "This page could not load. Please retry, or continue browsing in the grid.",
          );
      } finally {
        if (isCurrent()) {
          locked.current = false;
          setPhase("idle");
        }
      }
    },
    [ready, order, works, onOrderChange],
  );
  useEffect(() => {
    if (
      requestedOrder &&
      requestedOrder !== order &&
      ready &&
      phase === "idle" &&
      !locked.current
    )
      void changeOrder(requestedOrder, false, false);
  }, [requestedOrder, order, ready, phase, changeOrder]);
  async function close() {
    if (!engine.current || locked.current) return;
    const controller = engine.current;
    locked.current = true;
    setError("");
    await controller.close((value) => {
      if (alive.current && engine.current === controller) {
        setPhase(value);
        if (value === "closing") sound.current?.play();
      }
    });
    if (alive.current && engine.current === controller) {
      setIndex(-1);
      setLandscape(false);
      setPhase("idle");
      locked.current = false;
    }
  }
  const busy = phase !== "idle";
  const notes = studioNotes(selected || undefined);
  function key(event: React.KeyboardEvent) {
    if (event.target instanceof HTMLButtonElement) return;
    if (
      [
        "ArrowLeft",
        "ArrowRight",
        "ArrowUp",
        "ArrowDown",
        "Home",
        "End",
      ].includes(event.key)
    ) {
      event.preventDefault();
      if (
        event.key === (reverse ? "ArrowLeft" : "ArrowRight") ||
        event.key === "ArrowUp"
      )
        void turn(index + 1);
      else if (
        event.key === (reverse ? "ArrowRight" : "ArrowLeft") ||
        event.key === "ArrowDown"
      ) {
        if (index === 0) void close();
        else void turn(index - 1);
      } else if (event.key === "Home") void close();
      else void turn(works.length - 1);
    }
  }
  return (
    <section
      className="sketchbook"
      data-reading-order={order}
      aria-label="Interactive artwork sketchbook"
    >
      <div className="sketchbook-heading">
        <div>
          <p className="gallery-eyebrow">The collected years</p>
          <h2>A little closer to the paper.</h2>
        </div>
        <div className="gallery-filters sketchbook-order-filters">
          <label
            className="sketchbook-order"
            htmlFor="sketchbook-reading-order"
          >
            <span className="gallery-filter-label">Read from</span>
            <select
              id="sketchbook-reading-order"
              aria-label="Sketchbook order"
              value={order}
              disabled={!ready || phase !== "idle" || unavailable}
              onChange={(event) =>
                void changeOrder(event.target.value as ReadingOrder)
              }
            >
              <option value="oldest">Oldest first</option>
              <option value="newest">Newest first</option>
            </select>
          </label>
        </div>
      </div>
      {unavailable ? (
        <div className="sketchbook-unavailable" role="status">
          <h3>The 3D sketchbook is unavailable on this device.</h3>
          <p>Your artwork is still available in the grid.</p>
          <div>
            <button onClick={() => setAttempt((n) => n + 1)}>Try again</button>
            <button onClick={onGrid}>Back to grid</button>
          </div>
        </div>
      ) : (
        <>
          <div
            className={"sketchbook-stage" + (index < 0 ? " is-closed" : "")}
            ref={stageRef}
            tabIndex={0}
            onKeyDown={key}
            aria-label={
              index < 0
                ? "Sketchbook cover. Open the sketchbook to begin."
                : `Sketchbook page ${index + 1} of ${works.length}: ${selected?.title}. Use arrow keys to turn pages.`
            }
            aria-busy={busy}
            data-phase={phase}
            onPointerDown={(event) => {
              pointer.current = { x: event.clientX, y: event.clientY };
              swiped.current = false;
            }}
            onPointerCancel={() => {
              pointer.current = null;
            }}
            onPointerUp={(event) => {
              const start = pointer.current;
              pointer.current = null;
              if (!start) return;
              const dx = event.clientX - start.x,
                dy = event.clientY - start.y;
              const travel = landscape ? dy : dx,
                cross = landscape ? dx : dy;
              if (
                Math.abs(travel) > 55 &&
                Math.abs(travel) > Math.abs(cross) * 1.4
              ) {
                swiped.current = true;
                if (landscape ? travel < 0 : reverse ? travel > 0 : travel < 0)
                  void turn(index + 1);
                else if (index === 0) void close();
                else void turn(index - 1);
              }
            }}
            onClick={(event) => {
              if (swiped.current || busy || index < 0) return;
              if (
                engine.current?.hitArtwork(event.clientX, event.clientY) &&
                selected
              )
                onSelect(selected);
            }}
          >
            <div className="sketchbook-canvas" ref={host} />
            {index < 0 && (
              <button
                className="sketchbook-open"
                disabled={!ready || busy}
                onClick={(event) => {
                  event.stopPropagation();
                  void turn(0);
                }}
                aria-label="Open the sketchbook"
              >
                <span>
                  {busy
                    ? "Opening…"
                    : reverse
                      ? "Open from the back"
                      : "Open the sketchbook"}{" "}
                  <span aria-hidden="true">↗</span>
                </span>
              </button>
            )}
            {index >= 0 && (
              <span className="sketchbook-stage-note" aria-hidden="true">
                {busy ? "" : "Click the artwork for a closer look"}
              </span>
            )}
          </div>
          <div className="sketchbook-status" role="status" aria-live="polite">
            {phase === "flipping-book"
              ? reverse
                ? "Turning to the back cover…"
                : "Turning to the front cover…"
              : phaseText[phase]}
          </div>
          {error && (
            <div className="sketchbook-error" role="alert">
              <p>{error}</p>
              <button onClick={() => void turn(retryTarget.current)}>
                Retry page
              </button>
              <button onClick={onGrid}>Back to grid</button>
            </div>
          )}
          <div className="sketchbook-footer">
            <div className="sketchbook-caption">
              {selected ? (
                <>
                  <p>
                    {selected.year} <span aria-hidden="true">/</span>{" "}
                    {String(index + 1).padStart(2, "0")} of{" "}
                    {String(works.length).padStart(2, "0")}
                  </p>
                  <button onClick={() => onSelect(selected)} disabled={busy}>
                    {selected.title} <span aria-hidden="true">↗</span>
                  </button>
                  <p className="sketchbook-mobile-facts">
                    {notes.facts
                      .filter(
                        ([label]) =>
                          label === "Medium" || label === "Dimensions",
                      )
                      .map(([, value]) => value)
                      .join(" · ")}
                  </p>
                </>
              ) : (
                <>
                  <p>
                    {reverse
                      ? "THE ARTS DIARY · BACK COVER"
                      : "THE ARTS DIARY · VOLUME 01"}
                  </p>
                  <h3>
                    {reverse
                      ? "Begin with the latest pages."
                      : "Every drawing has a beginning."}
                  </h3>
                </>
              )}
            </div>
            <div className="sketchbook-controls">
              <button
                aria-label="Previous sketchbook page"
                disabled={!ready || busy || index < 0}
                onClick={() =>
                  index === 0 ? void close() : void turn(index - 1)
                }
              >
                {landscape ? "↓" : reverse ? "→" : "←"}
              </button>
              <span aria-hidden="true">
                {index < 0
                  ? reverse
                    ? "Back cover"
                    : "Cover"
                  : `${index + 1} / ${works.length}`}
              </span>
              <button
                aria-label={
                  index < 0 ? "Open first artwork" : "Next sketchbook page"
                }
                disabled={!ready || busy || index >= works.length - 1}
                onClick={() => void turn(index + 1)}
              >
                {landscape ? "↑" : reverse ? "←" : "→"}
              </button>
            </div>
          </div>
          <div className="sketchbook-bottom">
            <button
              className="sketchbook-sound"
              aria-label={
                soundOn ? "Mute page-turn sound" : "Enable page-turn sound"
              }
              aria-pressed={soundOn}
              onClick={() => {
                const next = !soundOn;
                setSoundOn(next);
                sound.current?.setEnabled(next);
              }}
            >
              <svg viewBox="0 0 20 20" aria-hidden="true">
                <path d="M3 8h3l4-4v12l-4-4H3Z" />
                {soundOn ? (
                  <path d="M13 6q5 4 0 8m3-11q8 7 0 14" />
                ) : (
                  <path d="m13 7 5 6m0-6-5 6" />
                )}
              </svg>{" "}
              Sound {soundOn ? "on" : "off"}
            </button>
            <p>
              {index < 0
                ? "Open the cover to begin the collection."
                : landscape
                  ? "Swipe up for next · down to go back."
                  : reverse
                    ? "Swipe right for next · left to go back."
                    : "Swipe left for next · right to go back."}
            </p>
            {index >= 0 && (
              <button disabled={busy} onClick={() => void close()}>
                Close sketchbook
              </button>
            )}
          </div>
        </>
      )}
    </section>
  );
}

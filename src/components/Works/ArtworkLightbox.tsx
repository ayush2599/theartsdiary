import React, {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import { ArtworkPhoto } from "../../lib/artworkImages";
import {
  Point,
  Size,
  ZoomView,
  FIT_VIEW,
  MAX_IMAGE_ZOOM,
  fitImage,
  clampView,
  zoomAt,
  pinchView,
  distance,
  midpoint,
} from "../../lib/imageZoom";
import "./ArtworkLightbox.css";
interface Props {
  image: ArtworkPhoto;
  title: string;
  index: number;
  count: number;
  onClose: () => void;
  onPrevious?: () => void;
  onNext?: () => void;
}
export default function ArtworkLightbox({
  image,
  title,
  index,
  count,
  onClose,
  onPrevious,
  onNext,
}: Props) {
  const dialogRef = useRef<HTMLDialogElement>(null),
    canvasRef = useRef<HTMLDivElement>(null),
    closeRef = useRef<HTMLButtonElement>(null);
  const [view, setView] = useState<ZoomView>(FIT_VIEW),
    viewRef = useRef<ZoomView>(FIT_VIEW);
  const [natural, setNatural] = useState<Size>({
      width: image.imageWidth || 1,
      height: image.imageHeight || 1,
    }),
    naturalRef = useRef(natural);
  const [viewport, setViewport] = useState<Size>({ width: 0, height: 0 }),
    viewportRef = useRef(viewport),
    fittedRef = useRef<Size>({ width: 0, height: 0 });
  const [source, setSource] = useState(image.originalLink || image.imageLink),
    [loading, setLoading] = useState(true),
    [error, setError] = useState(false),
    [attempt, setAttempt] = useState(0),
    [dragging, setDragging] = useState(false);
  const points = useRef(new Map<number, Point>()),
    gesture = useRef<{
      view: ZoomView;
      center: Point;
      distance: number;
    } | null>(null),
    drag = useRef<{ view: ZoomView; point: Point } | null>(null);
  const update = useCallback((next: ZoomView) => {
    viewRef.current = next;
    setView(next);
  }, []);
  const measure = useCallback(() => {
    const rect = canvasRef.current?.getBoundingClientRect();
    if (!rect) return;
    const size = { width: rect.width, height: rect.height };
    viewportRef.current = size;
    fittedRef.current = fitImage(naturalRef.current, size);
    setViewport(size);
    update(clampView(viewRef.current, fittedRef.current, size));
  }, [update]);
  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    const previous =
      document.activeElement instanceof HTMLElement
        ? document.activeElement
        : null;
    dialog.showModal();
    closeRef.current?.focus();
    measure();
    return () => {
      dialog.close();
      if (previous?.isConnected) previous.focus();
    };
  }, [measure]);
  useEffect(() => {
    const node = canvasRef.current;
    if (!node) return;
    const observer =
      typeof ResizeObserver !== "undefined"
        ? new ResizeObserver(measure)
        : null;
    observer?.observe(node);
    window.addEventListener("resize", measure);
    return () => {
      observer?.disconnect();
      window.removeEventListener("resize", measure);
    };
  }, [measure]);
  useLayoutEffect(() => {
    const size = {
      width: image.imageWidth || 1,
      height: image.imageHeight || 1,
    };
    naturalRef.current = size;
    setNatural(size);
    setSource(image.originalLink || image.imageLink);
    setLoading(true);
    setError(false);
    points.current.clear();
    gesture.current = null;
    drag.current = null;
    setDragging(false);
    fittedRef.current = fitImage(size, viewportRef.current);
    update(FIT_VIEW);
  }, [
    image.id,
    image.imageLink,
    image.originalLink,
    image.imageWidth,
    image.imageHeight,
    update,
  ]);
  function localPoint(clientX: number, clientY: number): Point {
    const rect = canvasRef.current!.getBoundingClientRect();
    return {
      x: clientX - rect.left - rect.width / 2,
      y: clientY - rect.top - rect.height / 2,
    };
  }
  useEffect(() => {
    const node = canvasRef.current;
    if (!node) return;
    const wheel = (event: WheelEvent) => {
      event.preventDefault();
      const rect = node.getBoundingClientRect(),
        point = {
          x: event.clientX - rect.left - rect.width / 2,
          y: event.clientY - rect.top - rect.height / 2,
        };
      update(
        zoomAt(
          viewRef.current,
          viewRef.current.scale * Math.exp(-event.deltaY * 0.002),
          point,
          fittedRef.current,
          viewportRef.current,
        ),
      );
    };
    node.addEventListener("wheel", wheel, { passive: false });
    return () => node.removeEventListener("wheel", wheel);
  }, [update]);
  function beginGesture() {
    const active = Array.from(points.current.values());
    if (active.length >= 2) {
      gesture.current = {
        view: { ...viewRef.current },
        center: midpoint(active[0], active[1]),
        distance: distance(active[0], active[1]),
      };
      drag.current = null;
    } else if (active.length === 1) {
      gesture.current = null;
      drag.current = { view: { ...viewRef.current }, point: active[0] };
    } else {
      gesture.current = null;
      drag.current = null;
    }
  }
  function pointerDown(event: React.PointerEvent<HTMLDivElement>) {
    if (event.pointerType === "mouse" && event.button !== 0) return;
    event.preventDefault();
    event.currentTarget.setPointerCapture?.(event.pointerId);
    points.current.set(
      event.pointerId,
      localPoint(event.clientX, event.clientY),
    );
    setDragging(true);
    beginGesture();
  }
  function pointerMove(event: React.PointerEvent<HTMLDivElement>) {
    if (!points.current.has(event.pointerId)) return;
    points.current.set(
      event.pointerId,
      localPoint(event.clientX, event.clientY),
    );
    const active = Array.from(points.current.values());
    if (active.length >= 2 && gesture.current) {
      const start = gesture.current;
      update(
        pinchView(
          start.view,
          start.center,
          midpoint(active[0], active[1]),
          start.distance,
          distance(active[0], active[1]),
          fittedRef.current,
          viewportRef.current,
        ),
      );
    } else if (drag.current && active.length === 1) {
      const start = drag.current;
      update(
        clampView(
          {
            ...start.view,
            x: start.view.x + active[0].x - start.point.x,
            y: start.view.y + active[0].y - start.point.y,
          },
          fittedRef.current,
          viewportRef.current,
        ),
      );
    }
  }
  function pointerUp(event: React.PointerEvent<HTMLDivElement>) {
    points.current.delete(event.pointerId);
    if (event.currentTarget.hasPointerCapture?.(event.pointerId))
      event.currentTarget.releasePointerCapture(event.pointerId);
    setDragging(points.current.size > 0);
    beginGesture();
  }
  const changeZoom = (factor: number) =>
    update(
      zoomAt(
        viewRef.current,
        viewRef.current.scale * factor,
        { x: 0, y: 0 },
        fittedRef.current,
        viewportRef.current,
      ),
    );
  function keyboard(event: React.KeyboardEvent) {
    event.stopPropagation();
    if (event.altKey || event.ctrlKey || event.metaKey) return;
    if (
      [
        "+",
        "=",
        "-",
        "_",
        "0",
        "ArrowLeft",
        "ArrowRight",
        "ArrowUp",
        "ArrowDown",
      ].includes(event.key)
    ) {
      event.preventDefault();
      if (event.key === "+" || event.key === "=") changeZoom(1.5);
      else if (event.key === "-" || event.key === "_") changeZoom(1 / 1.5);
      else if (event.key === "0") update(FIT_VIEW);
      else if (viewRef.current.scale > 1) {
        const delta = {
          ArrowLeft: [80, 0],
          ArrowRight: [-80, 0],
          ArrowUp: [0, 80],
          ArrowDown: [0, -80],
        }[event.key]!;
        update(
          clampView(
            {
              ...viewRef.current,
              x: viewRef.current.x + delta[0],
              y: viewRef.current.y + delta[1],
            },
            fittedRef.current,
            viewportRef.current,
          ),
        );
      } else if (event.key === "ArrowLeft") onPrevious?.();
      else if (event.key === "ArrowRight") onNext?.();
    }
  }
  const fitted = fitImage(natural, viewport);
  return (
    <dialog
      ref={dialogRef}
      className="artwork-lightbox"
      aria-label={"Full-screen image: " + title}
      onKeyDown={keyboard}
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
    >
      <header className="artwork-lightbox-header">
        <div className="artwork-lightbox-title">
          <h2>{title}</h2>
          {count > 1 && (
            <p>
              Image {index + 1} of {count}
            </p>
          )}
        </div>
        <div className="artwork-lightbox-actions">
          {count > 1 && (
            <>
              <button
                type="button"
                aria-label="Previous full-screen image"
                onClick={onPrevious}
              >
                ←
              </button>
              <button
                type="button"
                aria-label="Next full-screen image"
                onClick={onNext}
              >
                →
              </button>
            </>
          )}
          <button
            type="button"
            ref={closeRef}
            aria-label="Close full-screen image"
            onClick={onClose}
          >
            ×
          </button>
        </div>
      </header>
      <div
        ref={canvasRef}
        className={
          "artwork-zoom-canvas" +
          (view.scale > 1 ? " is-zoomed" : "") +
          (dragging ? " is-dragging" : "")
        }
        onPointerDown={pointerDown}
        onPointerMove={pointerMove}
        onPointerUp={pointerUp}
        onPointerCancel={pointerUp}
        onDoubleClick={(event) =>
          update(
            viewRef.current.scale > 1
              ? FIT_VIEW
              : zoomAt(
                  viewRef.current,
                  2.5,
                  localPoint(event.clientX, event.clientY),
                  fittedRef.current,
                  viewportRef.current,
                ),
          )
        }
      >
        {!error && (
          <img
            key={source + ":" + attempt}
            className="artwork-zoom-image"
            src={source}
            alt={title + " — full-screen image " + (index + 1)}
            draggable={false}
            decoding="async"
            style={{
              width: fitted.width,
              height: fitted.height,
              transform:
                "translate(-50%, -50%) translate(" +
                view.x +
                "px, " +
                view.y +
                "px) scale(" +
                view.scale +
                ")",
            }}
            onLoad={(event) => {
              const node = event.currentTarget,
                size = { width: node.naturalWidth, height: node.naturalHeight };
              naturalRef.current = size;
              setNatural(size);
              setLoading(false);
              measure();
            }}
            onError={() => {
              if (source !== image.imageLink) {
                setSource(image.imageLink);
                setLoading(true);
              } else {
                setLoading(false);
                setError(true);
              }
            }}
          />
        )}
        {loading && !error && (
          <p className="artwork-lightbox-feedback" role="status">
            Loading image…
          </p>
        )}
        {error && (
          <div className="artwork-lightbox-feedback" role="status">
            Image unavailable.{" "}
            <button
              type="button"
              onClick={() => {
                setError(false);
                setLoading(true);
                setAttempt((value) => value + 1);
              }}
            >
              Retry image
            </button>
          </div>
        )}
      </div>
      <footer className="artwork-lightbox-footer">
        <div className="artwork-lightbox-zoom-controls">
          <button
            type="button"
            aria-label="Zoom out"
            disabled={view.scale <= 1}
            onClick={() => changeZoom(1 / 1.5)}
          >
            −
          </button>
          <output aria-label="Zoom level" aria-live="polite">
            {view.scale.toFixed(1)}×
          </output>
          <button
            type="button"
            aria-label="Zoom in"
            disabled={view.scale >= MAX_IMAGE_ZOOM}
            onClick={() => changeZoom(1.5)}
          >
            +
          </button>
          <button
            type="button"
            className="artwork-lightbox-fit"
            aria-label="Reset zoom to fit"
            onClick={() => update(FIT_VIEW)}
          >
            Fit
          </button>
        </div>
        <p>Pinch or scroll to zoom · Drag to move</p>
      </footer>
    </dialog>
  );
}

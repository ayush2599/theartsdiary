export interface Point {
  x: number;
  y: number;
}
export interface Size {
  width: number;
  height: number;
}
export interface ZoomView extends Point {
  scale: number;
}
export const FIT_VIEW: ZoomView = { scale: 1, x: 0, y: 0 };
export const MAX_IMAGE_ZOOM = 8;
export const distance = (a: Point, b: Point) =>
  Math.hypot(a.x - b.x, a.y - b.y);
export const midpoint = (a: Point, b: Point): Point => ({
  x: (a.x + b.x) / 2,
  y: (a.y + b.y) / 2,
});
export function fitImage(natural: Size, viewport: Size): Size {
  if (!natural.width || !natural.height || !viewport.width || !viewport.height)
    return { width: 0, height: 0 };
  const factor = Math.min(
    Math.max(1, viewport.width - 24) / natural.width,
    Math.max(1, viewport.height - 24) / natural.height,
  );
  return { width: natural.width * factor, height: natural.height * factor };
}
export function clampView(
  view: ZoomView,
  image: Size,
  viewport: Size,
): ZoomView {
  const scale = Math.min(
      MAX_IMAGE_ZOOM,
      Math.max(1, Number.isFinite(view.scale) ? view.scale : 1),
    ),
    limitX = Math.max(0, (image.width * scale - viewport.width) / 2),
    limitY = Math.max(0, (image.height * scale - viewport.height) / 2);
  return {
    scale,
    x: Math.max(
      -limitX,
      Math.min(limitX, Number.isFinite(view.x) ? view.x : 0),
    ),
    y: Math.max(
      -limitY,
      Math.min(limitY, Number.isFinite(view.y) ? view.y : 0),
    ),
  };
}
export function zoomAt(
  view: ZoomView,
  scale: number,
  point: Point,
  image: Size,
  viewport: Size,
): ZoomView {
  const target = Math.min(MAX_IMAGE_ZOOM, Math.max(1, scale)),
    ratio = target / view.scale;
  return clampView(
    {
      scale: target,
      x: point.x - (point.x - view.x) * ratio,
      y: point.y - (point.y - view.y) * ratio,
    },
    image,
    viewport,
  );
}
export function pinchView(
  start: ZoomView,
  startCenter: Point,
  currentCenter: Point,
  startDistance: number,
  currentDistance: number,
  image: Size,
  viewport: Size,
): ZoomView {
  if (startDistance < 1) return start;
  const scale = Math.min(
      MAX_IMAGE_ZOOM,
      Math.max(1, (start.scale * currentDistance) / startDistance),
    ),
    ratio = scale / start.scale;
  return clampView(
    {
      scale,
      x: currentCenter.x - (startCenter.x - start.x) * ratio,
      y: currentCenter.y - (startCenter.y - start.y) * ratio,
    },
    image,
    viewport,
  );
}

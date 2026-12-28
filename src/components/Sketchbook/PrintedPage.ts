import * as THREE from "three";
import { CSS3DObject } from "three/examples/jsm/renderers/CSS3DRenderer.js";
import { myWork } from "../../interface/myWork";
import { contain, leafPoint, Orientation } from "./bookMath";

const PIXELS = 1200,
  HEIGHT = 1640,
  SEGMENTS = 32;
/** DOM print is intentional: existing Firebase images need no CORS changes to
 * remain readable. CSS3D and WebGL share the exact camera and page geometry. */
export class PrintedPage {
  readonly group = new THREE.Group();
  private objects: CSS3DObject[] = [];
  private faces: { notes: HTMLElement; art: HTMLElement }[] = [];
  private notesVisible: boolean | undefined;
  constructor(
    work: myWork,
    image: HTMLImageElement,
    direction: Orientation,
    index: number,
    curved = false,
    reversed = false,
    frontNotes?: HTMLCanvasElement,
  ) {
    const page = document.createElement("div");
    page.className = "sketchbook-print" + (reversed ? " is-reverse" : "");
    page.style.width = PIXELS + "px";
    page.style.height = HEIGHT + "px";
    const content = document.createElement("div");
    content.className = "sketchbook-print-content";
    const landscape = direction === "landscape";
    content.style.width = (landscape ? HEIGHT : PIXELS) + "px";
    content.style.height = (landscape ? PIXELS : HEIGHT) + "px";
    content.style.transform = `translate(-50%,-50%) rotate(${landscape ? -90 : 0}deg)`;
    const frame = document.createElement("div");
    frame.className = "sketchbook-print-image";
    const photo = image.cloneNode() as HTMLImageElement;
    photo.alt = "";
    photo.draggable = false;
    const fit = contain(
      image.naturalWidth,
      image.naturalHeight,
      (landscape ? HEIGHT : PIXELS) - 140,
      (landscape ? PIXELS : HEIGHT) - 200,
    );
    photo.style.width = fit.width + "px";
    photo.style.height = fit.height + "px";
    const feather = document.createElement("div");
    feather.className = "sketchbook-print-feather";
    feather.style.width = fit.width + "px";
    feather.style.height = fit.height + "px";
    feather.appendChild(photo);
    frame.appendChild(feather);
    content.appendChild(frame);
    const title = document.createElement("p");
    title.className = "sketchbook-print-title";
    title.textContent = work.title;
    const year = document.createElement("p");
    year.className = "sketchbook-print-year";
    year.textContent = String(work.year || "");
    const number = document.createElement("p");
    number.className = "sketchbook-print-number";
    number.textContent = String(index + 1).padStart(2, "0");
    content.append(title, year, number);
    page.appendChild(content);
    if (!curved) {
      const object = new CSS3DObject(page);
      object.scale.set(
        ((reversed ? -1 : 1) * 3) / PIXELS,
        3 / PIXELS,
        3 / PIXELS,
      );
      object.position.set(1.5, 0, 0.083);
      this.group.add(object);
      this.objects.push(object);
    } else {
      let notesPage: HTMLElement | undefined;
      if (frontNotes) {
        notesPage = document.createElement("div");
        notesPage.className = "sketchbook-print";
        notesPage.style.width = PIXELS + "px";
        notesPage.style.height = HEIGHT + "px";
        const image = document.createElement("img");
        image.src = frontNotes.toDataURL("image/png");
        image.alt = "";
        image.style.width = PIXELS + "px";
        image.style.height = HEIGHT + "px";
        image.style.maxWidth = "none";
        notesPage.appendChild(image);
      }
      for (let n = 0; n < SEGMENTS; n++) {
        const strip = document.createElement("div");
        strip.className = "sketchbook-print-strip";
        strip.style.width = PIXELS / SEGMENTS + 0.8 + "px";
        strip.style.height = HEIGHT + "px";
        const copy = page.cloneNode(true) as HTMLDivElement;
        copy.style.position = "absolute";
        copy.style.left = -((n * PIXELS) / SEGMENTS) + "px";
        if (notesPage) {
          const art = document.createElement("div"),
            notes = document.createElement("div");
          art.className = notes.className = "sketchbook-print-face";
          art.appendChild(copy);
          const note = notesPage.cloneNode(true) as HTMLDivElement;
          note.style.position = "absolute";
          note.style.left = -(((SEGMENTS - 1 - n) * PIXELS) / SEGMENTS) + "px";
          notes.appendChild(note);
          strip.append(notes, art);
          this.faces.push({ notes, art });
        } else {
          copy.style.left =
            -(((reversed ? SEGMENTS - 1 - n : n) * PIXELS) / SEGMENTS) + "px";
          strip.appendChild(copy);
        }
        const object = new CSS3DObject(strip);
        object.scale.set(
          ((reversed ? -1 : 1) * 3) / PIXELS,
          3 / PIXELS,
          3 / PIXELS,
        );
        this.group.add(object);
        this.objects.push(object);
      }
    }
  }
  opacity(amount: number) {
    this.objects.forEach((object) => {
      object.element.style.opacity = String(Math.max(0, Math.min(1, amount)));
    });
  }

  reveal(covered: number) {
    this.objects.forEach((object) => {
      object.element.style.clipPath =
        covered > 0 ? `inset(0 0 0 ${Math.min(100, covered * 100)}%)` : "none";
    });
  }
  bend(progress: number) {
    const showNotes = progress < 0.5;
    if (this.faces.length && showNotes !== this.notesVisible) {
      this.faces.forEach((face) => {
        face.notes.style.display = showNotes ? "block" : "none";
        face.art.style.display = showNotes ? "none" : "block";
      });
      this.notesVisible = showNotes;
    }
    this.objects.forEach((object, n) => {
      const u = (n + 0.5) / SEGMENTS,
        p = leafPoint(u, 0.5, progress),
        a = leafPoint(u - 0.0001, 0.5, progress),
        b = leafPoint(u + 0.0001, 0.5, progress);
      if (this.faces.length)
        object.scale.x = ((showNotes ? -1 : 1) * 3) / PIXELS;
      object.position.set(p.x, p.y, p.z + 0.004);
      object.rotation.y = -Math.atan2(b.z - a.z, b.x - a.x);
    });
  }
  dispose() {
    this.group.removeFromParent();
    this.objects.forEach((object) => object.element.remove());
    this.objects = [];
    this.faces = [];
  }
}

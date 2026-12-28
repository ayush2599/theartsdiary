import * as THREE from "three";
import { CSS3DRenderer } from "three/examples/jsm/renderers/CSS3DRenderer.js";
import { PaperStack, paperBalance } from "./PaperStack";
import { PrintedPage } from "./PrintedPage";
import { myWork } from "../../interface/myWork";
import { getArtworkImage } from "../../lib/artworkImages";
import { pageUnderlay, coverTexture, titleTexture } from "./textures";
import { ease, leafPoint, orientation, Orientation } from "./bookMath";

type Phase =
  | "loading-image"
  | "rotating"
  | "turning"
  | "opening"
  | "closing"
  | "flipping-book";
const WIDTH = 3,
  HEIGHT = 4.1;
export class SketchbookScene {
  private renderer: THREE.WebGLRenderer;
  private scene = new THREE.Scene();
  private printScene = new THREE.Scene();
  private printBook = new THREE.Group();
  private printRenderer = new CSS3DRenderer();
  private rightPrint: PrintedPage | null = null;
  private turningPrint: PrintedPage | null = null;
  private camera = new THREE.OrthographicCamera(-5, 5, 4, -4, 0.1, 50);
  private display = new THREE.Group();
  private printDisplay = new THREE.Group();
  private book = new THREE.Group();
  private reversed = false;
  private flipProgress = 0;
  private flipCount = 0;
  private logo: HTMLImageElement | undefined;
  private physicalBack: THREE.Mesh<
    THREE.PlaneGeometry,
    THREE.MeshBasicMaterial
  >;
  private cover = new THREE.Group();
  private left: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>;
  private right: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>;
  private leaf: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>;
  private back: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>;
  private coverFace: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>;
  private leftStack = new THREE.Group();
  private leftPaper = new PaperStack(-1);
  private rightPaper = new PaperStack(1);
  private rightBoard: THREE.Mesh;
  private leftBoard: THREE.Mesh;
  private textures = new Set<THREE.Texture>();
  private imageCache = new Map<string, Promise<HTMLImageElement>>();
  private imageCancels = new Set<() => void>();
  private observer: ResizeObserver;
  private frame = 0;
  private disposed = false;
  private stopAnimation: (() => void) | null = null;
  private angle = 0;
  private opening = 0;
  private current = -1;
  private turnProgress = 0;
  private activeImage: HTMLImageElement | null = null;
  private activeOrientation: Orientation = "portrait";
  private activeWork: myWork | undefined;
  private total = 0;
  private width = 1;
  private height = 1;
  private onLost: (event: Event) => void;

  constructor(
    private host: HTMLDivElement,
    onUnavailable: () => void,
  ) {
    this.renderer = new THREE.WebGLRenderer({
      antialias: true,
      alpha: true,
      powerPreference: "low-power",
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.domElement.setAttribute("aria-hidden", "true");
    this.host.appendChild(this.renderer.domElement);
    this.printRenderer.domElement.className = "sketchbook-print-layer";
    this.printRenderer.domElement.setAttribute("aria-hidden", "true");
    this.host.appendChild(this.printRenderer.domElement);
    this.printScene.add(this.printDisplay);
    this.printDisplay.add(this.printBook);
    this.onLost = (event) => {
      event.preventDefault();
      if (!this.disposed) onUnavailable();
    };
    this.renderer.domElement.addEventListener("webglcontextlost", this.onLost);
    this.camera.position.set(0, -0.65, 12);
    this.camera.lookAt(0, 0, 0);
    this.scene.add(new THREE.AmbientLight(0xffffff, 2));
    const light = new THREE.DirectionalLight(0xfff3d9, 3);
    light.position.set(-3, 5, 9);
    light.castShadow = true;
    light.shadow.mapSize.set(1024, 1024);
    light.shadow.camera.left = -7;
    light.shadow.camera.right = 7;
    light.shadow.camera.top = 7;
    light.shadow.camera.bottom = -7;
    light.shadow.normalBias = 0.015;
    light.shadow.bias = -0.0002;
    light.shadow.radius = 4;
    this.scene.add(light);
    const floor = new THREE.Mesh(
      new THREE.PlaneGeometry(40, 40),
      new THREE.ShadowMaterial({ opacity: 0.19 }),
    );
    floor.position.z = -0.39;
    floor.receiveShadow = true;
    this.scene.add(floor);
    this.scene.add(this.display);
    this.display.position.x = 1.5;
    this.display.add(this.book);
    this.book.position.x = -1.5;
    this.book.rotation.x = -0.075;
    const board = new THREE.MeshStandardMaterial({
      color: 0x33443d,
      roughness: 0.96,
    });
    const box = (
      w: number,
      h: number,
      d: number,
      x: number,
      z: number,
      mat: THREE.Material,
      parent: THREE.Group,
    ) => {
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
      mesh.position.set(x, 0, z);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      parent.add(mesh);
      return mesh;
    };
    this.rightBoard = box(3.13, 4.24, 0.09, 1.5, -0.25, board, this.book);
    this.physicalBack = new THREE.Mesh(
      new THREE.PlaneGeometry(3.13, 4.24),
      new THREE.MeshBasicMaterial({
        side: THREE.BackSide,
        map: this.track(coverTexture(undefined, "back"), true),
      }),
    );
    this.physicalBack.position.z = -0.046;
    this.rightBoard.add(this.physicalBack);
    this.book.add(this.rightPaper.group, this.leftStack);
    this.leftBoard = box(3.13, 4.24, 0.075, -1.5, -0.25, board, this.leftStack);
    this.leftStack.add(this.leftPaper.group);
    this.balancePaper(0.04);
    this.leftStack.visible = false;
    const plane = (left = false) =>
      new THREE.PlaneGeometry(WIDTH, HEIGHT, 64, 12).translate(
        left ? -WIDTH / 2 : WIDTH / 2,
        0,
        0,
      );
    const basic = () => new THREE.MeshBasicMaterial({ color: 0xffffff });
    this.left = new THREE.Mesh(plane(true), basic());
    this.left.position.z = 0.04;
    this.left.visible = false;
    this.right = new THREE.Mesh(plane(), basic());
    this.right.position.z = 0.064;
    this.leaf = new THREE.Mesh(plane(), basic());
    this.leaf.visible = false;
    this.leaf.castShadow = true;
    const backGeometry = plane();
    const uv = backGeometry.getAttribute("uv");
    for (let n = 0; n < uv.count; n++) uv.setX(n, 1 - uv.getX(n));
    this.back = new THREE.Mesh(
      backGeometry,
      new THREE.MeshBasicMaterial({ side: THREE.BackSide }),
    );
    this.back.visible = false;
    this.back.castShadow = true;
    this.book.add(this.left, this.right, this.leaf, this.back);
    this.cover.position.z = 0.18;
    box(3.13, 4.24, 0.09, 1.5, 0, board, this.cover);
    this.coverFace = new THREE.Mesh(
      new THREE.PlaneGeometry(3.13, 4.24).translate(1.5, 0, 0),
      basic(),
    );
    this.coverFace.position.z = 0.046;
    this.coverFace.material.map = this.track(coverTexture());
    this.cover.add(this.coverFace);
    this.book.add(this.cover);
    // Narrow cloth spine and ribbon bookmark are real geometry.
    box(0.075, 4.25, 0.42, -0.035, -0.06, board, this.book);
    const ribbon = new THREE.Mesh(
      new THREE.PlaneGeometry(0.12, 0.6),
      new THREE.MeshBasicMaterial({ color: 0x9b644d, side: THREE.DoubleSide }),
    );
    ribbon.position.set(2.6, -2.24, -0.15);
    this.book.add(ribbon);
    this.right.material.map = this.track(
      titleTexture(undefined, "portrait", 0),
    );
    this.left.material.map = this.track(titleTexture(undefined, "portrait", 0));
    this.observer = new ResizeObserver(() => this.resize());
    this.observer.observe(host);
    this.resize();
    this.loadImage("/assets/logo.png")
      .then((logo) => {
        if (this.disposed) return;
        this.logo = logo;
        this.coverFace.material.map = this.track(
          coverTexture(logo, this.reversed ? "back" : "front"),
        );
        this.physicalBack.material.map = this.track(
          coverTexture(logo, this.reversed ? "front" : "back"),
          !this.reversed,
        );
        this.collect();
        this.render();
      })
      .catch(() => {});
  }
  private balancePaper(value: number) {
    this.leftPaper.layout(value);
    this.rightPaper.layout(1 - value);
    this.rightBoard.position.z =
      0.054 - this.rightPaper.group.userData.depth - 0.045;
    this.leftBoard.position.z =
      0.031 - this.leftPaper.group.userData.depth - 0.0375;
  }
  private track(texture: THREE.Texture, mirror = this.reversed) {
    if (mirror) {
      texture.repeat.x = -1;
      texture.offset.x = 1;
    }
    this.textures.add(texture);
    return texture;
  }
  private collect() {
    const used = new Set<THREE.Texture>();
    this.scene.traverse((object) => {
      const material = (object as THREE.Mesh).material;
      if (material) {
        (Array.isArray(material) ? material : [material]).forEach((m) => {
          const map = (m as THREE.MeshBasicMaterial).map;
          if (map) used.add(map);
        });
      }
    });
    this.textures.forEach((texture) => {
      if (!used.has(texture)) {
        texture.dispose();
        this.textures.delete(texture);
      }
    });
  }
  private loadImage(url: string): Promise<HTMLImageElement> {
    const existing = this.imageCache.get(url);
    if (existing) {
      this.imageCache.delete(url);
      this.imageCache.set(url, existing);
      return existing;
    }
    const task = new Promise<HTMLImageElement>((resolve, reject) => {
      const image = new Image();

      image.decoding = "async";
      let finished = false;
      const end = (error?: Error) => {
        if (finished) return;
        finished = true;
        clearTimeout(timer);
        this.imageCancels.delete(cancel);
        image.onload = null;
        image.onerror = null;
        if (error) {
          image.src = "";
          reject(error);
        } else resolve(image);
      };
      const cancel = () => end(new Error("Image loading cancelled."));
      const timer = window.setTimeout(
        () => end(new Error("The artwork image took too long to load.")),
        20000,
      );
      this.imageCancels.add(cancel);
      image.onload = () => end();
      image.onerror = () =>
        end(new Error("Could not load this artwork image."));
      image.src = url;
    });
    this.imageCache.set(url, task);
    task.catch(() => {
      if (this.imageCache.get(url) === task) this.imageCache.delete(url);
    });
    while (this.imageCache.size > 5)
      this.imageCache.delete(this.imageCache.keys().next().value!);
    return task;
  }
  private async photo(work: myWork) {
    const image = getArtworkImage(work);
    try {
      return await this.loadImage(image.imageLink);
    } catch (error) {
      if (this.disposed) throw error;
      if (image.thumbLink && image.thumbLink !== image.imageLink)
        return this.loadImage(image.thumbLink);
      throw error;
    }
  }
  preload(work?: myWork) {
    if (work && !this.disposed) void this.photo(work).catch(() => {});
  }
  private render() {
    if (!this.disposed) {
      this.left.visible = this.width >= 650 && this.opening > 0.01;
      this.leftStack.visible =
        this.opening > 0.01 && (this.reversed || this.width >= 650);
      this.right.visible = !this.reversed || this.opening > 0.01;
      const bindingSideVisible =
        !this.reversed || this.width >= 650 || this.opening <= 0.01;
      this.rightBoard.visible = bindingSideVisible;
      this.rightPaper.group.visible = bindingSideVisible;
      this.renderer.render(this.scene, this.camera);
      this.printDisplay.position.copy(this.display.position);
      this.printDisplay.rotation.copy(this.display.rotation);
      this.printBook.position.copy(this.book.position);
      this.printBook.scale.copy(this.book.scale);
      this.printBook.rotation.copy(this.book.rotation);
      this.printRenderer.render(this.printScene, this.camera);
    }
  }
  private frameCamera() {
    const compact = this.width < 650;
    const sin = Math.abs(Math.sin(this.angle)),
      cos = Math.abs(Math.cos(this.angle));
    const closed = 1 - this.opening;
    const focus = compact ? 1 : closed;
    const spine = this.reversed ? 3 : 0;
    const offset = this.reversed
      ? compact
        ? -1.5 + 3 * ease(Math.min(1, this.opening / 0.65))
        : -1.5 * closed
      : 1.5 * focus;
    const centerX = spine + offset * Math.cos(this.angle),
      centerY = offset * Math.sin(this.angle);
    const spanX = (compact ? 3.55 : 6.55) * this.opening + 3.65 * closed;
    const spanY = 4.65;
    const x = spanX * cos + spanY * sin,
      y = spanY * cos + spanX * sin;
    const aspect = this.width / this.height,
      viewH = Math.max(y, x / aspect) * 1.07;
    this.camera.left = (-viewH * aspect) / 2;
    this.camera.right = (viewH * aspect) / 2;
    this.camera.top = viewH / 2;
    this.camera.bottom = -viewH / 2;
    this.camera.position.set(
      centerX,
      centerY - 1.1,
      12 + this.display.position.z,
    );
    this.camera.lookAt(centerX, centerY, this.display.position.z);
    this.camera.updateProjectionMatrix();
    this.book.rotation.x = this.reversed ? 0.075 : -0.075;
    this.book.rotation.z = this.angle + (this.reversed ? 0.012 : -0.012);
  }
  private resize() {
    if (this.disposed) return;
    this.width = this.host.clientWidth || 1;
    this.height = this.host.clientHeight || 1;
    this.renderer.setSize(this.width, this.height);
    this.printRenderer.setSize(this.width, this.height);
    this.frameCamera();
    this.render();
  }
  private animate(duration: number, draw: (t: number) => void): Promise<void> {
    if (this.disposed) return Promise.resolve();
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      draw(1);
      this.frameCamera();
      this.render();
      return Promise.resolve();
    }
    return new Promise((resolve) => {
      let start: number | null = null;
      let warmed = false;
      draw(0);
      this.frameCamera();
      this.render();
      this.stopAnimation = resolve;
      const tick = (now: number) => {
        if (this.disposed) {
          resolve();
          return;
        }
        if (!warmed) {
          warmed = true;
          this.frame = requestAnimationFrame(tick);
          return;
        }
        if (start === null) start = now;
        const t = Math.min(1, (now - start) / duration);
        draw(ease(t));
        this.frameCamera();
        this.render();
        if (t < 1) this.frame = requestAnimationFrame(tick);
        else {
          this.stopAnimation = null;
          resolve();
        }
      };
      this.frame = requestAnimationFrame(tick);
    });
  }
  private bend(progress: number) {
    this.turnProgress = progress;
    this.turningPrint?.bend(progress);
    [this.leaf, this.back].forEach((mesh) => {
      const positions = mesh.geometry.getAttribute("position");
      const uv = mesh.geometry.getAttribute("uv");
      for (let n = 0; n < positions.count; n++) {
        const u = mesh === this.back ? 1 - uv.getX(n) : uv.getX(n),
          point = leafPoint(u, uv.getY(n), progress);
        positions.setXYZ(n, point.x, point.y, point.z);
      }
      positions.needsUpdate = true;
      mesh.geometry.computeVertexNormals();
    });
  }
  private poseCoverFlip(progress: number) {
    this.flipProgress = progress;
    this.display.rotation.y = Math.PI * progress;
    this.display.position.z = Math.sin(Math.PI * progress) * 1.9;
  }
  async setReadingOrder(reversed: boolean, onPhase: (phase: Phase) => void) {
    if (this.reversed === reversed || this.disposed) return;
    if (this.current >= 0) await this.close(onPhase);
    if (this.disposed) return;
    this.physicalBack.material.map = this.track(
      coverTexture(this.logo, this.reversed ? "front" : "back"),
      !this.reversed,
    );
    onPhase("flipping-book");
    await this.animate(1200, (t) => this.poseCoverFlip(t));
    if (this.disposed) return;
    this.reversed = reversed;
    this.flipCount++;
    this.display.rotation.y = 0;
    this.display.position.z = 0;
    this.book.position.x = reversed ? 1.5 : -1.5;
    this.book.scale.x = reversed ? -1 : 1;
    this.right.position.set(reversed ? -3 : 0, 0, reversed ? 0.04 : 0.064);
    this.left.position.set(reversed ? 3 : 0, 0, reversed ? 0.064 : 0.04);
    this.coverFace.material.map = this.track(
      coverTexture(this.logo, reversed ? "back" : "front"),
    );
    this.balancePaper(0.04);
    this.host.dataset.readingDirection = reversed ? "reverse" : "forward";
    this.host.dataset.coverSide = reversed ? "back" : "front";
    this.host.dataset.page = reversed ? "back-cover" : "cover";
    this.collect();
    this.frameCamera();
    this.render();
  }
  async turn(
    work: myWork,
    index: number,
    total: number,
    onPhase: (phase: Phase) => void,
  ) {
    onPhase("loading-image");
    const image = await this.photo(work);
    if (this.disposed) return;
    const direction = orientation(image.naturalWidth, image.naturalHeight),
      target = direction === "landscape" ? -Math.PI / 2 : 0;
    this.host.dataset.orientation = direction;
    const printedIndex = this.reversed ? total - 1 - index : index;
    const texture = this.track(pageUnderlay(work, direction, printedIndex));
    if (Math.abs(target - this.angle) > 0.01) {
      onPhase("rotating");
      const from = this.angle;
      await this.animate(650, (t) => {
        this.angle = from + (target - from) * t;
      });
    }
    if (this.disposed) {
      texture.dispose();
      return;
    }
    const oldBalance = paperBalance(this.current, this.total || total),
      newBalance = paperBalance(index, total);
    const updatePaper = (t: number) => {
      const balance = oldBalance + (newBalance - oldBalance) * t;
      this.balancePaper(balance);
    };
    const nextPrint = new PrintedPage(
      work,
      image,
      direction,
      printedIndex,
      false,
      this.reversed,
    );
    if (this.reversed) nextPrint.group.position.set(-3, 0, -0.024);
    if (this.current < 0) {
      this.rightPrint?.dispose();
      this.rightPrint = nextPrint;
      this.rightPrint.group.visible = true;
      if (this.reversed) {
        this.rightPrint.reveal(0);
        this.rightPrint.opacity(0);
      } else this.rightPrint.reveal(1);
      this.printBook.add(this.rightPrint.group);
      this.right.material.map = texture;
      this.left.material.map = this.track(titleTexture(work, direction, total));
      onPhase("opening");
      this.left.visible = true;
      this.leftStack.visible = true;
      await this.animate(1100, (t) => {
        this.cover.rotation.y = -Math.PI * t;
        this.opening = t;
        updatePaper(t);
        if (this.rightPrint) {
          if (this.reversed) this.rightPrint.opacity((t - 0.72) / 0.28);
          else this.rightPrint.reveal(Math.max(0, Math.cos(Math.PI * t)));
        }
      });
      this.cover.visible = false;
    } else if (this.reversed) {
      const advance = index > this.current;
      const oldNotes = this.left.material.map!,
        oldArtwork = this.right.material.map!;
      const notes = this.track(titleTexture(work, direction, total));
      const movingWork = advance ? work : this.activeWork!,
        movingImage = advance ? image : this.activeImage!;
      const movingOrientation = advance ? direction : this.activeOrientation;
      const movingIndex = advance
        ? printedIndex
        : this.total - 1 - this.current;
      this.turningPrint = new PrintedPage(
        movingWork,
        movingImage,
        movingOrientation,
        movingIndex,
        true,
        true,
        (advance ? oldNotes : notes).image as HTMLCanvasElement,
      );
      this.printBook.add(this.turningPrint.group);
      this.leaf.material.map = advance ? oldNotes : notes;
      this.back.material.map = advance ? texture : oldArtwork;
      this.leaf.visible = true;
      this.back.visible = true;
      if (advance) this.left.material.map = notes;
      else {
        this.rightPrint?.dispose();
        this.rightPrint = nextPrint;
        this.printBook.add(nextPrint.group);
        this.right.material.map = texture;
      }
      this.bend(advance ? 0 : 1);
      onPhase("turning");
      await this.animate(950, (t) => {
        this.bend(advance ? t : 1 - t);
        updatePaper(t);
      });
      this.turningPrint.dispose();
      this.turningPrint = null;
      if (advance) {
        this.rightPrint?.dispose();
        this.rightPrint = nextPrint;
        this.printBook.add(nextPrint.group);
      }
      this.right.material.map = texture;
      this.left.material.map = notes;
      this.leaf.visible = false;
      this.back.visible = false;
      this.leaf.material.map = null;
      this.back.material.map = null;
    } else {
      const forward = index > this.current;
      const outgoing = this.right.material.map;
      const outgoingWork = this.activeWork!;
      const outgoingImage = this.activeImage!;
      if (this.disposed) {
        nextPrint.dispose();
        return;
      }
      this.turningPrint = new PrintedPage(
        forward ? outgoingWork : work,
        forward ? outgoingImage : image,
        forward ? this.activeOrientation : direction,
        forward
          ? this.reversed
            ? this.total - 1 - this.current
            : this.current
          : printedIndex,
        true,
        this.reversed,
      );
      this.printBook.add(this.turningPrint.group);
      if (forward) {
        this.rightPrint?.dispose();
        this.rightPrint = nextPrint;
        this.printBook.add(nextPrint.group);
      }
      this.leaf.material.map = forward ? outgoing : texture;
      this.back.material.map = forward ? outgoing : texture;
      this.leaf.visible = true;
      this.back.visible = true;
      this.right.material.map = forward ? texture : outgoing;
      if (!forward)
        this.left.material.map = this.track(
          titleTexture(work, direction, total),
        );
      this.bend(forward ? 0 : 1);
      onPhase("turning");
      await this.animate(950, (t) => {
        this.bend(forward ? t : 1 - t);
        updatePaper(t);
      });
      this.right.material.map = texture;
      this.turningPrint?.dispose();
      this.turningPrint = null;
      if (!forward) {
        this.rightPrint?.dispose();
        this.rightPrint = nextPrint;
        this.printBook.add(nextPrint.group);
      }
      // The facing page is a quiet colophon; the artwork has its own full page.
      this.left.material.map = this.track(titleTexture(work, direction, total));
      this.leaf.visible = false;
      this.back.visible = false;
      this.leaf.material.map = null;
      this.back.material.map = null;
    }
    this.current = index;
    this.total = total;
    this.activeWork = work;
    this.activeImage = image;
    this.activeOrientation = direction;
    this.host.dataset.orientation = direction;
    this.host.dataset.page = String(index + 1);
    this.collect();
    this.frameCamera();
    this.render();
  }
  async close(onPhase: (phase: Phase) => void) {
    if (this.current < 0) return;
    // Return to the portrait cover before closing the binding.
    const from = this.angle;
    if (Math.abs(from) > 0.01) {
      onPhase("rotating");
      await this.animate(550, (t) => {
        this.angle = from * (1 - t);
      });
    }
    onPhase("closing");
    if (this.disposed) return;
    this.cover.visible = true;
    this.left.visible = false;
    this.leftStack.visible = false;
    await this.animate(1000, (t) => {
      this.opening = 1 - t;
      this.cover.rotation.y = -Math.PI * (1 - t);
      if (this.rightPrint) {
        if (this.reversed) this.rightPrint.opacity(1 - t * 2.5);
        else this.rightPrint.reveal(Math.max(0, Math.cos(Math.PI * (1 - t))));
        this.rightPrint.group.visible = t < 1;
      }
    });
    this.current = -1;
    this.host.dataset.orientation = "portrait";
    this.host.dataset.page = this.reversed ? "back-cover" : "cover";
    this.collect();
    this.render();
  }
  hitArtwork(clientX: number, clientY: number) {
    const rect = this.renderer.domElement.getBoundingClientRect(),
      pointer = new THREE.Vector2(
        ((clientX - rect.left) / rect.width) * 2 - 1,
        (-(clientY - rect.top) / rect.height) * 2 + 1,
      );
    const ray = new THREE.Raycaster();
    ray.setFromCamera(pointer, this.camera);
    return ray.intersectObject(this.right).length > 0;
  }
  get orientation() {
    return this.activeOrientation;
  }
  get debug() {
    const points = [
      [0, -HEIGHT / 2],
      [WIDTH, -HEIGHT / 2],
      [0, HEIGHT / 2],
      [WIDTH, HEIGHT / 2],
    ].map(([x, y]) =>
      this.right.localToWorld(new THREE.Vector3(x, y, 0)).project(this.camera),
    );
    const bounds = {
      left: Math.min(...points.map((p) => ((p.x + 1) * this.width) / 2)),
      right: Math.max(...points.map((p) => ((p.x + 1) * this.width) / 2)),
      top: Math.min(...points.map((p) => ((1 - p.y) * this.height) / 2)),
      bottom: Math.max(...points.map((p) => ((1 - p.y) * this.height) / 2)),
    };
    return {
      page: this.current,
      reversed: this.reversed,
      chronologicalPage:
        this.current < 0
          ? null
          : this.reversed
            ? this.total - this.current
            : this.current + 1,
      coverSide: this.reversed ? "back" : "front",
      coverFlipProgress: this.flipProgress,
      coverFlips: this.flipCount,
      paperStacks: {
        left: this.leftPaper.group.userData,
        right: this.rightPaper.group.userData,
      },
      turnProgress: this.turnProgress,
      pageBounds: bounds,
      canvas: { width: this.width, height: this.height },
      renderedFrames: this.renderer.info.render.frame,
      orientation: this.activeOrientation,
      textures: this.textures.size,
      images: this.imageCache.size,
      frameScheduled: !!this.stopAnimation,
      work: this.activeWork?.id,
      total: this.total,
    };
  }
  dispose() {
    if (this.disposed) return;
    this.disposed = true;
    cancelAnimationFrame(this.frame);
    this.stopAnimation?.();
    this.stopAnimation = null;
    this.observer.disconnect();
    this.imageCancels.forEach((cancel) => cancel());
    this.imageCancels.clear();
    this.imageCache.clear();
    this.activeImage = null;
    const geometries = new Set<THREE.BufferGeometry>(),
      materials = new Set<THREE.Material>();
    this.scene.traverse((object) => {
      if (object instanceof THREE.InstancedMesh) object.dispose();
      const mesh = object as THREE.Mesh;
      if (mesh.geometry) geometries.add(mesh.geometry);
      if (mesh.material)
        (Array.isArray(mesh.material)
          ? mesh.material
          : [mesh.material]
        ).forEach((m) => materials.add(m));
    });
    geometries.forEach((g) => g.dispose());
    materials.forEach((m) => m.dispose());
    this.textures.forEach((t) => t.dispose());
    this.textures.clear();
    this.renderer.domElement.removeEventListener(
      "webglcontextlost",
      this.onLost,
    );
    this.renderer.dispose();
    this.renderer.forceContextLoss();
    this.renderer.domElement.remove();
    this.rightPrint?.dispose();
    this.turningPrint?.dispose();
    this.printRenderer.domElement.remove();
  }
}

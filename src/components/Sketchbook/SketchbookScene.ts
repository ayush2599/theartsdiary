import * as THREE from "three";
import { CSS3DRenderer } from "three/examples/jsm/renderers/CSS3DRenderer.js";
import { PaperStack, paperBalance } from "./PaperStack";
import { PrintedPage } from "./PrintedPage";
import { myWork } from "../../interface/myWork";
import { getArtworkImage } from "../../lib/artworkImages";
import { pageUnderlay, coverTexture, titleTexture } from "./textures";
import { ease, leafPoint, orientation, Orientation } from "./bookMath";

type Phase = "loading-image" | "rotating" | "turning" | "opening" | "closing";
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
  private book = new THREE.Group();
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
    this.printScene.add(this.printBook);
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
    this.scene.add(this.book);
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
        this.coverFace.material.map = this.track(coverTexture(logo));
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
  private track(texture: THREE.Texture) {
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
      this.leftStack.visible = this.width >= 650 && this.opening > 0.01;
      this.renderer.render(this.scene, this.camera);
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
    const centerX = 1.5 * focus * Math.cos(this.angle),
      centerY = 1.5 * focus * Math.sin(this.angle);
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
    this.camera.position.set(centerX, centerY - 1.1, 12);
    this.camera.lookAt(centerX, centerY, 0);
    this.camera.updateProjectionMatrix();
    this.book.rotation.z = this.angle - 0.012;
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
    const texture = this.track(pageUnderlay(work, direction, index));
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
    const nextPrint = new PrintedPage(work, image, direction, index);
    if (this.current < 0) {
      this.rightPrint?.dispose();
      this.rightPrint = nextPrint;
      this.rightPrint.group.visible = true;
      this.rightPrint.reveal(1);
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
        if (this.rightPrint)
          this.rightPrint.reveal(Math.max(0, Math.cos(Math.PI * t)));
      });
      this.cover.visible = false;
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
        forward ? this.current : index,
        true,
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
        this.rightPrint.reveal(Math.max(0, Math.cos(Math.PI * (1 - t))));
        this.rightPrint.group.visible = t < 1;
      }
    });
    this.current = -1;
    this.host.dataset.orientation = "portrait";
    this.host.dataset.page = "cover";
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

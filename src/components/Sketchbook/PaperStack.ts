import * as THREE from "three";
const SHEETS = 18;
export function paperBalance(index: number, total: number) {
  return Math.max(0.04, Math.min(0.96, (index + 1) / (total + 1)));
}
/** Instanced sheets provide real thickness; fine contour lines make the
 * individual leaves readable even from the mostly overhead camera. */
export class PaperStack {
  readonly group = new THREE.Group();
  private sheets: THREE.InstancedMesh;
  private edges: THREE.LineSegments;
  private positions = new Float32Array(SHEETS * 8 * 3);
  constructor(private side: 1 | -1) {
    this.sheets = new THREE.InstancedMesh(
      new THREE.BoxGeometry(3, 4.1, 1),
      new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 1 }),
      SHEETS,
    );
    this.sheets.castShadow = true;
    this.sheets.receiveShadow = true;
    this.sheets.frustumCulled = false;
    for (let i = 0; i < SHEETS; i++)
      this.sheets.setColorAt(
        i,
        new THREE.Color([0xeee4cf, 0xe2d5ba, 0xf5eddd][i % 3]),
      );
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute(
      "position",
      new THREE.BufferAttribute(this.positions, 3),
    );
    this.edges = new THREE.LineSegments(
      geometry,
      new THREE.LineBasicMaterial({
        color: 0x9f927a,
        transparent: true,
        opacity: 0.58,
      }),
    );
    this.edges.frustumCulled = false;
    this.group.add(this.sheets, this.edges);
    this.layout(side === 1 ? 0.96 : 0.04);
  }
  layout(fraction: number) {
    const count = Math.max(3, Math.ceil(fraction * SHEETS)),
      depth = 0.035 + 0.215 * fraction,
      top = this.side === 1 ? 0.054 : 0.031,
      matrix = new THREE.Matrix4();
    this.sheets.count = count;
    for (let i = 0; i < count; i++) {
      const amount = i / (count - 1),
        x = this.side * (1.5 + 0.055 * amount),
        y = -0.055 * amount,
        z = top - (depth * (i + 0.5)) / count;
      matrix.makeScale(1, 1, (depth / count) * 0.96);
      matrix.setPosition(x, y, z);
      this.sheets.setMatrixAt(i, matrix);
      const l = x - 1.5,
        r = x + 1.5,
        b = y - 2.05,
        t = y + 2.05,
        h = top - (depth * i) / count + 0.0002;
      this.positions.set(
        [
          l,
          b,
          h,
          r,
          b,
          h,
          r,
          b,
          h,
          r,
          t,
          h,
          r,
          t,
          h,
          l,
          t,
          h,
          l,
          t,
          h,
          l,
          b,
          h,
        ],
        i * 24,
      );
    }
    this.sheets.instanceMatrix.needsUpdate = true;
    this.edges.geometry.setDrawRange(0, count * 8);
    this.edges.geometry.getAttribute("position").needsUpdate = true;
    this.group.userData = { sheets: count, depth };
  }
}

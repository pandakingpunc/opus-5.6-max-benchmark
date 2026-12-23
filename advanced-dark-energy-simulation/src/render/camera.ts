export interface CameraFrame {
  viewProj: Float32Array;
  eye: [number, number, number];
  right: [number, number, number];
  up: [number, number, number];
  forward: [number, number, number];
  tanY: number;
  aspect: number;
  /** NDC cinsinden mercek kayması: arayüzün kapladığı alanı dengeler */
  shiftX: number;
  shiftY: number;
  distance: number;
  key: string;
}

const FOV = (38 * Math.PI) / 180;
export const HOME = { yaw: 0.62, pitch: 0.24, zoom: 1 };

/** Eylemsizlikli yörünge kamerası; hedefi her zaman merkezdeki kümedir. */
export class OrbitCamera {
  yaw = HOME.yaw;
  pitch = HOME.pitch;
  zoom = HOME.zoom;
  shiftX = 0;
  shiftY = 0;
  private vYaw = 0;
  private vPitch = 0;
  private targetZoom = HOME.zoom;
  private spin = 0;
  dragging = false;

  drag(dx: number, dy: number) {
    const k = 0.0052 / Math.sqrt(Math.max(1, this.zoom));
    this.yaw -= dx * k;
    this.pitch = Math.max(-1.45, Math.min(1.45, this.pitch + dy * k));
    this.vYaw = -dx * k;
    this.vPitch = dy * k;
  }

  wheel(delta: number) {
    this.scaleZoom(Math.exp(-delta * 0.0013));
  }

  scaleZoom(f: number) {
    this.targetZoom = Math.max(0.45, Math.min(22, this.targetZoom * f));
  }

  reset() {
    this.targetZoom = HOME.zoom;
    this.vYaw = 0;
    this.vPitch = 0;
  }

  /** @param spin hedef otomatik dönüş hızı (rad/sn) */
  update(dt: number, spin: number) {
    const decay = Math.exp(-dt * 5);
    this.spin += (spin - this.spin) * (1 - Math.exp(-dt * 2.2));
    if (Math.abs(this.spin) < 1e-4) this.spin = 0;
    if (!this.dragging) {
      this.yaw += this.vYaw + this.spin * dt;
      this.pitch = Math.max(-1.45, Math.min(1.45, this.pitch + this.vPitch));
      this.vYaw = Math.abs(this.vYaw) < 1e-5 ? 0 : this.vYaw * decay;
      this.vPitch = Math.abs(this.vPitch) < 1e-5 ? 0 : this.vPitch * decay;
    }
    const z = Math.log(this.targetZoom / this.zoom);
    this.zoom = Math.abs(z) < 1e-4 ? this.targetZoom : this.zoom * Math.exp(z * (1 - Math.exp(-dt * 7)));
  }

  frame(aspect: number): CameraFrame {
    const tanY = Math.tan(FOV / 2);
    // Dar (dikey) ekranlarda küre yatayda sığsın
    const fit = aspect < 1 ? 1 / Math.pow(aspect, 0.72) : 1;
    const distance = (1.42 * fit) / this.zoom;
    const cp = Math.cos(this.pitch);
    const sp = Math.sin(this.pitch);
    const cy = Math.cos(this.yaw);
    const sy = Math.sin(this.yaw);
    const eye: [number, number, number] = [distance * cp * sy, distance * sp, distance * cp * cy];
    const forward: [number, number, number] = [-cp * sy, -sp, -cp * cy];
    const right: [number, number, number] = [cy, 0, -sy];
    const up: [number, number, number] = [-sp * sy, cp, -sp * cy];

    const near = 0.004;
    const far = 4000;
    const fx = 1 / (tanY * aspect);
    const fy = 1 / tanY;
    const A = (far + near) / (near - far);
    const B = (2 * far * near) / (near - far);
    const dot = (a: number[], b: number[]) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
    const tx = -dot(right, eye);
    const ty = -dot(up, eye);
    const tz = dot(forward, eye);
    // sütun-öncelikli P · V;  w = -z_göz
    const m = new Float32Array(16);
    const rows = [
      [right[0], right[1], right[2], tx],
      [up[0], up[1], up[2], ty],
      [-forward[0], -forward[1], -forward[2], tz],
    ];
    for (let c = 0; c < 4; c++) {
      const X = rows[0][c];
      const Y = rows[1][c];
      const Z = rows[2][c];
      const W = c === 3 ? 1 : 0;
      m[c * 4] = fx * X - this.shiftX * Z;
      m[c * 4 + 1] = fy * Y - this.shiftY * Z;
      m[c * 4 + 2] = A * Z + B * W;
      m[c * 4 + 3] = -Z;
    }
    return {
      viewProj: m,
      eye,
      right,
      up,
      forward,
      tanY,
      aspect,
      shiftX: this.shiftX,
      shiftY: this.shiftY,
      distance,
      key: `${this.yaw.toFixed(5)},${this.pitch.toFixed(5)},${this.zoom.toFixed(4)},${aspect.toFixed(4)},${this.shiftX.toFixed(4)},${this.shiftY.toFixed(4)}`,
    };
  }
}

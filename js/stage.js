// A small studio with one turning soldier, used in the armoury and the guide.
import * as THREE from 'three';
import { makeFigure } from './figures.js';
export class Stage {
  constructor(renderer) {
    this.r = renderer; const s = this.scene = new THREE.Scene(); s.background = new THREE.Color(0x2b3134); s.fog = new THREE.Fog(0x2b3134, 9, 20); this.camera = new THREE.PerspectiveCamera(26, 1, 0.1, 60);
    const env = new THREE.Scene(); env.background = new THREE.Color(0x4a5560); const box = (w, h, d, x, y, z, c) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshBasicMaterial({ color: c })); m.position.set(x, y, z); env.add(m); };
    box(6, 0.1, 4, 0, 5, 2, new THREE.Color(9, 8.4, 7.4)); box(0.1, 5, 3, -7, 2, 0, new THREE.Color(3, 4, 5)); box(20, 0.1, 20, 0, -4, 0, 0x4a4238); const g = new THREE.PMREMGenerator(renderer); s.environment = g.fromScene(env, 0.03).texture; s.environmentIntensity = 0.75; g.dispose();
    const sun = new THREE.DirectionalLight(0xffe9cc, 3.2); sun.position.set(-4, 7, 6); sun.castShadow = true; sun.shadow.mapSize.set(1024, 1024); sun.shadow.bias = -0.0005; Object.assign(sun.shadow.camera, { left: -3, right: 3, top: 4, bottom: -2 }); s.add(sun);
    const back = new THREE.DirectionalLight(0xf4b73a, 1.6); back.position.set(3, 3, -6); s.add(back);
    const floor = new THREE.Mesh(new THREE.CircleGeometry(30, 48), new THREE.MeshStandardMaterial({ color: 0x3a4145, roughness: 0.85 })); floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; s.add(floor);
    const ring = new THREE.Mesh(new THREE.RingGeometry(1.22, 1.27, 64), new THREE.MeshBasicMaterial({ color: 0xf4b73a })); ring.rotation.x = -Math.PI / 2; ring.position.y = 0.01; s.add(ring);
    this.yaw = 0.4; this.off = [0, 0];
  }
  show(type, side = 0) { if (type === this.type && this.fig) return; if (this.fig) { this.scene.remove(this.fig.root); this.fig.mat.dispose(); } this.type = type; if (!type) { this.fig = null; return; } this.fig = makeFigure(type, side); this.scene.add(this.fig.root); this.t = 0; }
  render(dt, pad) {
    const w = innerWidth, h = innerHeight, c = this.camera; this.t += dt; this.yaw += dt * 0.35; if (this.fig) { this.fig.root.rotation.y = this.yaw; this.fig.pose((this.t % 9) > 5); const k = Math.min(1, this.t * 4); this.fig.root.position.y = (1 - k) * (1 - k) * 0.6; }
    const fw = Math.max(200, w - Math.abs(pad[0]) * 2), fh = Math.max(180, h - Math.abs(pad[1]) * 2), d = Math.max(3.4 / (2 * Math.tan(c.fov * Math.PI / 360)) * (h / fh), 2.7 / (2 * Math.tan(c.fov * Math.PI / 360)) * (h / fw)); this.scene.fog.near = d + 2; this.scene.fog.far = d + 13; c.aspect = w / h; c.position.set(0, 1.9, d); c.lookAt(0, 1.28, 0); c.setViewOffset(w, h, -pad[0], -pad[1], w, h); this.r.setRenderTarget(null); this.r.render(this.scene, c);
  }
}

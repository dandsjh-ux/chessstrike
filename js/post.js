// The camera look: tilt-shift blur (like a photo of a tiny model), glow, colour and dark corners.
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { GTAOPass } from 'three/addons/postprocessing/GTAOPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { FXAAPass } from 'three/addons/postprocessing/FXAAPass.js';

// One broken pixel (not a number, or endless light) would be spread over the whole screen by the glow and the blur, so both read through this
const SAFE = 'vec4 safe(vec4 c, float top){ return c.r + c.g + c.b >= 0. ? clamp(c, 0., top) : vec4(0., 0., 0., 1.); }';
const TILT = {
  uniforms: { tDiffuse: { value: null }, dir: { value: new THREE.Vector2() }, focus: { value: 0.5 }, band: { value: 0.16 }, power: { value: 1 }, grade: { value: 0 }, hurt: { value: 0 } },
  vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
  fragmentShader: `${SAFE} varying vec2 vUv; uniform sampler2D tDiffuse; uniform vec2 dir; uniform float focus, band, power, grade, hurt;
    void main(){
      float d = abs(vUv.y - focus), k = smoothstep(band, band + .42, d) * power; vec4 c = vec4(0.); float w = 0.;
      for (int i = -7; i <= 7; i++) { float f = float(i) / 7.; float g = exp(-f * f * 2.2); vec4 s = safe(texture2D(tDiffuse, vUv + dir * f * k), 6.); g *= 1. + max(0., max(s.r, s.g) - .9) * 1.2; c += s * g; w += g; }
      c /= w;
      if (grade > 0.) { float l = dot(c.rgb, vec3(.25, .65, .1)); c.rgb = mix(vec3(l), c.rgb, 1. + .2 * grade); vec2 q = vUv - .5; float v = dot(q * vec2(1.05, 1.), q * vec2(1.05, 1.)); c.rgb *= 1. - smoothstep(.16, .62, v) * .55; c.rgb = mix(c.rgb, vec3(.55, .03, .02), hurt * smoothstep(.08, .5, v)); }
      gl_FragColor = c; }`,
};

export class Post {
  constructor(renderer, scene, camera, q) {
    this.r = renderer; this.q = q;
    // no multisampling here (samples: 0): some graphics cards lose the picture in the middle of a frame when these big buffers are multisampled. FXAA smooths the edges at the end
    const rt = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 0 }), c = this.c = new EffectComposer(renderer, rt);
    c.addPass(new RenderPass(scene, camera));
    if (q.ao) { this.ao = new GTAOPass(scene, camera, 4, 4); this.ao.updateGtaoMaterial({ radius: 0.55, distanceExponent: 1.6, thickness: 1.2, scale: 1.25, samples: 8 }); this.ao.blendIntensity = 0.85; 
      // effects, glass and coloured squares have no solid shape, so they must not darken the ground
      this.ao._overrideVisibility = function () { const L = this._visibilityCache; this.scene.traverse(o => { if (o.visible && (o.isPoints || o.isLine || (o.isMesh && o.material.transparent && !o.material.depthWrite))) { o.visible = false; L.push(o); } }); }; const size = this.ao.setSize.bind(this.ao); this.ao.setSize = (w, h) => size(Math.round(w * 0.4), Math.round(h * 0.4)); c.addPass(this.ao); }
    if (q.bloom) { this.bloom = new UnrealBloomPass(new THREE.Vector2(4, 4), 0.34, 0.55, 1.05); const m = this.bloom.materialHighPassFilter; m.fragmentShader = SAFE + m.fragmentShader.replace('texture2D( tDiffuse, vUv )', 'safe(texture2D(tDiffuse, vUv), 40.)'); c.addPass(this.bloom); }
    this.h = new ShaderPass(TILT); this.v = new ShaderPass(TILT); this.v.uniforms.grade.value = 1; c.addPass(this.h); c.addPass(this.v); c.addPass(new OutputPass()); if (q.smooth) c.addPass(new FXAAPass());
    this.power = 1; this.focus = 0.5; this.blur = 0.011;
  }
  size(w, h, pr) { this.c.setPixelRatio(pr); this.c.setSize(w, h); this.aspect = w / h; }
  render(dt) {
    const a = this.h.uniforms, b = this.v.uniforms; a.dir.value.set(this.blur / this.aspect, 0); b.dir.value.set(0, this.blur);
    for (const u of [a, b]) { u.focus.value += (this.focus - u.focus.value) * Math.min(1, dt * 4); u.power.value = this.power; }
    this.c.render(dt);
  }
  dispose() { this.c.dispose(); this.ao?.dispose(); this.bloom?.dispose(); }
}
export const QUALITY = {
  high: { name: 'High', pr: 1.5, smooth: true, ao: true, bloom: true, shadow: 4096, paint: 2048, scenery: 1 },
  medium: { name: 'Medium', pr: 1.25, smooth: true, ao: false, bloom: true, shadow: 2048, paint: 2048, scenery: 0.8 },
  low: { name: 'Low', pr: 1, smooth: false, ao: false, bloom: false, shadow: 1024, paint: 1024, scenery: 0.4, low: true },
};

import { useFrame, useThree } from "@react-three/fiber/native";
import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";

const MIN_FPS = 45;
const SETTLE_S = 3;
const SLOW_S = 4;

const VERTEX = `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = vec4(position.xy, 0.0, 1.0);
}`;

const FRAGMENT = `
uniform sampler2D scene;
uniform vec2 texel;
varying vec2 vUv;
float luma(vec3 c) { return sqrt(dot(min(c, vec3(1.0)), vec3(0.299, 0.587, 0.114))); }
vec3 at(vec2 o) { return texture2D(scene, vUv + o * texel).rgb; }
void main() {
  vec3 mid = at(vec2(0.0));
  float m = luma(mid);
  float nw = luma(at(vec2(-1.0, -1.0)));
  float ne = luma(at(vec2(1.0, -1.0)));
  float sw = luma(at(vec2(-1.0, 1.0)));
  float se = luma(at(vec2(1.0, 1.0)));
  float lo = min(m, min(min(nw, ne), min(sw, se)));
  float hi = max(m, max(max(nw, ne), max(sw, se)));
  vec3 color = mid;
  if (hi - lo > max(0.04, hi * 0.1)) {
    vec2 dir = vec2((sw + se) - (nw + ne), (nw + sw) - (ne + se));
    float soften = max((nw + ne + sw + se) * 0.03125, 0.0078125);
    float scale = 1.0 / (min(abs(dir.x), abs(dir.y)) + soften);
    dir = clamp(dir * scale, -8.0, 8.0);
    vec3 near = 0.5 * (at(dir * -0.1666667) + at(dir * 0.1666667));
    vec3 wide = near * 0.5 + 0.25 * (at(dir * -0.5) + at(dir * 0.5));
    float w = luma(wide);
    color = (w < lo || w > hi) ? near : wide;
  }
  gl_FragColor = vec4(color, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

type NativeContext = { endFrameEXP?: () => void };
const skipFrame = () => undefined;

export function SmoothEdges() {
  const { gl, scene, camera, size, viewport } = useThree();
  const width = Math.max(1, Math.round(size.width * viewport.dpr));
  const height = Math.max(1, Math.round(size.height * viewport.dpr));
  const target = useMemo(
    () =>
      new THREE.WebGLRenderTarget(width, height, {
        type: THREE.HalfFloatType,
      }),
    [width, height]
  );
  useEffect(() => () => target.dispose(), [target]);

  const screen = useMemo(() => {
    const material = new THREE.ShaderMaterial({
      vertexShader: VERTEX,
      fragmentShader: FRAGMENT,
      uniforms: {
        scene: { value: null },
        texel: { value: new THREE.Vector2() },
      },
      depthTest: false,
      depthWrite: false,
    });
    const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), material);
    quad.frustumCulled = false;
    const stage = new THREE.Scene();
    stage.add(quad);
    return { stage, material, quad, camera: new THREE.Camera() };
  }, []);
  useEffect(
    () => () => {
      screen.material.dispose();
      screen.quad.geometry.dispose();
    },
    [screen]
  );

  const pace = useRef({ age: 0, slow: 0, off: false });

  useFrame((_, dt) => {
    const p = pace.current;
    p.age += dt;
    if (p.age > SETTLE_S)
      p.slow = Math.max(0, p.slow + (dt > 1 / MIN_FPS ? dt : -dt));
    if (p.slow > SLOW_S) p.off = true;
    if (p.off) return gl.render(scene, camera);

    const context = gl.getContext() as unknown as NativeContext;
    const endFrame = context.endFrameEXP;
    if (endFrame) context.endFrameEXP = skipFrame;
    gl.setRenderTarget(target);
    gl.render(scene, camera);
    gl.setRenderTarget(null);
    if (endFrame) context.endFrameEXP = endFrame;

    const { uniforms } = screen.material;
    uniforms.scene.value = target.texture;
    uniforms.texel.value.set(1 / width, 1 / height);
    gl.render(screen.stage, screen.camera);
  }, 1);

  return null;
}

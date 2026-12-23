"use client"; // drawn by the graphics chip, in the browser

import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";

// The mountains behind the headline. Every ridge is one company, and its skyline is
// that company's share price over five years. The camera drifts slowly past them, and
// leans a little towards the mouse.
//
// It is drawn at a third of the screen's size and scaled up, which gives the dots and
// keeps it light. The two small programs below ("shaders") run on the graphics chip:
// the first places each point of the ground, the second decides which dots light up.

const DOT = 3; // the size of one dot, in pixels
const AHEAD = 20; // how many ridges you can see
const DETAIL = 6; // points between two ridges
const ACROSS = 190; // points from left to right
const SPEED = 0.05; // ridges passed per second

const GROUND = /* glsl */ `
  uniform sampler2D prices;
  uniform float companies;
  uniform float travel;
  varying float vRow;
  varying float vAcross;
  varying float vFar;
  varying vec3 vNormal2;

  const float GAP = 3.1;   // distance between ridges
  const float WIDE = 74.0; // from the left edge to the right

  float price(float across, float company) {
    float row = (mod(company, companies) + 0.5) / companies;
    return texture2D(prices, vec2(across, row)).r;
  }

  // The height of the ground. "across" goes from 0 to 1, "row" counts ridges.
  float ground(float across, float row, float far) {
    float first = floor(row);
    float between = smoothstep(0.0, 1.0, row - first);
    float height = mix(price(across, first), price(across, first + 1.0), between);
    float crest = 0.5 + 0.5 * cos(6.28318 * row);
    // Low hills nearby, high mountains far away, and a valley under the headline.
    float tall = mix(1.5, 13.5, smoothstep(0.05, 0.95, far)) * mix(0.45, 1.0, smoothstep(0.25, 0.9, across));
    return height * tall * mix(0.6, 1.0, crest);
  }

  void main() {
    float whole = floor(travel);
    float part = travel - whole;
    float ahead = position.y - part;
    float far = clamp(ahead / ${AHEAD.toFixed(1)}, 0.0, 1.0);
    float row = position.y + whole;
    float x = position.x;
    float y = ground(x, row, far);

    // Which way the ground faces, from the height a small step to each side.
    float stepX = 1.0 / 95.0;
    float stepZ = 0.25;
    float dx = ground(x + stepX, row, far) - ground(x - stepX, row, far);
    float dz = ground(x, row + stepZ, far) - ground(x, row - stepZ, far);
    vNormal2 = normalize(vec3(-dx / (2.0 * stepX * WIDE), 1.0, dz / (2.0 * stepZ * GAP)));

    vRow = row;
    vAcross = x;
    vFar = far;
    gl_Position = projectionMatrix * modelViewMatrix * vec4((x - 0.5) * WIDE, y, -ahead * GAP, 1.0);
  }
`;

// Shared by both programs: the pattern that turns shades into dots.
const DOTS = /* glsl */ `
  float pattern(vec2 dot) {
    vec2 p = mod(floor(dot), 4.0);
    float a = mod(p.x, 2.0) * 2.0 + mod(p.y, 2.0) * 3.0 - mod(p.x, 2.0) * mod(p.y, 2.0) * 4.0;
    vec2 q = floor(p / 2.0);
    float b = q.x * 2.0 + q.y * 3.0 - q.x * q.y * 4.0;
    return (a * 4.0 + b + 0.5) / 16.0;
  }
`;

const LIGHT = /* glsl */ `
  varying float vRow;
  varying float vAcross;
  varying float vFar;
  varying vec3 vNormal2;
  uniform float shown;
  ${DOTS}
  void main() {
    float dots = pattern(gl_FragCoord.xy);
    vec3 sun = normalize(vec3(0.75, 0.55, 0.15));
    float lit = max(dot(normalize(vNormal2), sun), 0.0);
    float haze = smoothstep(1.0, 0.55, vFar) * mix(0.12, 1.0, smoothstep(0.05, 0.5, vFar));
    float shade = (0.07 + pow(lit, 1.9) * 1.15) * haze * shown;

    // The price itself: an orange line along the top of each ridge.
    float off = abs(vRow - floor(vRow + 0.5)) / max(fwidth(vRow), 0.0001);
    float line = (1.0 - smoothstep(0.5, 1.1, off)) * smoothstep(0.75, 0.1, vFar) * step(vAcross, shown * 1.05);

    vec3 color = vec3(0.031, 0.035, 0.039);
    if (shade > dots) color = mix(vec3(0.13, 0.14, 0.16), vec3(0.47, 0.49, 0.53), clamp(shade, 0.0, 1.0));
    if (line * 0.9 > dots) color = mix(vec3(0.36, 0.15, 0.08), vec3(0.83, 0.36, 0.18), line * (1.0 - vFar));
    gl_FragColor = vec4(color, 1.0);
  }
`;

// The striped sun, and a faint glow around it.
const FLAT = /* glsl */ `
  varying vec2 vAt;
  void main() {
    vAt = position.xy;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;
const SUN = /* glsl */ `
  varying vec2 vAt;
  uniform float shown;
  ${DOTS}
  void main() {
    float dots = pattern(gl_FragCoord.xy);
    float away = length(vAt);
    float stripe = step(0.28, fract(vAt.y * 9.0 + 0.2)) + step(0.1, vAt.y);
    vec3 color = vec3(0.0);
    float alpha = 0.0;
    float strength = (0.42 + 0.3 * vAt.y) * shown;
    if (away < 1.0 && stripe > 0.5 && strength > dots) { color = vec3(0.62, 0.26, 0.13); alpha = 1.0; }
    else if (away >= 1.0 && 0.16 * smoothstep(3.6, 1.0, away) * shown > dots) { color = vec3(0.17, 0.18, 0.2); alpha = 1.0; }
    if (alpha < 0.5) discard;
    gl_FragColor = vec4(color, 1.0);
  }
`;

function Scene({ ridges, onReady }: { ridges: number[][]; onReady: () => void }) {
  const wide = useThree((state) => state.size.width > 900);
  const mouse = useRef({ x: 0, y: 0 });
  const land = useRef<THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>>(null);
  const star = useRef<THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>>(null);

  const [ground, sun, shape] = useMemo(() => {
    const picture = new THREE.DataTexture(new Uint8Array(ridges.flat()), ridges[0].length, ridges.length, THREE.RedFormat);
    picture.magFilter = picture.minFilter = THREE.LinearFilter; // smooth between two prices
    picture.needsUpdate = true;
    picture.unpackAlignment = 1;
    const ground = new THREE.ShaderMaterial({
      vertexShader: GROUND,
      fragmentShader: LIGHT,
      side: THREE.DoubleSide,
      uniforms: { prices: { value: picture }, companies: { value: ridges.length }, travel: { value: 0 }, shown: { value: 0 } },
    });
    const sun = new THREE.ShaderMaterial({ vertexShader: FLAT, fragmentShader: SUN, uniforms: { shown: { value: 0 } } });

    // A flat sheet of points. The first program lifts them to the right height.
    const shape = new THREE.BufferGeometry();
    const points: number[] = [];
    const corners: number[] = [];
    for (let row = 0; row <= AHEAD * DETAIL; row++) {
      for (let x = 0; x <= ACROSS; x++) {
        points.push(x / ACROSS, row / DETAIL, 0);
        if (x === ACROSS || row === AHEAD * DETAIL) continue;
        const at = row * (ACROSS + 1) + x;
        corners.push(at, at + 1, at + ACROSS + 1, at + 1, at + ACROSS + 2, at + ACROSS + 1);
      }
    }
    shape.setAttribute("position", new THREE.Float32BufferAttribute(points, 3));
    shape.setIndex(corners);
    return [ground, sun, shape];
  }, [ridges]);

  useEffect(() => {
    onReady();
    const lean = (event: PointerEvent) => {
      mouse.current = { x: event.clientX / window.innerWidth - 0.5, y: event.clientY / window.innerHeight - 0.5 };
    };
    window.addEventListener("pointermove", lean, { passive: true });
    return () => {
      window.removeEventListener("pointermove", lean);
      ground.uniforms.prices.value.dispose();
      ground.dispose();
      sun.dispose();
      shape.dispose();
    };
  }, [ground, sun, shape, onReady]);

  useFrame(({ camera }, passed) => {
    if (!land.current || !star.current) return;
    const settings = land.current.material.uniforms;
    const time = Math.min(passed, 0.1); // no jump after the tab was in the background
    // The dots appear, and the price lines draw themselves from left to right.
    const shown = Math.min(1, settings.shown.value + time / 1.6);
    settings.shown.value = star.current.material.uniforms.shown.value = shown;
    settings.travel.value += time * SPEED;
    const ease = 1 - Math.exp(-time * 2.5);
    camera.position.x += (mouse.current.x * 3.2 - camera.position.x) * ease;
    camera.position.y += (6.4 - mouse.current.y * 1.4 - camera.position.y) * ease;
    camera.lookAt(camera.position.x * 0.4, 5.6, -40);
  });

  return (
    <>
      <mesh ref={land} geometry={shape} material={ground} frustumCulled={false} />
      <mesh ref={star} material={sun} position={wide ? [27, 21, -66] : [13.5, 25.5, -66]} scale={wide ? 9 : 5}>
        <planeGeometry args={[8, 8]} />
      </mesh>
    </>
  );
}

export default function Terrain({ ridges, onReady }: { ridges: number[][]; onReady: () => void }) {
  const box = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState(true);

  // Stops drawing once you scroll past it.
  useEffect(() => {
    const watcher = new IntersectionObserver(([entry]) => setVisible(entry.isIntersecting));
    watcher.observe(box.current!);
    return () => watcher.disconnect();
  }, []);

  return (
    <div ref={box} aria-hidden="true" className="absolute inset-0 [&_canvas]:[image-rendering:pixelated]">
      <Canvas
        flat
        linear
        dpr={1 / DOT}
        frameloop={visible ? "always" : "never"}
        gl={{ antialias: false, alpha: true, powerPreference: "low-power" }}
        camera={{ fov: 42, near: 0.1, far: 200, position: [0, 6.4, 9] }}
      >
        <Scene ridges={ridges} onReady={onReady} />
      </Canvas>
    </div>
  );
}

"use client"; // drawn by the graphics chip, in the browser

import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import { DEPTH, placeGold, type Gold } from "./coin";

// The gold on the front page. A cloud of dust swirls in and becomes a spinning rupee
// coin. When you scroll, the coin bursts and the same dust lands as mountains, where
// every ridge is one company's real share price. The dust moves away from the mouse,
// and a click sends a ring through it.
//
// Each speck knows its place on the coin and on the mountains (coin.ts). The small
// programs below ("shaders") run on the graphics chip, which moves all of them at once.

const HEADER = 64; // the height of the bar at the top, in pixels

const GOLD = /* glsl */ `
  // From dark bronze to yellow gold to almost white, the way polished metal reflects.
  vec3 gold(float light) {
    vec3 color = mix(vec3(0.09, 0.052, 0.004), vec3(0.62, 0.39, 0.03), smoothstep(0.0, 0.32, light));
    color = mix(color, vec3(1.0, 0.76, 0.12), smoothstep(0.24, 0.66, light));
    return mix(color, vec3(1.0, 0.96, 0.76), smoothstep(0.74, 1.35, light));
  }
`;

const MOVE = /* glsl */ `
  attribute vec3 face;
  attribute float shine;
  attribute vec4 land;
  attribute vec4 chance;
  uniform float time, formed, flight, travel, speck, aspect, coinSize, spread, clear, flash;
  uniform mat3 turn;
  uniform vec3 coinAt, mouse, ring;
  varying vec3 vColor;
  varying float vSolid;
  ${GOLD}

  void main() {
    // About one speck in ten never joins the coin. It circles it instead.
    float loose = step(chance.w, 0.1);

    // The cloud: a wide, tilted disc of dust that slowly turns.
    float angle = chance.y * 6.28318 + time * mix(0.35, 0.1, chance.z);
    float away = coinSize * mix(1.26, mix(4.6, 1.62, loose * formed), chance.z * chance.z) * mix(1.7, 1.0, formed);
    vec3 cloud = vec3(cos(angle) * away, (chance.x - 0.5) * coinSize * mix(1.6, 0.12, loose * formed), sin(angle) * away);
    cloud = vec3(cloud.x, cloud.y - cloud.z * 0.34, cloud.z); // tilted towards you
    cloud = vec3(cloud.x + cloud.y * 0.22, cloud.y - cloud.x * 0.22, cloud.z);

    // Dust to coin. Each speck sets off at its own moment and spirals in.
    float setOff = chance.x * 0.5;
    float home = smoothstep(setOff, setOff + 0.5, formed) * (1.0 - loose);
    vec3 metal = turn * position * coinSize;
    vec3 facing = normalize(turn * face);
    vec3 place = mix(cloud, metal, home);
    float swirl = (1.0 - home) * (1.0 - formed) * 4.0;
    place = vec3(place.x * cos(swirl) - place.z * sin(swirl), place.y, place.x * sin(swirl) + place.z * cos(swirl));
    place += coinAt;

    // The mountains, moving slowly towards you.
    float back = mod(land.z - travel, ${DEPTH.toFixed(1)});
    float far = back / ${DEPTH.toFixed(1)};
    vec3 ground = vec3((land.x - 0.5) * 50.0, -2.9 + land.y * mix(1.1, 7.6, smoothstep(0.0, 0.95, far)), 6.5 - back);
    // The loose specks become sparks in the air above.
    ground.y += loose * (chance.x * 6.0 + sin(time * 0.6 + chance.y * 40.0) * 0.4);
    ground.x += loose * sin(time * 0.4 + chance.z * 30.0) * 0.6;

    // Coin to mountains: the coin bursts outwards, then the dust falls into place.
    float leave = chance.y * 0.36;
    float gone = smoothstep(leave, leave + 0.62, flight);
    vec3 burst = normalize(place - coinAt + (chance.xyz - 0.5) * 1.5 * coinSize);
    place = mix(place, ground, gone * gone * (3.0 - 2.0 * gone));
    place += burst * sin(gone * 3.14159) * (1.2 + 5.0 * chance.z) * vec3(1.0, 0.8, 0.75);

    vec4 seen = modelViewMatrix * vec4(place, 1.0);
    gl_Position = projectionMatrix * seen;

    // The mouse pushes specks aside, and a click sends a ring outwards.
    vec2 at = gl_Position.xy / gl_Position.w * vec2(aspect, 1.0);
    vec2 fromMouse = at - mouse.xy;
    float close = exp(-dot(fromMouse, fromMouse) * 26.0) * mouse.z;
    vec2 fromRing = at - ring.xy;
    float reach = length(fromRing);
    float hit = exp(-pow((reach - ring.z * 1.9) * 7.0, 2.0)) * exp(-ring.z * 1.7) * step(0.0001, ring.z);
    vec2 pushed = normalize(fromMouse + 0.0001) * close * (0.05 + 0.22 * chance.x) + normalize(fromRing + 0.0001) * hit * (0.06 + 0.3 * chance.z);
    gl_Position.xy += pushed / vec2(aspect, 1.0) * gl_Position.w;

    // The light circles the coin. Brushed metal throws it back as two bright rays.
    vec3 eye = normalize(cameraPosition - place);
    vec3 lamp = normalize(vec3(sin(time * 0.7) * 1.1, 0.75 + 0.25 * cos(time * 0.5), 1.0));
    vec3 half_ = normalize(lamp + eye);
    // The face bulges a touch, so reflections of the room slide across it as it turns.
    vec3 bulge = normalize(facing + turn * vec3(position.xy, 0.0) * 0.34);
    vec3 mirror = reflect(-eye, bulge);
    float room = smoothstep(0.25, 0.95, sin(mirror.x * 4.2 + mirror.y * 3.1 + time * 0.35)) * smoothstep(-0.5, 0.5, mirror.y + 0.3);
    vec3 grain = normalize(cross(facing, metal) + 0.0001);
    float along = dot(grain, half_);
    float rays = pow(max(1.0 - along * along, 0.0), 46.0) * max(dot(facing, half_), 0.0);
    float soft = max(dot(facing, lamp), 0.0);
    float glint = pow(max(dot(normalize(facing + (chance.xyz - 0.5) * 0.55), half_), 0.0), 120.0);
    float coinLight = shine * (0.24 + 0.4 * soft * soft + 0.75 * rays + 0.34 * room) + glint * (0.3 + 0.8 * shine) + hit * 0.9 + flash;

    float twinkle = pow(0.5 + 0.5 * sin(time * (1.0 + 2.5 * chance.x) + chance.y * 90.0), 6.0);
    float dustLight = 0.3 + 0.4 * chance.x + 0.8 * twinkle + hit;
    float haze = smoothstep(1.0, 0.55, far) * smoothstep(0.02, 0.12, far);
    float landLight = land.w * (1.12 + 0.4 * twinkle) * mix(1.0, 0.66, far);

    float flying = max(1.0 - home, sin(gone * 3.14159));
    float light = mix(mix(dustLight, coinLight, home), mix(landLight, dustLight, loose), gone);
    float fade = mix(mix(0.5 + 0.5 * formed, 1.0, home), haze, gone);
    // Once the coin is whole, no dust drifts over the headline.
    fade *= 1.0 - clear * (1.0 - home) * smoothstep(0.6, 1.0, formed) * (1.0 - gone) * smoothstep(0.32 * aspect, 0.06 * aspect, at.x);
    vColor = gold(light) * fade;
    // Solid specks hide what is behind them. Flying ones glow and add up.
    vSolid = mix(home, (1.0 - loose) * haze, gone) * (1.0 - 0.8 * flying);

    float grow = mix(mix(0.5 + 0.9 * chance.z * chance.z, 1.0, home), mix(0.85, 1.7, land.w), gone) + close * 0.4;
    gl_PointSize = clamp(speck * spread * grow * 10.0 / -seen.z, 1.0, speck * 5.0);
    if (seen.z > -0.6) gl_Position = vec4(2.0, 2.0, 2.0, 1.0); // too close to the eye
  }
`;

const SPECK = /* glsl */ `
  varying vec3 vColor;
  varying float vSolid;
  void main() {
    vec2 from = gl_PointCoord - 0.5;
    float edge = dot(from, from);
    if (edge > 0.25) discard;
    float round_ = mix(smoothstep(0.25, 0.0, edge), 1.0, vSolid);
    gl_FragColor = vec4(vColor * round_, vSolid);
  }
`;

// The glow behind the coin, with slow rays turning in it.
const FLAT = /* glsl */ `
  varying vec2 vAt;
  void main() {
    vAt = position.xy;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;
const GLOW = /* glsl */ `
  varying vec2 vAt;
  uniform float time, power;
  float noise(float x) {
    float whole = floor(x);
    float a = fract(sin(whole * 12.9898) * 43758.5453);
    float b = fract(sin((whole + 1.0) * 12.9898) * 43758.5453);
    return mix(a, b, smoothstep(0.0, 1.0, fract(x)));
  }
  void main() {
    float away = length(vAt);
    float angle = atan(vAt.y, vAt.x) / 6.28318 + 0.5;
    float edge = smoothstep(0.0, 0.04, angle) * smoothstep(1.0, 0.96, angle); // hides the join
    float rays = noise(angle * 34.0 + time * 0.5) * noise(angle * 21.0 - time * 0.35) * edge;
    float light = 0.34 * exp(-away * 1.35) + 0.75 * rays * rays * exp(-away * 0.75);
    light *= smoothstep(4.0, 2.2, away) * power;
    light += (fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453) - 0.5) / 160.0 * step(0.004, light);
    gl_FragColor = vec4(vec3(1.0, 0.68, 0.12) * light, 0.0);
  }
`;

const glowing = {
  transparent: true,
  blending: THREE.CustomBlending,
  blendSrc: THREE.OneFactor,
  blendDst: THREE.OneMinusSrcAlphaFactor,
} as const;

type Signals = { onReady: () => void; onSlow: () => void };

function Scene({ placed, onReady, onSlow }: Signals & { placed: Gold }) {
  const dust = useRef<THREE.Points<THREE.BufferGeometry, THREE.ShaderMaterial>>(null);
  const halo = useRef<THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>>(null);
  const setDpr = useThree((state) => state.setDpr);
  const page = useRef<HTMLElement | null>(null);
  const hand = useRef({ x: 0, y: 0, here: 0, wantX: 0, wantY: 0, wantHere: 0, clicked: false });
  const now = useRef({ time: 0, forming: 0, spin: -9, spinTo: 0, nextSpin: 9, gap: 0.3, measured: 0, flash: 0, rang: false, frames: 0, watched: 0, check: 0, flight: -1 });

  const [shape, gold, glow] = useMemo(() => {
    const shape = new THREE.BufferGeometry();
    shape.setAttribute("position", new THREE.BufferAttribute(placed.coin, 3));
    shape.setAttribute("face", new THREE.BufferAttribute(placed.face, 3));
    shape.setAttribute("shine", new THREE.BufferAttribute(placed.shine, 1));
    shape.setAttribute("land", new THREE.BufferAttribute(placed.land, 4));
    shape.setAttribute("chance", new THREE.BufferAttribute(placed.chance, 4));
    const gold = new THREE.ShaderMaterial({
      vertexShader: MOVE,
      fragmentShader: SPECK,
      ...glowing,
      uniforms: {
        time: { value: 0 }, formed: { value: 0 }, flight: { value: 0 }, travel: { value: 0 },
        speck: { value: 1 }, spread: { value: 1 }, aspect: { value: 1 }, coinSize: { value: 2 },
        clear: { value: 0 }, flash: { value: 0 }, turn: { value: new THREE.Matrix3() }, coinAt: { value: new THREE.Vector3() },
        mouse: { value: new THREE.Vector3() }, ring: { value: new THREE.Vector3() },
      },
    });
    const glow = new THREE.ShaderMaterial({
      vertexShader: FLAT, fragmentShader: GLOW, ...glowing, depthWrite: false, depthTest: false,
      uniforms: { time: { value: 0 }, power: { value: 0 } },
    });
    return [shape, gold, glow];
  }, [placed]);

  useEffect(() => {
    page.current = document.getElementById("hero");
    onReady();
    const spot = (event: PointerEvent) => {
      hand.current.wantX = (event.clientX / window.innerWidth) * 2 - 1;
      hand.current.wantY = 1 - (event.clientY / window.innerHeight) * 2;
    };
    const move = (event: PointerEvent) => {
      spot(event);
      hand.current.wantHere = event.pointerType === "mouse" ? 1 : 0; // a finger is for scrolling
    };
    const press = (event: PointerEvent) => {
      if (event.target instanceof Element && event.target.closest("a, button")) return;
      spot(event);
      hand.current.clicked = true;
    };
    const leave = () => (hand.current.wantHere = 0);
    window.addEventListener("pointermove", move, { passive: true });
    window.addEventListener("pointerdown", press, { passive: true });
    document.documentElement.addEventListener("pointerleave", leave);
    return () => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerdown", press);
      document.documentElement.removeEventListener("pointerleave", leave);
      shape.dispose();
      gold.dispose();
      glow.dispose();
    };
  }, [shape, gold, glow, onReady]);

  const turning = useMemo(() => ({ angle: new THREE.Euler(0, 0, 0, "ZXY"), full: new THREE.Matrix4() }), []);

  useFrame(({ camera, size, viewport }, passed) => {
    if (!dust.current || !halo.current || !page.current) return;
    const to = dust.current.material.uniforms;
    const state = now.current;
    const mouse = hand.current;
    const seconds = Math.min(passed, 0.05); // no jump after the tab was in the background
    state.time += seconds;

    // Counts how many pictures a second this computer manages, soon after the start. A slow
    // one gets half the dust in bigger specks, which looks almost the same. If even that is
    // too much, it gets the flat hills instead.
    state.watched += passed;
    state.frames++;
    if (state.check < 3 && state.watched > (state.check === 0 ? 0.6 : 1.5)) {
      const rate = state.frames / state.watched;
      state.watched = state.frames = 0;
      if (state.check === 0) state.check = 1; // the first moments are always slow
      else if (state.check === 2) {
        state.check = 3;
        if (rate < 14 && state.flight <= 0) return onSlow();
      } else if (rate < 32) {
        state.check = 2;
        dust.current.geometry.setDrawRange(0, placed.shine.length / 2);
        to.spread.value = 1.4;
        setDpr(1);
      } else state.check = 3;
    }

    // The dust waits for the loading screen to clear.
    if (!document.documentElement.dataset.boot) state.forming = Math.min(1, state.forming + seconds / 2.6);
    const formed = state.forming;
    const landed = state.time > 0 && formed === 1;

    // How far you have scrolled through the opening, from 0 to 1. The words follow it too.
    const box = page.current.getBoundingClientRect();
    const flight = Math.min(1, Math.max(0, -box.top / Math.max(1, box.height - window.innerHeight)));
    if (flight !== state.flight) {
      page.current.style.setProperty("--flight", flight.toFixed(4));
      page.current.dataset.scene = flight > 0.36 ? "land" : "coin";
    }
    state.flight = flight;

    // On a wide screen the coin is right of the words. Otherwise it fills the gap above them.
    const aspect = size.width / size.height;
    const high = 2 * 10 * Math.tan((20 * Math.PI) / 180);
    const wide = aspect > 1.1;
    if (!wide && state.measured !== size.width * size.height) {
      const words = page.current.querySelector<HTMLElement>(".hero-words")!;
      state.gap = ((words.offsetParent as HTMLElement).offsetTop + words.offsetTop - HEADER) / size.height;
      state.measured = size.width * size.height;
    }
    const coinSize = wide ? Math.min(high * 0.31, high * aspect * 0.174) : Math.min(high * state.gap * 0.43, high * aspect * 0.35);
    to.coinSize.value = coinSize;
    to.coinAt.value.set(wide ? high * aspect * 0.268 : 0, wide ? 0.05 : high * (0.5 - HEADER / size.height - state.gap / 2), 0);

    // It spins fast as it forms, then sways, and turns all the way round now and then.
    if (landed && state.time > state.nextSpin) {
      state.spinTo += Math.PI * 2;
      state.nextSpin = state.time + 8;
    }
    // The moment it locks together it flashes, and a ring runs out through the dust.
    if (formed > 0.94 && !state.rang) {
      state.rang = true;
      state.flash = 1;
      to.ring.value.set((to.coinAt.value.x / high) * 2, (to.coinAt.value.y / high) * 2, 0.001);
    }
    state.flash *= Math.exp(-seconds * 2.6);
    to.flash.value = state.flash * 0.9;
    to.clear.value = wide ? 1 : 0;
    if (mouse.clicked) {
      mouse.clicked = false;
      if (landed) {
        to.ring.value.set(mouse.wantX * aspect, mouse.wantY, 0.001);
        state.spinTo += Math.PI * 2;
        state.nextSpin = state.time + 8;
      }
    } else if (to.ring.value.z > 0) {
      to.ring.value.z = to.ring.value.z > 2.5 ? 0 : to.ring.value.z + seconds;
    }
    state.spin += (state.spinTo - state.spin) * (1 - Math.exp(-seconds * 1.7));
    const ease = 1 - Math.exp(-seconds * 5);
    mouse.x += (mouse.wantX - mouse.x) * ease;
    mouse.y += (mouse.wantY - mouse.y) * ease;
    mouse.here += (mouse.wantHere - mouse.here) * ease;
    turning.angle.set(0.2 - mouse.y * 0.25, state.spin + Math.sin(state.time * 0.55) * 0.5 + mouse.x * 0.35 + flight * 7, -0.16);
    to.turn.value.setFromMatrix4(turning.full.makeRotationFromEuler(turning.angle));

    to.time.value = state.time;
    to.formed.value = formed;
    to.flight.value = Math.min(1, flight / 0.74); // lands a little before the end
    to.travel.value += seconds * 0.55;
    to.aspect.value = aspect;
    to.mouse.value.set(mouse.x * aspect, mouse.y, mouse.here);
    // Specks are sized so that together they just cover the coin.
    const pixels = (size.height * viewport.dpr * coinSize) / high;
    to.speck.value = Math.max(1.4, 3.35 * pixels * Math.sqrt(1 / placed.shine.length));

    halo.current.material.uniforms.time.value = state.time;
    halo.current.material.uniforms.power.value = (0.15 + 0.85 * formed ** 3 + 1.6 * state.flash) * Math.max(0, 1 - flight * 2.4);
    halo.current.position.copy(to.coinAt.value).setZ(-0.5);
    halo.current.scale.setScalar(coinSize);

    camera.position.x = mouse.x * 0.35;
    camera.position.y = mouse.y * 0.2;
    camera.lookAt(0, 0, -6);
  });

  return (
    <>
      <mesh ref={halo} material={glow} renderOrder={0}>
        <planeGeometry args={[8, 8]} />
      </mesh>
      <points ref={dust} geometry={shape} material={gold} frustumCulled={false} renderOrder={1} />
    </>
  );
}

export default function GoldDust({ prices, onReady, onSlow }: Signals & { prices: number[][] }) {
  const box = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState(true);
  const [small] = useState(() => window.innerWidth < 768);
  const [placed, setPlaced] = useState<Gold>();

  useEffect(() => {
    let left = false;
    placeGold(small ? 50_000 : 150_000, prices).then((gold) => !left && setPlaced(gold));
    return () => {
      left = true;
    };
  }, [prices, small]);

  // Stops drawing once you scroll past it.
  useEffect(() => {
    const watcher = new IntersectionObserver(([entry]) => setVisible(entry.isIntersecting));
    watcher.observe(box.current!);
    return () => watcher.disconnect();
  }, []);

  return (
    <div ref={box} aria-hidden="true" className="absolute inset-0">
      {placed && (
        <Canvas
          flat
          linear
          dpr={[1, small ? 2 : 1.5]}
          frameloop={visible ? "always" : "never"}
          gl={{ antialias: false, alpha: true, powerPreference: "high-performance" }}
          camera={{ fov: 40, near: 0.1, far: 90, position: [0, 0, 10] }}
        >
          <Scene placed={placed} onReady={onReady} onSlow={onSlow} />
        </Canvas>
      )}
    </div>
  );
}

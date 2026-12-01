import * as THREE from "three/webgpu";

// Demo mode: ?demo=1&t=<seconds> freezes the clock at t, so a screenshot at t is the same every run.
const query = new URLSearchParams(location.search);
const isDemo = query.get("demo") === "1";
const frozenSeconds = Number(query.get("t") ?? 0);
const prefersReducedMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;

const renderer = new THREE.WebGPURenderer({ antialias: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
document.body.append(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x0b0d12);
const camera = new THREE.PerspectiveCamera(50, 1, 0.1, 100);
camera.position.set(0, 0, 4);

// A node material: shaders for a real piece are written in TSL, never GLSL.
const cube = new THREE.Mesh(new THREE.BoxGeometry(1.4, 1.4, 1.4), new THREE.MeshNormalMaterial());
scene.add(cube);

// A frame is a pure function of the time it is given: no clock reads, no random, no frame deltas.
function drawFrame(seconds: number) {
  cube.rotation.set(seconds * 0.5, seconds * 0.8, 0);
  renderer.render(scene, camera);
}

function resize() {
  renderer.setSize(innerWidth, innerHeight);
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
}

await renderer.init();
resize();
addEventListener("resize", () => {
  resize();
  if (isDemo) drawFrame(frozenSeconds);
});

if (isDemo || prefersReducedMotion) {
  drawFrame(frozenSeconds);
} else {
  renderer.setAnimationLoop((milliseconds: number) => drawFrame(milliseconds / 1000));
}

// The ready signal: the first frame is on screen. Shot and check wait for it.
document.documentElement.dataset.ready = "true";

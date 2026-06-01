import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { CSS2DRenderer, CSS2DObject } from "three/addons/renderers/CSS2DRenderer.js";

let renderer;
let labelRenderer;
let scene;
let camera;
let controls;
let skyGroup;
let labelItems = [];

function initSky3d(containerId) {
  const container = document.getElementById(containerId);
  scene = new THREE.Scene();
  scene.background = new THREE.Color(0x03050a);

  camera = new THREE.PerspectiveCamera(65, container.clientWidth / container.clientHeight, 0.1, 2000);
  camera.position.set(0, 0, 0.1);

  renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.setPixelRatio(window.devicePixelRatio);
  renderer.setSize(container.clientWidth, container.clientHeight);
  container.appendChild(renderer.domElement);

  labelRenderer = new CSS2DRenderer();
  labelRenderer.setSize(container.clientWidth, container.clientHeight);
  labelRenderer.domElement.style.position = "absolute";
  labelRenderer.domElement.style.inset = "0";
  labelRenderer.domElement.style.pointerEvents = "none";
  container.style.position = "relative";
  container.appendChild(labelRenderer.domElement);

  controls = new OrbitControls(camera, renderer.domElement);
  controls.enablePan = false;
  controls.enableDamping = true;
  controls.rotateSpeed = -0.35;
  controls.minDistance = 0.1;
  controls.maxDistance = 0.1;
  controls.target.set(0, 0, -1);

  renderer.domElement.addEventListener("wheel", handleZoom, { passive: false });

  addSkySphere();
  addCompass();
  skyGroup = new THREE.Group();
  scene.add(skyGroup);

  window.addEventListener("resize", resizeSky3d);
  animate();
}

function addSkySphere() {
  const geometry = new THREE.SphereGeometry(600, 48, 32);
  const material = new THREE.MeshBasicMaterial({
    color: 0x07101f,
    side: THREE.BackSide
  });
  scene.add(new THREE.Mesh(geometry, material));
}

function addCompass() {
  const directions = [
    ["N", 0, 0, -540],
    ["E", 540, 0, 0],
    ["S", 0, 0, 540],
    ["W", -540, 0, 0]
  ];

  directions.forEach(([label, x, y, z]) => {
    const element = document.createElement("div");
    element.className = "space-label compass-label";
    element.textContent = label;
    const object = new CSS2DObject(element);
    object.position.set(x, y, z);
    scene.add(object);
  });
}

function updateSky3d(state) {
  if (!skyGroup) {
    return;
  }

  skyGroup.clear();
  labelItems = [];

  const stars = state.backgroundStars || [];
  const highlighted = state.highlighted || new Set();
  const constellationLines = state.constellationLines || {};
  const constellationNames = state.constellationNames || {};
  const starPositions = projectStars(stars);

  addStarField(starPositions);
  addSelectedConstellationLines(starPositions, highlighted, constellationLines, constellationNames);
  addPolarisMarker(starPositions);
}

function projectStars(stars) {
  return stars.map((star) => ({
    ...star,
    position: sphericalToVector(star.azimuth, star.altitude, 500)
  }));
}

function addStarField(stars) {
  const positions = [];
  const colors = [];
  const color = new THREE.Color();

  stars.forEach((star) => {
    positions.push(star.position.x, star.position.y, star.position.z);

    if (star.mag < 1.5) {
      color.setHex(0xfff7c7);
    } else if (star.mag < 3.5) {
      color.setHex(0xeaf6ff);
    } else {
      color.setHex(0x9fb5cf);
    }

    colors.push(color.r, color.g, color.b);
  });

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));

  const material = new THREE.PointsMaterial({
    size: 2.2,
    sizeAttenuation: false,
    vertexColors: true,
    transparent: true,
    opacity: 0.95
  });

  skyGroup.add(new THREE.Points(geometry, material));
}

function addSelectedConstellationLines(stars, highlighted, constellationLines, constellationNames) {
  highlighted.forEach((code) => {
    const definitions = constellationLines[code] || [];
    const byBayer = findBrightestByBayer(stars, code);
    const usedStars = new Set();

    definitions.forEach(([from, to]) => {
      const fromStar = byBayer.get(from);
      const toStar = byBayer.get(to);

      if (!fromStar || !toStar) {
        return;
      }

      usedStars.add(fromStar.id);
      usedStars.add(toStar.id);

      const geometry = new THREE.BufferGeometry().setFromPoints([fromStar.position, toStar.position]);
      const material = new THREE.LineBasicMaterial({
        color: 0xf7c873,
        transparent: true,
        opacity: 0.95
      });
      skyGroup.add(new THREE.Line(geometry, material));
    });

    stars
      .filter((star) => star.con === code && (usedStars.has(star.id) || star.mag <= 3.2))
      .forEach((star) => addBrightStar(star.position, 0xfff4bf, Math.max(2.8, 6 - star.mag * 0.55)));

    const anchor = [...byBayer.values()].sort((a, b) => a.mag - b.mag)[0];
    if (anchor) {
      addLabel(constellationNames[code] || code, anchor.position, "constellation-label", true);
    }
  });
}

function addPolarisMarker(stars) {
  const polaris = stars.find((star) => star.id === 11734 || star.name === "Polaris");

  if (!polaris) {
    return;
  }

  addBrightStar(polaris.position, 0xffffff, 6.5);
  addLabel("Gwiazda Polarna", polaris.position, "polaris-label", true);

  const ring = new THREE.RingGeometry(8, 10, 32);
  const material = new THREE.MeshBasicMaterial({
    color: 0xffffff,
    side: THREE.DoubleSide,
    transparent: true,
    opacity: 0.9
  });
  const marker = new THREE.Mesh(ring, material);
  marker.position.copy(polaris.position);
  marker.lookAt(0, 0, 0);
  skyGroup.add(marker);
}

function addBrightStar(position, color, size) {
  const geometry = new THREE.SphereGeometry(size, 16, 10);
  const material = new THREE.MeshBasicMaterial({ color });
  const mesh = new THREE.Mesh(geometry, material);
  mesh.position.copy(position);
  skyGroup.add(mesh);
}

function addLabel(text, position, className, forceVisible) {
  const element = document.createElement("div");
  element.className = `space-label ${className}`;
  element.textContent = text;
  element.style.opacity = forceVisible ? "1" : "0";

  const object = new CSS2DObject(element);
  object.position.copy(position.clone().multiplyScalar(1.02));
  skyGroup.add(object);
  labelItems.push({ element, forceVisible });
}

function sphericalToVector(azimuth, altitude, radius) {
  const az = THREE.MathUtils.degToRad(azimuth);
  const alt = THREE.MathUtils.degToRad(altitude);
  const horizontal = Math.cos(alt) * radius;

  return new THREE.Vector3(
    Math.sin(az) * horizontal,
    Math.sin(alt) * radius,
    -Math.cos(az) * horizontal
  );
}

function findBrightestByBayer(stars, code) {
  const byBayer = new Map();

  stars.forEach((star) => {
    if (star.con !== code || !star.bayer) {
      return;
    }

    const bayer = normalizeBayer(star.bayer);
    const previous = byBayer.get(bayer);

    if (!previous || star.mag < previous.mag) {
      byBayer.set(bayer, star);
    }
  });

  return byBayer;
}

function normalizeBayer(value) {
  return String(value || "").split("-")[0];
}

function resizeSky3d() {
  const container = document.getElementById("sky-3d");
  if (!container || !renderer) {
    return;
  }

  camera.aspect = container.clientWidth / container.clientHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(container.clientWidth, container.clientHeight);
  labelRenderer.setSize(container.clientWidth, container.clientHeight);
}

function handleZoom(event) {
  event.preventDefault();
  const nextFov = camera.fov + Math.sign(event.deltaY) * 4;
  camera.fov = THREE.MathUtils.clamp(nextFov, 24, 76);
  camera.updateProjectionMatrix();
}

function animate() {
  requestAnimationFrame(animate);
  controls.update();

  const showLabels = camera.fov < 48;
  labelItems.forEach((item) => {
    item.element.style.opacity = item.forceVisible || showLabels ? "1" : "0";
  });

  renderer.render(scene, camera);
  labelRenderer.render(scene, camera);
}

window.initSky3d = initSky3d;
window.updateSky3d = updateSky3d;

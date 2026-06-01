import * as THREE from "https://unpkg.com/three@0.165.0/build/three.module.js";

const canvas = document.querySelector("#scene");
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.shadowMap.enabled = true;

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x020606);
scene.fog = new THREE.FogExp2(0x07100f, 0.055);

const camera = new THREE.PerspectiveCamera(60, 1, 0.1, 120);
camera.position.set(0, 2.35, 8.1);

const ui = {
  night: document.querySelector("#night"),
  clock: document.querySelector("#clock"),
  warnings: document.querySelector("#warnings"),
  menu: document.querySelector("#menu"),
  ending: document.querySelector("#ending"),
  endingTitle: document.querySelector("#endingTitle"),
  endingText: document.querySelector("#endingText"),
  deathFx: document.querySelector("#deathFx"),
  deathText: document.querySelector("#deathText"),
  cameraCountdown: document.querySelector("#cameraCountdown"),
  start: document.querySelector("#start"),
  restart: document.querySelector("#restart"),
  fullscreen: document.querySelector("#fullscreen"),
  nightBreak: document.querySelector("#nightBreak"),
  nightBreakTitle: document.querySelector("#nightBreakTitle"),
  nightBreakText: document.querySelector("#nightBreakText"),
  nextNight: document.querySelector("#nextNight"),
  mute: document.querySelector("#mute")
};

const raycaster = new THREE.Raycaster();
const pointer = new THREE.Vector2();
const interactables = [];
const gauges = {};
const dashButtons = {};
const gaugeLabels = [];
const textureLoader = new THREE.TextureLoader();
const watcherFaceTexture = textureLoader.load("./watcher-face.jpg");
watcherFaceTexture.offset.set(0.2, 0.2);
watcherFaceTexture.repeat.set(0.6, 0.6);

const audio = {
  ctx: null,
  master: null,
  hum: null,
  drone: null,
  noise: null,
  noiseFilter: null,
  noiseGain: null,
  stepBuffer: null,
  doorScreamBuffer: null,
  killScreamBuffer: null,
  watcherSpawnBuffer: null,
  leechLoopBuffer: null,
  hourRandomBuffer: null,
  menuMusicBuffer: null,
  menuMusicSource: null,
  menuMusicGain: null,
  leechLoopSource: null,
  leechLoopGain: null,
  loadingStepBuffer: false,
  loadingDoorScreamBuffer: false,
  loadingKillScreamBuffer: false,
  loadingWatcherSpawnBuffer: false,
  loadingLeechLoopBuffer: false,
  loadingHourRandomBuffer: false,
  loadingMenuMusicBuffer: false,
  muted: false,
  started: false,
  lastAlarm: 0,
  lastWhisper: 0,
  lastHeartbeat: 0,
  lastSquish: 0
};

const state = {
  mode: "menu",
  night: 1,
  time: 0,
  lastHour: 0,
  forcedNight4Leech: false,
  heat: 30,
  pressure: 34,
  radiation: 6,
  power: 100,
  leftDoor: false,
  rightDoor: false,
  cameraSweep: 0,
  cameraHold: false,
  cameraHoldTime: 0,
  watcherWindowX: 0,
  watcherWindowY: 1.45,
  indicatorLight: 0,
  indicatorCooldown: 0,
  purgeCooldown: 0,
  entities: {
    stalker: 0,
    crawler: 0,
    watcher: 0,
    reactor: 0,
    leech: 0
  },
  entityCooldowns: {
    stalker: 6,
    crawler: 14,
    watcher: 22,
    reactor: 30,
    leech: 36
  },
  activeEntity: "",
  pendingNight: 1,
  deathType: "",
  deathTimer: 0,
  message: "Main menu. Start when ready."
};

const mats = {
  concrete: new THREE.MeshStandardMaterial({ color: 0x28302f, roughness: 0.82 }),
  metal: new THREE.MeshStandardMaterial({ color: 0x1a2425, roughness: 0.55, metalness: 0.45 }),
  console: new THREE.MeshStandardMaterial({ color: 0x101817, roughness: 0.7 }),
  button: new THREE.MeshStandardMaterial({ color: 0x17302e, roughness: 0.4, metalness: 0.25 }),
  buttonHot: new THREE.MeshStandardMaterial({ color: 0x4a1717, emissive: 0x4d0909, emissiveIntensity: 0.6 }),
  gaugeBack: new THREE.MeshStandardMaterial({ color: 0x08100f, roughness: 0.8 }),
  door: new THREE.MeshStandardMaterial({ color: 0x374344, emissive: 0x101818, emissiveIntensity: 0.18, roughness: 0.62, metalness: 0.5 }),
  doorStripe: new THREE.MeshStandardMaterial({ color: 0x7a2020, emissive: 0x3a0505, emissiveIntensity: 0.55, roughness: 0.72 }),
  glowGreen: new THREE.MeshStandardMaterial({ color: 0x4cf28d, emissive: 0x1ec95a, emissiveIntensity: 1.7 }),
  glowAmber: new THREE.MeshStandardMaterial({ color: 0xffbf4b, emissive: 0xd06f20, emissiveIntensity: 1.4 }),
  glowRed: new THREE.MeshStandardMaterial({ color: 0xff4545, emissive: 0xe01616, emissiveIntensity: 1.8 }),
  dark: new THREE.MeshStandardMaterial({ color: 0x030606, roughness: 0.95 }),
  stalker: new THREE.MeshStandardMaterial({ color: 0x230606, emissive: 0x090000, emissiveIntensity: 0.35, roughness: 0.95 }),
  crawler: new THREE.MeshStandardMaterial({ color: 0x2b0705, emissive: 0x090000, emissiveIntensity: 0.32, roughness: 0.96 }),
  watcher: new THREE.MeshStandardMaterial({ color: 0xc7c0b6, emissive: 0x1c1815, emissiveIntensity: 0.18, roughness: 0.92 }),
  reactor: new THREE.MeshStandardMaterial({ color: 0x2a0804, emissive: 0x0a0100, emissiveIntensity: 0.34, roughness: 0.95 })
};

function box(name, size, pos, mat) {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(...size), mat);
  mesh.name = name;
  mesh.position.set(...pos);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  scene.add(mesh);
  return mesh;
}

function label(text, pos, size = 0.38, color = "#dff8ef") {
  const canvasLabel = document.createElement("canvas");
  canvasLabel.width = 512;
  canvasLabel.height = 128;
  const ctx = canvasLabel.getContext("2d");
  ctx.clearRect(0, 0, canvasLabel.width, canvasLabel.height);
  ctx.fillStyle = color;
  ctx.font = "bold 44px Arial";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(text, 256, 64);
  const texture = new THREE.CanvasTexture(canvasLabel);
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: texture, transparent: true }));
  sprite.position.set(...pos);
  sprite.scale.set(size * 3.2, size * 0.8, 1);
  scene.add(sprite);
  return sprite;
}

function makeButton(id, text, x, z, color = 0x17302e) {
  const mat = new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: 0.35, roughness: 0.38, metalness: 0.2 });
  const button = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.2, 0.44), mat);
  button.name = text;
  button.position.set(x, 1.44, z);
  button.castShadow = true;
  button.userData.action = id;
  scene.add(button);
  interactables.push(button);
  label(text, [x, 1.78, z + 0.08], 0.18);
  dashButtons[id] = button;
  return button;
}

function makeGauge(id, text, x, y, color) {
  box(`${text} wall gauge`, [2.08, 0.84, 0.08], [x, y, -6.0], mats.gaugeBack);
  const fill = new THREE.Mesh(new THREE.BoxGeometry(1.62, 0.24, 0.08), new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: 2.2 }));
  fill.position.set(x, y - 0.1, -5.88);
  fill.scale.x = 0.05;
  scene.add(fill);
  const textLabel = label(text, [x, y + 0.44, -5.76], 0.52);
  gaugeLabels.push(textLabel);
  gauges[id] = fill;
}

function makeEntity(type, x, y, z) {
  const group = new THREE.Group();
  const mat = mats[type];
  const eyeMat = new THREE.MeshStandardMaterial({ color: type === "watcher" ? 0x0b0a09 : 0x120202, emissive: 0x000000, emissiveIntensity: 0 });
  const darkMat = new THREE.MeshStandardMaterial({ color: 0x070101, emissive: 0x070000, emissiveIntensity: 0.55, roughness: 1 });
  const wetBlack = new THREE.MeshStandardMaterial({ color: 0x0b0202, emissive: 0x120000, emissiveIntensity: 0.35, roughness: 0.58, metalness: 0.12 });
  const body = new THREE.Mesh(new THREE.CapsuleGeometry(type === "crawler" ? 0.2 : 0.24, type === "crawler" ? 1.0 : 1.62, 7, 14), mat);
  const chest = new THREE.Mesh(new THREE.SphereGeometry(type === "watcher" ? 0.34 : 0.28, 16, 10), mat);
  const head = new THREE.Mesh(new THREE.SphereGeometry(type === "watcher" ? 0.27 : 0.2, 16, 10), mat);
  const jaw = new THREE.Mesh(new THREE.BoxGeometry(0.19, 0.13, 0.16), darkMat);
  jaw.visible = type !== "watcher";
  const leftEye = new THREE.Mesh(new THREE.SphereGeometry(0.052, 12, 8), eyeMat);
  const rightEye = leftEye.clone();
  const parts = { leftLeg: null, rightLeg: null, leftArm: null, rightArm: null, jaw };

  body.position.y = type === "crawler" ? 0.5 : 0.9;
  body.scale.set(type === "crawler" ? 0.72 : 0.58, 1.08, 0.62);
  chest.position.y = type === "crawler" ? 0.86 : 1.32;
  chest.scale.set(type === "watcher" ? 0.28 : 0.44, type === "watcher" ? 1.75 : 1.25, type === "watcher" ? 0.24 : 0.36);
  head.position.y = type === "crawler" ? 1.22 : 1.95;
  head.scale.set(type === "watcher" ? 0.48 : 0.68, type === "watcher" ? 1.28 : 0.86, type === "watcher" ? 0.6 : 0.8);
  jaw.position.set(0, head.position.y - 0.17, 0.27);
  leftEye.position.set(-0.11, head.position.y + 0.05, 0.25);
  rightEye.position.set(0.11, head.position.y + 0.05, 0.25);

  const limbGeo = new THREE.CapsuleGeometry(0.045, type === "crawler" ? 0.82 : 1.12, 5, 8);
  parts.leftArm = new THREE.Mesh(limbGeo, mat);
  parts.rightArm = new THREE.Mesh(limbGeo, mat);
  parts.leftLeg = new THREE.Mesh(limbGeo, mat);
  parts.rightLeg = new THREE.Mesh(limbGeo, mat);
  parts.leftArm.position.set(-0.26, type === "crawler" ? 0.68 : 1.05, 0.02);
  parts.rightArm.position.set(0.26, type === "crawler" ? 0.68 : 1.05, 0.02);
  parts.leftLeg.position.set(-0.11, type === "crawler" ? 0.13 : 0.22, 0.02);
  parts.rightLeg.position.set(0.11, type === "crawler" ? 0.13 : 0.22, 0.02);
  parts.leftArm.rotation.z = 0.24;
  parts.rightArm.rotation.z = -0.24;

  for (let i = 0; i < 9; i++) {
    if (type === "watcher") continue;
    const patch = new THREE.Mesh(new THREE.SphereGeometry(0.035 + (i % 3) * 0.025, 8, 6), i % 2 ? wetBlack : darkMat);
    patch.scale.set(1.9, 0.45 + Math.random() * 0.7, 0.22);
    patch.position.set((Math.random() - 0.5) * 0.36, 0.42 + Math.random() * 1.42, 0.18 + Math.random() * 0.08);
    patch.rotation.z = (Math.random() - 0.5) * 1.1;
    group.add(patch);
  }

  for (let i = 0; i < 5; i++) {
    if (type === "watcher") continue;
    const spine = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.16 + Math.random() * 0.16, 0.03), wetBlack);
    spine.position.set((Math.random() - 0.5) * 0.18, 0.8 + Math.random() * 0.9, -0.22);
    spine.rotation.z = (Math.random() - 0.5) * 0.5;
    group.add(spine);
  }

  group.add(body, chest, head, jaw, leftEye, rightEye, parts.leftArm, parts.rightArm, parts.leftLeg, parts.rightLeg);
  group.userData.parts = parts;
  group.userData.baseY = y;
  group.userData.type = type;
  group.userData.phase = Math.random() * Math.PI * 2;
  group.userData.speed = 0.65 + Math.random() * 0.55;
  if (type === "crawler" || type === "stalker") group.rotation.x = -0.5;
  if (type === "watcher") {
    const faceMat = new THREE.MeshBasicMaterial({ map: watcherFaceTexture, transparent: false });
    const face = new THREE.Mesh(new THREE.PlaneGeometry(0.82, 0.82), faceMat);
    face.position.set(0, 1.45, 0.31);
    group.add(face);
    body.visible = false;
    chest.visible = false;
    head.visible = false;
    leftEye.visible = false;
    rightEye.visible = false;
    parts.leftArm.visible = false;
    parts.rightArm.visible = false;
    parts.leftLeg.visible = false;
    parts.rightLeg.visible = false;
  }
  group.position.set(x, y, z);
  group.visible = false;
  scene.add(group);
  return group;
}

function makeLeechEntity() {
  const group = new THREE.Group();
  const shellMat = new THREE.MeshStandardMaterial({ color: 0x210807, emissive: 0x080000, emissiveIntensity: 0.45, roughness: 0.74 });
  const jointMat = new THREE.MeshStandardMaterial({ color: 0x090606, emissive: 0x1f0000, emissiveIntensity: 0.5, roughness: 0.68 });
  const fangMat = new THREE.MeshStandardMaterial({ color: 0x6b1a16, emissive: 0x550000, emissiveIntensity: 0.7, roughness: 0.55 });
  const glowMat = new THREE.MeshStandardMaterial({ color: 0xff1f18, emissive: 0xff0800, emissiveIntensity: 2.2, roughness: 0.3 });

  const body = new THREE.Mesh(new THREE.SphereGeometry(0.58, 28, 20), shellMat);
  body.scale.set(1.28, 0.58, 0.92);
  group.add(body);

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.34, 20, 14), shellMat);
  head.position.set(0.54, -0.02, 0);
  head.scale.set(0.85, 0.62, 0.82);
  group.add(head);

  const mandibles = [];
  for (let i = 0; i < 2; i++) {
    const fang = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.36, 8), fangMat);
    fang.position.set(0.78, -0.15, i ? 0.14 : -0.14);
    fang.rotation.z = -Math.PI / 2;
    fang.rotation.y = i ? -0.36 : 0.36;
    group.add(fang);
    mandibles.push(fang);
  }

  const glowSpots = [];
  const spotPositions = [
    [-0.38, 0.2, -0.28], [-0.05, 0.24, -0.34], [0.28, 0.18, -0.28],
    [-0.42, 0.22, 0.26], [-0.08, 0.26, 0.34], [0.26, 0.18, 0.26],
    [0.54, 0.13, 0]
  ];
  for (const [x, y, z] of spotPositions) {
    const spot = new THREE.Mesh(new THREE.SphereGeometry(0.06, 12, 8), glowMat.clone());
    spot.position.set(x, y, z);
    group.add(spot);
    glowSpots.push(spot);
  }

  const limbs = [];
  for (let i = 0; i < 8; i++) {
    const root = new THREE.Group();
    const side = i < 4 ? -1 : 1;
    const row = i % 4;
    root.position.set(0.32 - row * 0.26, -0.08, side * (0.34 + row * 0.03));
    root.rotation.y = side * (0.72 + row * 0.16);
    for (let j = 0; j < 3; j++) {
      const segment = new THREE.Mesh(new THREE.CapsuleGeometry(0.045 - j * 0.006, 0.72 - j * 0.07, 5, 7), j === 0 ? jointMat : shellMat);
      segment.position.set(0.05 + j * 0.1, -0.06 - j * 0.12, side * (0.38 + j * 0.42));
      segment.rotation.x = 1.08 + j * 0.4;
      segment.rotation.y = side * (0.2 + j * 0.18);
      segment.rotation.z = side * (0.64 + j * 0.34) * (j % 2 === 0 ? 1 : -1);
      root.add(segment);
    }
    limbs.push(root);
    group.add(root);
  }

  const leechLight = new THREE.PointLight(0xff1208, 1.6, 4.4);
  leechLight.position.set(0, 0.15, 0.2);
  group.add(leechLight);
  group.position.set(-2.8, 2.28, -4.35);
  group.visible = false;
  group.scale.setScalar(1.45);
  group.userData.baseY = 2.28;
  group.userData.phase = Math.random() * Math.PI * 2;
  group.userData.limbs = limbs;
  group.userData.glowSpots = glowSpots;
  group.userData.glowLight = leechLight;
  group.userData.mandibles = mandibles;
  scene.add(group);
  return group;
}

box("floor", [18, 0.25, 16], [0, -0.15, 0], mats.concrete);
box("ceiling", [18, 0.25, 16], [0, 5.2, 0], mats.concrete);
box("back wall", [18, 5.4, 0.3], [0, 2.5, -6.4], mats.concrete);
box("left wall", [0.3, 5.4, 16], [-8.7, 2.5, 0], mats.concrete);
box("right wall", [0.3, 5.4, 16], [8.7, 2.5, 0], mats.concrete);
box("left access", [2.8, 4.2, 0.35], [-6.7, 1.95, 2.8], mats.dark);
box("right access", [2.8, 4.2, 0.35], [6.7, 1.95, 2.8], mats.dark);
box("reactor window", [3.5, 2.6, 0.15], [0, 2.45, -6.15], mats.dark);

const doors = {
  leftDoor: new THREE.Group(),
  rightDoor: new THREE.Group()
};

function makeBlastDoor(group, x) {
  const slab = new THREE.Mesh(new THREE.BoxGeometry(2.25, 3.7, 0.34), mats.door);
  const stripeA = new THREE.Mesh(new THREE.BoxGeometry(2.0, 0.18, 0.36), mats.doorStripe);
  const stripeB = stripeA.clone();
  slab.castShadow = slab.receiveShadow = true;
  stripeA.position.y = 0.72;
  stripeB.position.y = -0.72;
  group.add(slab, stripeA, stripeB);
  group.position.set(x, 4.65, 1.45);
  scene.add(group);
}

makeBlastDoor(doors.leftDoor, -4.75);
makeBlastDoor(doors.rightDoor, 4.75);

const desk = box("operator dash", [6.95, 0.86, 2.16], [0, 0.46, 3.12], mats.console);
desk.rotation.x = -0.08;

makeGauge("heat", "HEAT", -3.3, 4.12, 0xff615f);
makeGauge("pressure", "PRESS", -1.1, 4.12, 0xffcb66);
makeGauge("radiation", "RAD", 1.1, 4.12, 0x61e39f);
makeGauge("power", "POWER", 3.3, 4.12, 0x7db7ff);

makeButton("coolant", "COOLANT", -3.35, 3.24, 0x123d39);
makeButton("vent", "VENT", -2.5, 3.24, 0x3a2b12);
makeButton("scrub", "SCRUB", -1.65, 3.24, 0x123821);
makeButton("leftDoor", "L DOOR", -0.8, 3.24, 0x26313a);
makeButton("rightDoor", "R DOOR", 0.05, 3.24, 0x26313a);
makeButton("camera", "CAMERA", 0.9, 3.24, 0x1b2447);
makeButton("purge", "PURGE", 1.75, 3.24, 0x471818);
makeButton("light", "LIGHT", 2.6, 3.24, 0x334047);
makeButton("boost", "BOOST", 3.45, 3.24, 0x47370f);

for (let i = 0; i < 5; i++) {
  box("wall monitor", [2.3, 1.15, 0.14], [-5.2 + i * 2.6, 2.7, -6.18], i === 2 ? mats.glowAmber : mats.metal);
}

const rods = [];
for (let i = 0; i < 7; i++) {
  const rod = box("control rod", [0.18, 2.0, 0.18], [-3 + i, 2.05, -4.7], mats.metal);
  rods.push(rod);
}

const entities = {
  stalker: makeEntity("stalker", -4.35, 0.9, 1.1),
  crawler: makeEntity("crawler", 4.35, 0.55, 1.1),
  watcher: makeEntity("watcher", 0, 1.45, -5.85),
  reactor: makeEntity("reactor", 0, 0.75, -5.35),
  leech: makeLeechEntity()
};

const hemi = new THREE.HemisphereLight(0x759d93, 0x020303, 0.45);
scene.add(hemi);
const alarmLight = new THREE.PointLight(0xff4040, 0.2, 16);
alarmLight.position.set(0, 4.6, 0.5);
scene.add(alarmLight);
const greenLight = new THREE.PointLight(0x48ffc0, 0.9, 11);
greenLight.position.set(0, 2.3, 2.2);
scene.add(greenLight);
const dashLight = new THREE.PointLight(0xc7fff0, 0.75, 7);
dashLight.position.set(0, 2.0, 4.5);
scene.add(dashLight);
const gaugeLight = new THREE.PointLight(0xd8fff4, 0.9, 8);
gaugeLight.position.set(0, 4.25, -3.8);
scene.add(gaugeLight);
const backLight = new THREE.PointLight(0x6fa8ff, 0.6, 9);
backLight.position.set(0, 3.4, -5.5);
scene.add(backLight);
const overheadWorkLight = new THREE.PointLight(0xffffff, 0, 18);
overheadWorkLight.position.set(0, 5.0, 1.2);
scene.add(overheadWorkLight);
const showcaseLeechLight = new THREE.PointLight(0xffffff, 0, 6);
showcaseLeechLight.position.set(0, 3.4, 1.5);
scene.add(showcaseLeechLight);

function ensureAudio() {
  if (audio.ctx) {
    if (audio.ctx.state === "suspended") audio.ctx.resume();
    return;
  }
  audio.started = true;
  audio.ctx = new (window.AudioContext || window.webkitAudioContext)();
  audio.master = audio.ctx.createGain();
  audio.master.gain.value = audio.muted ? 0 : 0.34;
  audio.master.connect(audio.ctx.destination);

  audio.hum = audio.ctx.createOscillator();
  audio.hum.type = "sine";
  audio.hum.frequency.value = 54;
  const humGain = audio.ctx.createGain();
  humGain.gain.value = 0.24;
  audio.hum.connect(humGain).connect(audio.master);
  audio.hum.start();

  audio.drone = audio.ctx.createOscillator();
  audio.drone.type = "sawtooth";
  audio.drone.frequency.value = 29;
  const droneFilter = audio.ctx.createBiquadFilter();
  droneFilter.type = "lowpass";
  droneFilter.frequency.value = 170;
  const droneGain = audio.ctx.createGain();
  droneGain.gain.value = 0.07;
  audio.drone.connect(droneFilter).connect(droneGain).connect(audio.master);
  audio.drone.start();

  const samples = audio.ctx.sampleRate * 2;
  const buffer = audio.ctx.createBuffer(1, samples, audio.ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < samples; i++) data[i] = Math.random() * 2 - 1;
  audio.noise = audio.ctx.createBufferSource();
  audio.noise.buffer = buffer;
  audio.noise.loop = true;
  audio.noiseFilter = audio.ctx.createBiquadFilter();
  audio.noiseFilter.type = "bandpass";
  audio.noiseFilter.frequency.value = 620;
  audio.noiseGain = audio.ctx.createGain();
  audio.noiseGain.gain.value = 0.025;
  audio.noise.connect(audio.noiseFilter).connect(audio.noiseGain).connect(audio.master);
  audio.noise.start();

  loadAudioSample("stepBuffer", "loadingStepBuffer", "./squishy-noises.mp3");
  loadAudioSample("doorScreamBuffer", "loadingDoorScreamBuffer", "./scream_7.mp3");
  loadAudioSample("killScreamBuffer", "loadingKillScreamBuffer", "./missour-kraebs.mp3");
  loadAudioSample("watcherSpawnBuffer", "loadingWatcherSpawnBuffer", "./scary_LlwETAy.mp3");
  loadAudioSample("leechLoopBuffer", "loadingLeechLoopBuffer", "./leech-loop.mp3");
  loadAudioSample("hourRandomBuffer", "loadingHourRandomBuffer", "./hour-random.mp3");
  loadAudioSample("menuMusicBuffer", "loadingMenuMusicBuffer", "./do-not-open.mp3");
}

function loadAudioSample(bufferKey, loadingKey, url) {
  if (!audio.ctx || audio[bufferKey] || audio[loadingKey]) return;
  audio[loadingKey] = true;
  fetch(url)
    .then((response) => response.arrayBuffer())
    .then((data) => audio.ctx.decodeAudioData(data))
    .then((buffer) => {
      audio[bufferKey] = buffer;
    })
    .catch(() => {
      audio[bufferKey] = null;
    })
    .finally(() => {
      audio[loadingKey] = false;
    });
}

function playSample(bufferKey, volume = 0.2, playbackRate = 1, filterFrequency = null) {
  ensureAudio();
  if (audio.muted || !audio[bufferKey]) return false;
  const source = audio.ctx.createBufferSource();
  const gain = audio.ctx.createGain();
  source.buffer = audio[bufferKey];
  source.playbackRate.value = playbackRate;
  gain.gain.value = volume;
  if (filterFrequency) {
    const filter = audio.ctx.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.value = filterFrequency;
    source.connect(filter).connect(gain).connect(audio.master);
  } else {
    source.connect(gain).connect(audio.master);
  }
  source.start();
  return true;
}

function startMenuMusic() {
  ensureAudio();
  if (audio.muted) return;
  if (!audio.menuMusicBuffer) {
    loadAudioSample("menuMusicBuffer", "loadingMenuMusicBuffer", "./do-not-open.mp3");
    return;
  }
  if (audio.menuMusicSource) return;
  audio.menuMusicSource = audio.ctx.createBufferSource();
  audio.menuMusicGain = audio.ctx.createGain();
  audio.menuMusicSource.buffer = audio.menuMusicBuffer;
  audio.menuMusicSource.loop = true;
  audio.menuMusicGain.gain.value = 0.16;
  audio.menuMusicSource.connect(audio.menuMusicGain).connect(audio.master);
  audio.menuMusicSource.start();
}

function stopMenuMusic() {
  if (!audio.menuMusicSource) return;
  try {
    audio.menuMusicSource.stop();
  } catch {}
  audio.menuMusicSource = null;
  audio.menuMusicGain = null;
}

function startLeechLoop() {
  ensureAudio();
  if (audio.muted || audio.leechLoopSource) return;
  if (!audio.leechLoopBuffer) {
    loadAudioSample("leechLoopBuffer", "loadingLeechLoopBuffer", "./leech-loop.mp3");
    return;
  }
  audio.leechLoopSource = audio.ctx.createBufferSource();
  audio.leechLoopGain = audio.ctx.createGain();
  audio.leechLoopSource.buffer = audio.leechLoopBuffer;
  audio.leechLoopSource.loop = true;
  audio.leechLoopGain.gain.value = 0.22;
  audio.leechLoopSource.connect(audio.leechLoopGain).connect(audio.master);
  audio.leechLoopSource.start();
}

function stopLeechLoop() {
  if (!audio.leechLoopSource) return;
  try {
    audio.leechLoopSource.stop();
  } catch {}
  audio.leechLoopSource = null;
  audio.leechLoopGain = null;
}

function updateLeechLoop() {
  if (state.mode === "playing" && state.entities.leech > 0) startLeechLoop();
  else stopLeechLoop();
}

function watcherSpawnSting() {
  if (Math.random() > 0.3) return;
  if (!playSample("watcherSpawnBuffer", 0.46, 0.96 + Math.random() * 0.08, 5200)) {
    loadAudioSample("watcherSpawnBuffer", "loadingWatcherSpawnBuffer", "./scary_LlwETAy.mp3");
  }
}

function hourlyRandomSound() {
  if (!playSample("hourRandomBuffer", 0.58, 0.98 + Math.random() * 0.04, 5200)) {
    loadAudioSample("hourRandomBuffer", "loadingHourRandomBuffer", "./hour-random.mp3");
  }
}

function randomizeWatcherWindowSpot() {
  let x = THREE.MathUtils.randFloat(-1.35, 1.35);
  if (Math.abs(x) < 0.32) x += x < 0 ? -0.48 : 0.48;
  state.watcherWindowX = THREE.MathUtils.clamp(x, -1.35, 1.35);
  state.watcherWindowY = THREE.MathUtils.randFloat(1.1, 2.2);
}

function setMuted(muted) {
  audio.muted = muted;
  ui.mute.textContent = muted ? "Sound On" : "Mute Sound";
  ui.mute.classList.toggle("danger", muted);
  if (audio.master) audio.master.gain.setTargetAtTime(muted ? 0 : 0.34, audio.ctx.currentTime, 0.04);
  if (muted) stopLeechLoop();
}

function tone(freq, duration, type = "sine", volume = 0.18, slideTo = null) {
  ensureAudio();
  if (audio.muted) return;
  const now = audio.ctx.currentTime;
  const osc = audio.ctx.createOscillator();
  const gain = audio.ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, now);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(1, slideTo), now + duration);
  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.exponentialRampToValueAtTime(volume, now + 0.015);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
  osc.connect(gain).connect(audio.master);
  osc.start(now);
  osc.stop(now + duration + 0.03);
}

function burst(duration = 0.2, volume = 0.18, filter = 900) {
  ensureAudio();
  if (audio.muted) return;
  const now = audio.ctx.currentTime;
  const samples = Math.max(1, Math.floor(audio.ctx.sampleRate * duration));
  const buffer = audio.ctx.createBuffer(1, samples, audio.ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < samples; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / samples);
  const src = audio.ctx.createBufferSource();
  const band = audio.ctx.createBiquadFilter();
  const gain = audio.ctx.createGain();
  band.type = "bandpass";
  band.frequency.value = filter;
  gain.gain.value = volume;
  src.buffer = buffer;
  src.connect(band).connect(gain).connect(audio.master);
  src.start(now);
}

function nuclearAlarm() {
  ensureAudio();
  if (audio.muted) return;
  for (let i = 0; i < 7; i++) {
    setTimeout(() => {
      tone(880, 0.18, "square", 0.2);
      setTimeout(() => tone(440, 0.24, "square", 0.18), 210);
    }, i * 700);
  }
}

function squishSound(now, intensity = 1) {
  if (!audio.ctx || audio.muted || now - audio.lastSquish < 1.8) return;
  audio.lastSquish = now;
  if (!audio.stepBuffer) {
    loadAudioSample("stepBuffer", "loadingStepBuffer", "./squishy-noises.mp3");
    return;
  }
  playSample("stepBuffer", Math.min(0.34, 0.16 * intensity), 0.72 + Math.random() * 0.16, 1250);
}

function cameraStartSound() {
  ensureAudio();
  if (audio.muted) return;
  tone(240, 0.32, "sawtooth", 0.24, 540);
  setTimeout(() => tone(880, 0.18, "square", 0.18, 520), 90);
  burst(0.32, 0.22, 1700);
}

function screechSound() {
  ensureAudio();
  if (audio.muted) return;
  tone(1450, 0.65, "sawtooth", 0.2, 360);
  setTimeout(() => tone(980, 0.42, "square", 0.14, 240), 120);
  burst(0.34, 0.16, 2300);
}

function lowVibrationSound() {
  ensureAudio();
  if (audio.muted) return;
  tone(38, 1.25, "sawtooth", 0.18, 31);
  setTimeout(() => tone(51, 0.9, "triangle", 0.11, 43), 160);
}

function woundedScream() {
  ensureAudio();
  if (audio.muted) return;
  if (playSample("doorScreamBuffer", 1.44, 0.94 + Math.random() * 0.08, 3600)) return;
  loadAudioSample("doorScreamBuffer", "loadingDoorScreamBuffer", "./scream_7.mp3");
  tone(760, 0.95, "sawtooth", 0.66, 1180);
  setTimeout(() => tone(1320, 0.55, "square", 0.48, 520), 180);
  setTimeout(() => burst(0.55, 0.54, 1900), 260);
}

function killScream() {
  ensureAudio();
  if (audio.muted) return;
  if (playSample("killScreamBuffer", 1.86, 0.96 + Math.random() * 0.06, 4200)) return;
  loadAudioSample("killScreamBuffer", "loadingKillScreamBuffer", "./missour-kraebs.mp3");
  burst(0.75, 1.05, 840);
  tone(95, 0.65, "sawtooth", 0.78, 34);
}

function resetNightValues(night) {
  state.time = 0;
  state.lastHour = 0;
  state.forcedNight4Leech = false;
  state.heat = 26 + night * 3;
  state.pressure = 30 + night * 3;
  state.radiation = 4 + night * 3;
  state.power = 100;
  state.leftDoor = false;
  state.rightDoor = false;
  state.cameraSweep = 0;
  state.cameraHold = false;
  state.cameraHoldTime = 0;
  state.watcherWindowX = 0;
  state.watcherWindowY = 1.45;
  state.indicatorLight = 0;
  state.indicatorCooldown = 0;
  state.purgeCooldown = 0;
  state.activeEntity = "";
  for (const key of Object.keys(state.entities)) state.entities[key] = 0;
  state.entityCooldowns.stalker = 6;
  state.entityCooldowns.crawler = 14;
  state.entityCooldowns.watcher = 22;
  state.entityCooldowns.reactor = night >= 2 ? 28 : 999;
  state.entityCooldowns.leech = night >= 2 ? 34 : 999;
}

function clearEntities() {
  state.activeEntity = "";
  for (const key of Object.keys(state.entities)) state.entities[key] = 0;
  stopLeechLoop();
  for (const group of Object.values(entities)) {
    group.visible = false;
    group.scale.setScalar(1);
  }
}

function startGame() {
  ensureAudio();
  setMuted(audio.muted);
  stopMenuMusic();
  state.mode = "playing";
  state.night = 1;
  state.deathType = "";
  state.deathTimer = 0;
  resetNightValues(1);
  state.message = "Night 1: slow activity. Learn the dash and keep the core stable.";
  if (new URLSearchParams(window.location.search).has("showLeech")) {
    state.night = 4;
    state.time = 31.8;
    state.activeEntity = "leech";
    state.entities.leech = 72;
    state.entityCooldowns.leech = 999;
    state.message = "Ceiling leech preview.";
  }
  ui.menu.classList.add("hidden");
  ui.ending.classList.add("hidden");
  ui.nightBreak.classList.add("hidden");
  ui.deathFx.className = "death hidden";
  tone(180, 0.35, "sawtooth", 0.14, 92);
}

function showMenu() {
  state.mode = "menu";
  clearEntities();
  ui.menu.classList.remove("hidden");
  ui.ending.classList.add("hidden");
  ui.nightBreak.classList.add("hidden");
  ui.deathFx.className = "death hidden";
  state.message = "Main menu. Start when ready.";
  startMenuMusic();
}

function completeNight() {
  state.mode = "between";
  state.pendingNight = state.night + 1;
  clearEntities();
  state.leftDoor = false;
  state.rightDoor = false;
  state.cameraSweep = 0;
  state.cameraHold = false;
  state.cameraHoldTime = 0;
  state.message = `Night ${state.night} complete. The lights are back on.`;
  ui.nightBreakTitle.textContent = `Night ${state.night} Complete`;
  ui.nightBreakText.textContent = `The lights come back on. Start Night ${state.pendingNight} when you are ready.`;
  ui.nextNight.textContent = `Start Night ${state.pendingNight}`;
  ui.nightBreak.classList.remove("hidden");
  tone(320, 0.2, "triangle", 0.08, 480);
}

function startNextNight() {
  if (state.mode !== "between") return;
  state.night = state.pendingNight;
  resetNightValues(state.night);
  state.mode = "playing";
  state.message = `Night ${state.night}: activity increased. Watch the reactor.`;
  ui.nightBreak.classList.add("hidden");
  tone(180, 0.35, "sawtooth", 0.12, 92);
}

function triggerDeath(type, text) {
  if (state.mode === "dying" || state.mode === "ended") return;
  state.mode = "dying";
  state.deathType = type;
  state.deathTimer = 0;
  state.message = text;
  ui.deathText.textContent = text;
  ui.deathFx.className = `death ${type}`;
  if (type !== "power") nuclearAlarm();
  if (type === "entity" || type === "reactor") {
    killScream();
  } else if (type === "pressure") {
    burst(1, 0.45, 380);
    tone(58, 1, "sawtooth", 0.28, 22);
  } else if (type === "power") {
    tone(115, 1.4, "triangle", 0.22, 22);
  } else {
    burst(0.9, 0.25, type === "radiation" ? 1300 : 620);
    tone(170, 1.2, "sawtooth", 0.18, 44);
  }
}

function finishDeath() {
  state.mode = "ended";
  ui.deathFx.className = "death hidden";
  ui.endingTitle.textContent = "Shift Terminated";
  ui.endingText.textContent = state.message;
  ui.ending.classList.remove("hidden");
}

function winGame() {
  state.mode = "ended";
  ui.endingTitle.textContent = "All Five Nights Survived";
  ui.endingText.textContent = "The final siren faded at 6 AM. The plant is still standing.";
  ui.ending.classList.remove("hidden");
  tone(392, 0.2, "triangle", 0.12);
  setTimeout(() => tone(523, 0.45, "triangle", 0.14), 230);
}

function useSystem(system) {
  if (state.mode !== "playing" || state.power <= 0) return;
  const button = dashButtons[system];
  if (button) {
    button.position.y = 1.32;
    setTimeout(() => { button.position.y = 1.44; }, 120);
  }
  tone(520, 0.055, "square", 0.08, 310);

  if (system === "coolant") {
    burst(0.28, 0.09, 580);
    state.heat -= 20;
    state.pressure += 6;
    state.power -= 4;
    state.message = "Coolant injected. Heat falling, pressure rising.";
  }
  if (system === "vent") {
    burst(0.42, 0.14, 1100);
    state.pressure -= 20;
    state.radiation += 7;
    state.power -= 4;
    state.message = "Pressure vented. Radiation leak detected.";
  }
  if (system === "scrub") {
    tone(330, 0.2, "triangle", 0.1, 220);
    state.radiation -= 20;
    state.heat += 4;
    state.power -= 5;
    state.message = "Scrubber cycling. Radiation dropping.";
  }
  if (system === "camera") return;
  if (system === "light") {
    if (state.indicatorCooldown > 0) {
      state.message = "Auxiliary lamp unavailable.";
      return;
    }
    tone(640, 0.12, "triangle", 0.08, 920);
    state.indicatorLight = 5;
    state.indicatorCooldown = 10;
    state.power -= 3;
    state.message = "Auxiliary lamp engaged.";
  }
  if (system === "purge") {
    if (state.purgeCooldown > 0) {
      state.message = "Purge is recharging.";
      return;
    }
    tone(115, 0.32, "sawtooth", 0.18, 210);
    burst(0.28, 0.18, 920);
    state.power -= 12;
    state.heat += 5;
    state.radiation += 4;
    state.purgeCooldown = 12;
    if (state.entities.reactor > 0) {
      state.entities.reactor = 0;
      state.entityCooldowns.reactor = 24 + state.night * 4;
      if (state.activeEntity === "reactor") state.activeEntity = "";
      woundedScream();
      state.message = "Purge burned the reactor-room intruder away.";
    } else {
      state.message = "Purge fired. No reactor-room target.";
    }
  }
  if (system === "boost") {
    tone(155, 0.28, "sawtooth", 0.12, 250);
    burst(0.22, 0.1, 780);
    state.power += 24;
    state.radiation += 16;
    state.heat += 2;
    if (state.entities.leech > 0 && state.radiation >= 65) {
      state.entities.leech = 0;
      stopLeechLoop();
      state.entityCooldowns.leech = 24 + state.night * 3;
      if (state.activeEntity === "leech") state.activeEntity = "";
      state.message = "Radiation boost burned the ceiling leech off the reactor.";
    } else if (state.entities.leech > 0) {
      state.message = "Radiation surge too weak to burn the ceiling leech.";
    } else {
      state.message = "Emergency boost online. Power rising, radiation rising.";
    }
  }
}

function completeCameraHold() {
  tone(840, 0.24, "square", 0.2, 420);
  burst(0.18, 0.16, 2100);
  state.cameraSweep = 5;
  state.power -= 5;
  state.entities.watcher = Math.max(0, state.entities.watcher - 42);
  state.cameraHold = false;
  state.cameraHoldTime = 0;
  state.message = "Camera sweep complete.";
}

function beginCameraHold() {
  if (state.mode !== "playing" || state.power <= 0 || state.cameraHold) return;
  state.cameraHold = true;
  state.cameraHoldTime = 0;
  state.message = "Camera charging.";
  cameraStartSound();
  if (state.entities.watcher > 0 || state.activeEntity === "watcher") woundedScream();
}

function endCameraHold() {
  if (!state.cameraHold) return;
  state.cameraHold = false;
  if (state.cameraHoldTime < 5) state.message = "Camera hold cancelled.";
  state.cameraHoldTime = 0;
}

function toggleDoor(side) {
  if (state.mode !== "playing") return;
  const closing = !state[side];
  state[side] = closing;
  state.power -= closing ? 4 : 2;
  tone(state[side] ? 110 : 180, 0.22, "sawtooth", 0.16, state[side] ? 62 : 260);
  burst(0.12, state[side] ? 0.12 : 0.07, state[side] ? 220 : 480);
  if (closing) setTimeout(() => tone(72, 0.16, "sine", 0.18, 38), 170);
  if (closing && side === "leftDoor" && state.entities.stalker > 18) {
    state.entities.stalker = 0;
    state.entityCooldowns.stalker = 17 + state.night * 3;
    if (state.activeEntity === "stalker") state.activeEntity = "";
    woundedScream();
  }
  if (closing && side === "rightDoor" && state.entities.crawler > 18) {
    state.entities.crawler = 0;
    state.entityCooldowns.crawler = 17 + state.night * 3;
    if (state.activeEntity === "crawler") state.activeEntity = "";
    woundedScream();
  }
  state.message = state[side] ? `${side === "leftDoor" ? "Left" : "Right"} blast door sealed.` : `${side === "leftDoor" ? "Left" : "Right"} blast door open.`;
}

function handleAction(action) {
  if (action === "leftDoor") toggleDoor("leftDoor");
  else if (action === "rightDoor") toggleDoor("rightDoor");
  else if (action === "camera") beginCameraHold();
  else useSystem(action);
}

function chooseNextEntity(difficulty) {
  if (state.activeEntity) return;
  const available = Object.keys(state.entityCooldowns).filter((key) => state.entityCooldowns[key] <= 0);
  if (!available.length) return;
  const weights = available.map((key) => {
    if (key === "leech") return state.night >= 2 ? 0.75 + difficulty * 0.12 : 0;
    if (key === "reactor") return state.night >= 2 ? 0.85 + difficulty * 0.14 : 0;
    if (key === "watcher") return 0.7 + difficulty * 0.1;
    return 1 + difficulty * 0.12;
  });
  const total = weights.reduce((sum, value) => sum + value, 0);
  let pick = Math.random() * total;
  for (let i = 0; i < available.length; i++) {
    pick -= weights[i];
    if (pick <= 0) {
      state.activeEntity = available[i];
      if (available[i] === "watcher") {
        state.entities.watcher = Math.max(state.entities.watcher, 17);
        randomizeWatcherWindowSpot();
      }
      if (available[i] === "leech") state.entities.leech = Math.max(state.entities.leech, 8);
      state.message = available[i] === "leech"
        ? "Motion detected above the reactor."
        : available[i] === "reactor"
          ? "Motion detected inside the reactor room."
          : "Motion detected in the plant.";
      if (available[i] === "watcher" || available[i] === "leech" || available[i] === "reactor") lowVibrationSound();
      if (available[i] === "watcher") watcherSpawnSting();
      return;
    }
  }
}

function forceNight4Leech(currentHour) {
  if (state.night !== 4 || state.forcedNight4Leech || currentHour < 2) return;
  state.forcedNight4Leech = true;
  state.activeEntity = "leech";
  state.entities.leech = Math.max(state.entities.leech, 8);
  state.entityCooldowns.leech = 999;
  state.message = "Motion detected above the reactor.";
  lowVibrationSound();
}

function moveEntity(key, dt, speed, retreating = false) {
  if (retreating) {
    state.entities[key] = Math.max(0, state.entities[key] - dt * speed);
    if (state.entities[key] <= 0) {
      state.entityCooldowns[key] = key === "stalker" || key === "crawler" ? 17 + state.night * 3 : 12 + state.night * 2;
      if (state.activeEntity === key) state.activeEntity = "";
    }
    return;
  }
  if (state.activeEntity !== key) return;
  state.entities[key] += dt * speed;
}

function updateGame(dt) {
  if (state.mode === "showcase") return;
  if (state.mode === "dying") {
    state.deathTimer += dt;
    if (state.deathTimer > (state.deathType === "power" ? 10 : 5)) finishDeath();
    return;
  }
  if (state.mode !== "playing") return;

  const difficulty = Math.max(0, state.night - 1);
  const nightScale = 0.42 + state.night * 0.18;
  const entitySpeedMultiplier = state.night;
  const watcherSpeedMultiplier = state.night >= 4 ? 2 : 1;
  state.time += dt;
  const currentHour = Math.min(6, Math.floor(state.time / 15.85));
  if (currentHour > state.lastHour) {
    state.lastHour = currentHour;
    if (Math.random() < 0.1) hourlyRandomSound();
  }
  forceNight4Leech(currentHour);
  state.heat += dt * (0.95 + difficulty * 0.35);
  state.pressure += dt * (0.8 + difficulty * 0.28 + state.heat / 170);
  state.radiation += dt * (state.heat > 76 ? 1.2 + difficulty * 0.2 : 0.22 + difficulty * 0.08);
  state.power += dt * 0.58;
  state.power -= dt * (0.42 + difficulty * 0.05 + (state.leftDoor ? 1.45 : 0) + (state.rightDoor ? 1.45 : 0));
  state.cameraSweep = Math.max(0, state.cameraSweep - dt);
  if (state.cameraHold) {
    state.cameraHoldTime += dt;
    state.power -= dt * 0.75;
    state.message = "Camera charging.";
    if (state.cameraHoldTime >= 5) completeCameraHold();
  }
  state.indicatorLight = Math.max(0, state.indicatorLight - dt);
  state.indicatorCooldown = Math.max(0, state.indicatorCooldown - dt);
  state.purgeCooldown = Math.max(0, state.purgeCooldown - dt);
  for (const key of Object.keys(state.entityCooldowns)) {
    state.entityCooldowns[key] = Math.max(0, state.entityCooldowns[key] - dt);
  }

  const grace = state.time < 12 ? 0.18 : 1;
  chooseNextEntity(difficulty);
  moveEntity("stalker", dt, 1.45 * grace * entitySpeedMultiplier, state.leftDoor);
  moveEntity("crawler", dt, 1.35 * grace * entitySpeedMultiplier, state.rightDoor);
  moveEntity("watcher", dt, 0.8 * grace * watcherSpeedMultiplier, state.cameraSweep > 0 || state.cameraHold);
  if (state.night >= 2) moveEntity("reactor", dt, 0.62 * grace * entitySpeedMultiplier);
  if (state.night >= 2) moveEntity("leech", dt, 0.58 * grace * entitySpeedMultiplier);

  state.heat = THREE.MathUtils.clamp(state.heat, 0, 115);
  state.pressure = THREE.MathUtils.clamp(state.pressure, 0, 115);
  state.radiation = THREE.MathUtils.clamp(state.radiation, 0, 115);
  state.power = THREE.MathUtils.clamp(state.power, 0, 100);
  for (const key of Object.keys(state.entities)) state.entities[key] = THREE.MathUtils.clamp(state.entities[key], 0, 100);

  if (state.heat >= 100) triggerDeath("heat", "Core Overheat");
  else if (state.pressure >= 100) triggerDeath("pressure", "Pressure Rupture");
  else if (state.radiation >= 100) triggerDeath("radiation", "Radiation Critical");
  else if (state.power <= 0) triggerDeath("power", "Power Failure");
  else if (!state.leftDoor && state.entities.stalker >= 100) triggerDeath("entity", "Stalker Breach");
  else if (!state.rightDoor && state.entities.crawler >= 100) triggerDeath("entity", "Crawler Breach");
  else if (state.entities.watcher >= 100) triggerDeath("entity", "Watcher Breach");
  else if (state.entities.reactor >= 100) triggerDeath("reactor", "Reactor Intruder Breach");
  else if (state.entities.leech >= 100) triggerDeath("reactor", "Ceiling Leech Breach");
  else if (state.time >= 95) {
    if (state.night >= 5) winGame();
    else completeNight();
  }
}

function updateScene(t) {
  updateLeechLoop();
  const panic = Math.max(state.heat, state.pressure, state.radiation, ...Object.values(state.entities)) / 100;
  const deathShake = state.mode === "dying" && state.deathType !== "power" ? Math.max(0.8, 2.3 - state.deathTimer * 0.22) : 0;
  camera.position.x = Math.sin(t * 0.0017) * 0.04 + Math.sin(t * 0.075) * deathShake * 0.22;
  camera.position.y = state.mode === "showcase" ? 2.2 : 2.35 + Math.sin(t * 0.0023) * 0.025 + Math.cos(t * 0.068) * deathShake * 0.12;
  camera.position.z = state.mode === "showcase" ? 7.0 : 8.1 - deathShake * 0.18 + Math.sin(t * 0.052) * deathShake * 0.08;
  camera.lookAt(0, 1.6, 0.5);

  const lightsOn = state.mode === "between";
  overheadWorkLight.intensity += ((lightsOn ? 3.8 : 0) - overheadWorkLight.intensity) * 0.08;
  showcaseLeechLight.intensity += ((state.mode === "showcase" ? 2.6 : 0) - showcaseLeechLight.intensity) * 0.12;
  alarmLight.intensity = state.mode === "dying" && state.deathType === "power" ? 0 : lightsOn ? 0.08 : panic > 0.7 ? 1.0 + Math.sin(t * 0.015) * 0.8 : 0.18;
  const powerReturn = state.mode === "dying" && state.deathType === "power" && state.deathTimer > 8 ? (state.deathTimer - 8) / 2 : 0;
  greenLight.intensity = state.mode === "dying" && state.deathType === "power" ? Math.min(0.55, powerReturn * 0.55) : lightsOn ? 1.8 : 0.55 + Math.sin(t * 0.004) * 0.18;
  dashLight.intensity = state.mode === "dying" && state.deathType === "power" ? Math.min(0.75, powerReturn * 0.75) : lightsOn ? 2.2 : 0.75;
  gaugeLight.intensity = state.mode === "dying" && state.deathType === "power" ? Math.min(0.9, powerReturn * 0.9) : lightsOn ? 2.2 : 0.9;
  backLight.intensity = state.mode === "dying" && state.deathType === "power" ? Math.min(0.45, powerReturn * 0.45) : lightsOn ? 2.0 : state.cameraSweep > 0 ? 1.4 : 0.45;

  rods.forEach((rod, i) => {
    const heatMotion = Math.max(0, (state.heat - 70) / 30);
    rod.position.y = 1.85 + Math.sin(t * (0.0017 + heatMotion * 0.0045) + i) * (heatMotion * 0.45);
  });

  gauges.heat.scale.x = Math.max(0.05, state.heat / 100);
  gauges.pressure.scale.x = Math.max(0.05, state.pressure / 100);
  gauges.radiation.scale.x = Math.max(0.05, state.radiation / 100);
  gauges.power.scale.x = Math.max(0.05, state.power / 100);
  const showIndicators = state.indicatorLight > 0 || state.mode === "between" || state.mode === "showcase";
  for (const gauge of Object.values(gauges)) gauge.visible = showIndicators;
  for (const textLabel of gaugeLabels) textLabel.visible = showIndicators;

  dashButtons.leftDoor.material = state.leftDoor ? mats.buttonHot : mats.button;
  dashButtons.rightDoor.material = state.rightDoor ? mats.buttonHot : mats.button;
  dashButtons.camera.material = state.cameraSweep > 0 || state.cameraHold ? mats.glowAmber : mats.button;
  dashButtons.purge.material = state.purgeCooldown > 0 ? mats.buttonHot : mats.button;
  dashButtons.light.material = state.indicatorLight > 0 ? mats.glowAmber : state.indicatorCooldown > 0 ? mats.buttonHot : mats.button;
  dashButtons.boost.material = state.radiation >= 65 ? mats.buttonHot : mats.button;

  doors.leftDoor.position.y += ((state.leftDoor ? 1.95 : 4.65) - doors.leftDoor.position.y) * 0.14;
  doors.rightDoor.position.y += ((state.rightDoor ? 1.95 : 4.65) - doors.rightDoor.position.y) * 0.14;

  entities.stalker.visible = state.entities.stalker > 12 || state.deathType === "entity";
  entities.crawler.visible = state.entities.crawler > 12 || state.deathType === "entity";
  entities.watcher.visible = state.entities.watcher > 0 || state.activeEntity === "watcher" || state.cameraHold || state.deathType === "entity";
  entities.reactor.visible = state.entities.reactor > 10 || state.deathType === "reactor";
  entities.leech.visible = state.entities.leech > 2 || state.deathType === "reactor";
  entities.stalker.position.x = -4.35;
  entities.crawler.position.x = 4.35;
  entities.stalker.position.z = 1.0 + (100 - state.entities.stalker) * 0.074;
  entities.crawler.position.z = 1.0 + (100 - state.entities.crawler) * 0.074;
  entities.reactor.position.set(0, 0.75, -5.9 + state.entities.reactor * 0.024);
  entities.reactor.rotation.set(-0.2, 0, 0);
  entities.reactor.scale.setScalar(0.82 + state.entities.reactor / 180);
  entities.watcher.position.set(state.watcherWindowX, state.watcherWindowY, -5.85);
  entities.watcher.scale.setScalar(0.55 + state.entities.watcher / 105);
  const leechProgress = state.entities.leech / 100;
  entities.leech.position.set(-3.15 + leechProgress * 3.15, 2.28 + Math.sin(t * 0.005) * 0.08, -4.28 - leechProgress * 0.34);
  entities.leech.rotation.set(0.04 + Math.sin(t * 0.004) * 0.08, Math.PI / 2 + Math.sin(t * 0.003) * 0.16, -0.12 + Math.sin(t * 0.007) * 0.1);
  entities.leech.scale.setScalar(1.45 + leechProgress * 0.45);
  if (entities.leech.userData.limbs) {
    entities.leech.userData.limbs.forEach((limb, i) => {
      const side = i < 4 ? -1 : 1;
      const phase = entities.leech.userData.phase + i * 0.65;
      limb.rotation.x = Math.sin(t * 0.009 + phase + leechProgress * 6) * 0.48;
      limb.rotation.z = side * (0.24 + Math.cos(t * 0.007 + phase) * 0.42);
    });
  }
  if (entities.leech.userData.glowSpots) {
    const strobe = 0.55 + Math.pow(Math.max(0, Math.sin(t * 0.018)), 2) * 1.6;
    entities.leech.userData.glowSpots.forEach((spot, i) => {
      const pulse = strobe + Math.sin(t * 0.011 + i) * 0.28;
      spot.scale.setScalar(0.85 + pulse * 0.38);
      spot.material.emissiveIntensity = 1.5 + pulse * 2.4;
    });
    if (entities.leech.userData.glowLight) {
      entities.leech.userData.glowLight.intensity = 0.8 + strobe * 1.9;
    }
  }
  if (entities.leech.userData.mandibles) {
    entities.leech.userData.mandibles.forEach((fang, i) => {
      fang.rotation.y = (i ? -0.36 : 0.36) + Math.sin(t * 0.012 + i) * 0.16;
    });
  }

  if (state.mode === "showcase") {
    const slots = [
      ["stalker", -3.2, 0.9, 1.0, 1.35],
      ["crawler", -1.05, 0.55, 1.0, 1.45],
      ["watcher", 1.05, 1.0, 1.0, 1.35],
      ["reactor", 3.0, 0.75, 1.0, 1.35],
      ["leech", 0, 2.1, 2.0, 4.8]
    ];
    for (const [key, x, y, z, scale] of slots) {
      entities[key].visible = true;
      entities[key].position.set(x, y, z);
      entities[key].scale.setScalar(scale);
      entities[key].rotation.set(0, Math.sin(t * 0.0012 + x) * 0.18, 0);
      state.entities[key] = 55;
    }
  }

  for (const [key, group] of Object.entries(entities)) {
    const amount = state.entities[key];
    if (!group.visible) continue;
    if (state.mode === "showcase" && key === "leech") {
      if (group.userData.limbs) {
        group.userData.limbs.forEach((limb, i) => {
          const phase = group.userData.phase + i * 0.9;
          limb.rotation.x = Math.sin(t * 0.004 + phase) * 0.35;
          limb.rotation.z = Math.cos(t * 0.003 + phase) * 0.42;
        });
      }
      continue;
    }
    if (key === "watcher") {
      group.rotation.set(0, 0, 0);
      continue;
    }
    const drag = Math.sin(t * 0.0026 * group.userData.speed + amount * 0.022 + group.userData.phase);
    const twitch = Math.sin(t * 0.010 * group.userData.speed + amount * 0.057 + group.userData.phase * 1.7) * 0.14;
    const step = drag + twitch;
    const parts = group.userData.parts;
    group.position.y = group.userData.baseY + Math.max(0, drag) * 0.018;
    group.rotation.z = drag * 0.075;
    group.rotation.y += Math.sin(t * 0.003 + amount) * 0.0009;
    if (key === "stalker" || key === "crawler") {
      group.rotation.x = -0.9 + Math.max(0, drag) * 0.06;
      group.position.y = group.userData.baseY - 0.36 + Math.max(0, drag) * 0.018;
    }
    if (key === "leech") {
      group.rotation.set(0, 0, 0);
    }
    if (parts) {
      parts.leftLeg.rotation.x = Math.max(-0.16, step * 0.28);
      parts.rightLeg.rotation.x = Math.min(0.16, -step * 0.2);
      parts.leftArm.rotation.x = (key === "stalker" || key === "crawler" ? -1.25 : -0.55) + drag * 0.18;
      parts.rightArm.rotation.x = (key === "stalker" || key === "crawler" ? -1.1 : -0.4) - drag * 0.16;
      parts.leftArm.rotation.z = 0.28 + Math.abs(drag) * 0.22;
      parts.rightArm.rotation.z = -0.28 - Math.abs(drag) * 0.22;
      parts.jaw.scale.y = 1 + Math.abs(step) * 1.25;
    }
  }

  if (state.mode === "dying" && (state.deathType === "entity" || state.deathType === "reactor")) {
    entities.watcher.visible = true;
    entities.watcher.position.set(0, 1.1, 3.8 - state.deathTimer * 0.7);
    entities.watcher.scale.setScalar(1.5 + state.deathTimer * 1.8);
  }

  if (audio.ctx) {
    audio.hum.frequency.setTargetAtTime(54 + panic * 20, audio.ctx.currentTime, 0.08);
    audio.noiseFilter.frequency.setTargetAtTime(520 + state.radiation * 10, audio.ctx.currentTime, 0.1);
    audio.noiseGain.gain.setTargetAtTime(0.025 + panic * 0.055, audio.ctx.currentTime, 0.12);
    const now = t / 1000;
    if (panic > 0.72 && state.mode === "playing" && now - audio.lastAlarm > 1.2) {
      audio.lastAlarm = now;
      tone(760, 0.11, "square", 0.11);
      setTimeout(() => tone(510, 0.13, "square", 0.1), 130);
    }
    if (Math.max(...Object.values(state.entities)) > 62 && state.mode === "playing" && now - audio.lastWhisper > 3.4) {
      audio.lastWhisper = now;
      burst(0.7, 0.08, 1250);
      tone(96, 0.5, "triangle", 0.05, 72);
    }
    if (state.activeEntity && state.entities[state.activeEntity] > 18 && state.mode === "playing") {
      squishSound(now, 0.7 + state.entities[state.activeEntity] / 100);
    }
    if (panic > 0.84 && state.mode === "playing" && now - audio.lastHeartbeat > 0.85) {
      audio.lastHeartbeat = now;
      tone(68, 0.09, "sine", 0.16, 55);
      setTimeout(() => tone(62, 0.07, "sine", 0.11, 48), 120);
    }
  }
}

function updateUi() {
  const hour = Math.min(6, Math.floor(state.time / 15.85));
  ui.night.textContent = state.night;
  ui.clock.textContent = hour === 0 ? "12:00 AM" : `${hour}:00 AM`;

  const warnings = [state.message];
  if (state.heat > 76) warnings.push("Heat instability.");
  if (state.pressure > 76) warnings.push("Pressure instability.");
  if (state.radiation > 68) warnings.push("Radiation instability.");
  if (state.entities.stalker > 68) warnings.push("Stalker at left access.");
  if (state.entities.crawler > 68) warnings.push("Crawler at right access.");
  if (state.entities.watcher > 18) warnings.push("Watcher at observation glass.");
  if (state.entities.reactor > 50) warnings.push("Reactor-room intrusion.");
  if (state.entities.leech > 50) warnings.push("Ceiling leech on reactor.");
  ui.warnings.innerHTML = warnings.slice(-4).join("<br>");

  if (state.cameraHold) {
    ui.cameraCountdown.textContent = Math.max(0, Math.ceil(5 - state.cameraHoldTime));
    ui.cameraCountdown.classList.remove("hidden");
  } else {
    ui.cameraCountdown.classList.add("hidden");
  }
}

function resize() {
  const width = window.innerWidth;
  const height = window.innerHeight;
  renderer.setSize(width, height, false);
  camera.aspect = width / height;
  camera.updateProjectionMatrix();
}

function pointerAction(event) {
  if (state.mode !== "playing") return;
  const rect = renderer.domElement.getBoundingClientRect();
  pointer.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
  pointer.y = -((event.clientY - rect.top) / rect.height) * 2 + 1;
  raycaster.setFromCamera(pointer, camera);
  const hit = raycaster.intersectObjects(interactables, false)[0];
  if (hit?.object?.userData?.action) handleAction(hit.object.userData.action);
}

ui.start.addEventListener("click", startGame);
ui.restart.addEventListener("click", showMenu);
ui.fullscreen.addEventListener("click", () => {
  const root = document.documentElement;
  if (!document.fullscreenElement && root.requestFullscreen) root.requestFullscreen();
  else if (document.exitFullscreen) document.exitFullscreen();
});
ui.nextNight.addEventListener("click", startNextNight);
ui.mute.addEventListener("click", () => {
  const firstSoundClick = !audio.started;
  ensureAudio();
  setMuted(firstSoundClick ? false : !audio.muted);
  if (!audio.muted && state.mode === "menu") startMenuMusic();
  if (audio.muted) stopMenuMusic();
  tone(520, 0.055, "square", 0.08, 310);
});
canvas.addEventListener("pointerdown", pointerAction);
canvas.addEventListener("pointerup", endCameraHold);
canvas.addEventListener("pointerleave", endCameraHold);
window.addEventListener("blur", endCameraHold);
window.addEventListener("keydown", (event) => {
  const key = event.key.toLowerCase();
  if (key === "1") useSystem("coolant");
  if (key === "2") useSystem("vent");
  if (key === "3") useSystem("scrub");
  if (key === "4") toggleDoor("leftDoor");
  if (key === "5") toggleDoor("rightDoor");
  if (key === "6" && !event.repeat) beginCameraHold();
  if (key === "7") useSystem("purge");
  if (key === "8") useSystem("light");
  if (key === "9") useSystem("boost");
  if (key === "m") {
    const firstSoundClick = !audio.started;
    ensureAudio();
    setMuted(firstSoundClick ? false : !audio.muted);
    if (!audio.muted && state.mode === "menu") startMenuMusic();
    if (audio.muted) stopMenuMusic();
  }
});
window.addEventListener("keyup", (event) => {
  if (event.key.toLowerCase() === "6") endCameraHold();
});

let last = performance.now();
function loop(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  updateGame(dt);
  updateScene(now);
  updateUi();
  renderer.render(scene, camera);
  requestAnimationFrame(loop);
}

resize();
window.addEventListener("resize", resize);
requestAnimationFrame(loop);

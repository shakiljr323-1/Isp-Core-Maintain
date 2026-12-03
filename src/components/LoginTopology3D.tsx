import React, { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';

interface NodeAnchor {
  id: 'core' | 'olt' | 'splitter' | 'onu';
  label: string;
  sublabel: string;
  position: THREE.Vector3;
}

interface PulseSpec {
  curve: THREE.CatmullRomCurve3;
  speed: number;
  offset: number;
  mesh: THREE.Group;
}

function buildCoreRouterMesh(): THREE.Group {
  const group = new THREE.Group();

  const chassisMat = new THREE.MeshStandardMaterial({
    color: 0x0f1a2d,
    metalness: 0.72,
    roughness: 0.3,
  });
  const bezelMat = new THREE.MeshStandardMaterial({
    color: 0x1b2c48,
    metalness: 0.8,
    roughness: 0.25,
  });
  const cyanGlowMat = new THREE.MeshStandardMaterial({
    color: 0x22d3ee,
    emissive: 0x06b6d4,
    emissiveIntensity: 2.2,
    roughness: 0.2,
    metalness: 0.2,
  });
  const emeraldGlowMat = new THREE.MeshStandardMaterial({
    color: 0x34d399,
    emissive: 0x10b981,
    emissiveIntensity: 1.9,
    roughness: 0.2,
    metalness: 0.2,
  });

  // Base pedestal
  const base = new THREE.Mesh(new THREE.BoxGeometry(2.5, 0.22, 1.95), bezelMat);
  base.position.y = -1.65;
  group.add(base);

  // Main rack enclosure
  const body = new THREE.Mesh(new THREE.BoxGeometry(2.25, 3.1, 1.75), chassisMat);
  group.add(body);

  // Top heat-sink fins
  for (let i = -3; i <= 3; i += 1) {
    const fin = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.16, 1.55), bezelMat);
    fin.position.set(i * 0.28, 1.62, 0);
    group.add(fin);
  }

  // 4 stacked 2U Core Routing Blades
  for (let row = 0; row < 4; row += 1) {
    const y = -0.95 + row * 0.65;
    const blade = new THREE.Mesh(new THREE.BoxGeometry(2.05, 0.44, 0.14), bezelMat);
    blade.position.set(0, y, 0.85);
    group.add(blade);

    // 6 SFP+ 100G optic ports per blade
    for (let col = 0; col < 6; col += 1) {
      const port = new THREE.Mesh(
        new THREE.BoxGeometry(0.18, 0.14, 0.08),
        col % 2 === 0 ? cyanGlowMat : emeraldGlowMat
      );
      port.position.set(-0.72 + col * 0.28, y, 0.94);
      group.add(port);
    }
  }

  // Side vertical neon telemetry rails
  const leftRail = new THREE.Mesh(new THREE.BoxGeometry(0.06, 2.75, 0.06), cyanGlowMat);
  leftRail.position.set(-1.12, 0, 0.88);
  group.add(leftRail);

  const rightRail = new THREE.Mesh(new THREE.BoxGeometry(0.06, 2.75, 0.06), cyanGlowMat);
  rightRail.position.set(1.12, 0, 0.88);
  group.add(rightRail);

  return group;
}

function buildOltChassisMesh(): THREE.Group {
  const group = new THREE.Group();

  const shellMat = new THREE.MeshStandardMaterial({
    color: 0x101d32,
    metalness: 0.74,
    roughness: 0.28,
  });
  const trimMat = new THREE.MeshStandardMaterial({
    color: 0x1f3554,
    metalness: 0.82,
    roughness: 0.22,
  });
  const cyanMat = new THREE.MeshStandardMaterial({
    color: 0x38bdf8,
    emissive: 0x06b6d4,
    emissiveIntensity: 2.1,
    roughness: 0.15,
  });
  const emeraldMat = new THREE.MeshStandardMaterial({
    color: 0x34d399,
    emissive: 0x10b981,
    emissiveIntensity: 2.0,
    roughness: 0.15,
  });

  // Main wide GPON OLT rack unit
  const housing = new THREE.Mesh(new THREE.BoxGeometry(2.7, 1.85, 1.55), shellMat);
  group.add(housing);

  // Rack mounting ears
  const leftEar = new THREE.Mesh(new THREE.BoxGeometry(0.18, 1.8, 0.12), trimMat);
  leftEar.position.set(-1.42, 0, 0.72);
  group.add(leftEar);

  const rightEar = new THREE.Mesh(new THREE.BoxGeometry(0.18, 1.8, 0.12), trimMat);
  rightEar.position.set(1.42, 0, 0.72);
  group.add(rightEar);

  // Top telemetry LCD visor
  const screen = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.28, 0.08), cyanMat);
  screen.position.set(-0.55, 0.56, 0.79);
  group.add(screen);

  // Dual PSU LEDs
  const psu1 = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.1, 14), emeraldMat);
  psu1.rotation.x = Math.PI / 2;
  psu1.position.set(0.75, 0.56, 0.79);
  group.add(psu1);

  const psu2 = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.1, 14), emeraldMat);
  psu2.rotation.x = Math.PI / 2;
  psu2.position.set(1.02, 0.56, 0.79);
  group.add(psu2);

  // 2 GPON PON port banks (8 optical transceivers each)
  for (let bank = 0; bank < 2; bank += 1) {
    const y = -0.05 - bank * 0.52;
    const strip = new THREE.Mesh(new THREE.BoxGeometry(2.42, 0.34, 0.1), trimMat);
    strip.position.set(0, y, 0.76);
    group.add(strip);

    for (let p = 0; p < 8; p += 1) {
      const pon = new THREE.Mesh(
        new THREE.BoxGeometry(0.16, 0.14, 0.08),
        p < 4 ? cyanMat : emeraldMat
      );
      pon.position.set(-0.98 + p * 0.28, y, 0.83);
      group.add(pon);
    }
  }

  return group;
}

function buildOpticalSplitterMesh(): THREE.Group {
  const group = new THREE.Group();

  const boxMat = new THREE.MeshStandardMaterial({
    color: 0x0e1c2f,
    metalness: 0.65,
    roughness: 0.34,
  });
  const clampMat = new THREE.MeshStandardMaterial({
    color: 0x243b5e,
    metalness: 0.78,
    roughness: 0.25,
  });
  const prismMat = new THREE.MeshStandardMaterial({
    color: 0x67e8f9,
    emissive: 0x06b6d4,
    emissiveIntensity: 2.3,
    roughness: 0.1,
    metalness: 0.2,
  });
  const glandMat = new THREE.MeshStandardMaterial({
    color: 0x34d399,
    emissive: 0x10b981,
    emissiveIntensity: 1.8,
    roughness: 0.2,
  });

  // Weatherproof TJ / Optical Splitter housing
  const mainBox = new THREE.Mesh(new THREE.BoxGeometry(1.75, 2.05, 1.05), boxMat);
  group.add(mainBox);

  // Protective side latches
  const topBand = new THREE.Mesh(new THREE.BoxGeometry(1.86, 0.16, 1.12), clampMat);
  topBand.position.y = 0.72;
  group.add(topBand);

  const botBand = new THREE.Mesh(new THREE.BoxGeometry(1.86, 0.16, 1.12), clampMat);
  botBand.position.y = -0.72;
  group.add(botBand);

  // Central PLC 1:16 glowing optical prism window
  const prismFrame = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.92, 0.12), clampMat);
  prismFrame.position.set(0, 0, 0.52);
  group.add(prismFrame);

  const prismCore = new THREE.Mesh(new THREE.OctahedronGeometry(0.32, 0), prismMat);
  prismCore.position.set(0, 0, 0.65);
  prismCore.name = 'splitter-prism';
  group.add(prismCore);

  // 4 outgoing fiber drop cable glands on right edge
  for (let i = 0; i < 4; i += 1) {
    const gland = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.28, 12), glandMat);
    gland.rotation.z = Math.PI / 2;
    gland.position.set(0.95, 0.56 - i * 0.37, 0);
    group.add(gland);
  }

  return group;
}

function buildFieldOnuRouterMesh(): THREE.Group {
  const group = new THREE.Group();

  const bodyMat = new THREE.MeshStandardMaterial({
    color: 0x111f35,
    metalness: 0.68,
    roughness: 0.32,
  });
  const antennaMat = new THREE.MeshStandardMaterial({
    color: 0x1f3452,
    metalness: 0.75,
    roughness: 0.28,
  });
  const ledEmerald = new THREE.MeshStandardMaterial({
    color: 0x34d399,
    emissive: 0x10b981,
    emissiveIntensity: 2.4,
    roughness: 0.15,
  });
  const ledCyan = new THREE.MeshStandardMaterial({
    color: 0x22d3ee,
    emissive: 0x06b6d4,
    emissiveIntensity: 2.0,
    roughness: 0.15,
  });

  // Compact desktop ONU / Dual-band Wi-Fi Router chassis
  const base = new THREE.Mesh(new THREE.BoxGeometry(1.65, 0.34, 1.15), bodyMat);
  group.add(base);

  const topLid = new THREE.Mesh(new THREE.BoxGeometry(1.48, 0.1, 0.98), antennaMat);
  topLid.position.y = 0.2;
  group.add(topLid);

  // Dual high-gain Wi-Fi antennas
  const leftAnt = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.055, 1.05, 10), antennaMat);
  leftAnt.position.set(-0.58, 0.62, -0.35);
  leftAnt.rotation.z = 0.14;
  group.add(leftAnt);

  const rightAnt = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.055, 1.05, 10), antennaMat);
  rightAnt.position.set(0.58, 0.62, -0.35);
  rightAnt.rotation.z = -0.14;
  group.add(rightAnt);

  // Front PON / Optical / Wi-Fi indicator LEDs
  const ledBar = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.06, 0.06), ledEmerald);
  ledBar.position.set(0, 0.02, 0.58);
  group.add(ledBar);

  const ponPort = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.12, 0.1), ledCyan);
  ponPort.position.set(-0.82, -0.02, 0.12);
  group.add(ponPort);

  return group;
}

function buildPulseOrb(colorHex: number): THREE.Group {
  const orb = new THREE.Group();
  const core = new THREE.Mesh(
    new THREE.SphereGeometry(0.11, 12, 12),
    new THREE.MeshBasicMaterial({ color: 0xffffff })
  );
  const halo = new THREE.Mesh(
    new THREE.SphereGeometry(0.24, 14, 14),
    new THREE.MeshBasicMaterial({
      color: colorHex,
      transparent: true,
      opacity: 0.45,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })
  );
  orb.add(core);
  orb.add(halo);
  return orb;
}

export const LoginTopology3D: React.FC = () => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const labelRefs = useRef<Record<string, HTMLDivElement | null>>({});

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const width = container.clientWidth || window.innerWidth;
    const height = container.clientHeight || window.innerHeight;

    // Detect software WebGL rasterizers so we pace frames cleanly
    const probeCanvas = document.createElement('canvas');
    const probeGl =
      probeCanvas.getContext('webgl2') ||
      probeCanvas.getContext('webgl') ||
      probeCanvas.getContext('experimental-webgl');
    let isSoftwareGl = false;
    if (probeGl) {
      const dbg = (probeGl as WebGLRenderingContext).getExtension('WEBGL_debug_renderer_info');
      const rendererStr = dbg
        ? String((probeGl as WebGLRenderingContext).getParameter(dbg.UNMASKED_RENDERER_WEBGL))
        : String((probeGl as WebGLRenderingContext).getParameter((probeGl as WebGLRenderingContext).RENDERER));
      isSoftwareGl = /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(rendererStr);
    }

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: !isSoftwareGl,
        alpha: false,
        powerPreference: isSoftwareGl ? 'low-power' : 'high-performance',
      });
    } catch {
      return;
    }

    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, isSoftwareGl ? 1 : 2));
    renderer.setSize(width, height);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.15;
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x050a14);
    scene.fog = new THREE.FogExp2(0x050a14, 0.026);

    const pmrem = new THREE.PMREMGenerator(renderer);
    const envRT = pmrem.fromScene(new RoomEnvironment(), 0.04);
    scene.environment = envRT.texture;
    pmrem.dispose();

    const camera = new THREE.PerspectiveCamera(44, width / height, 0.1, 120);
    const baseCamPos = new THREE.Vector3(0, 2.35, 16.5);
    camera.position.copy(baseCamPos);
    camera.lookAt(0, 0.2, -1.5);

    // Lighting rig: cool sky hemisphere + cyan key + emerald rim
    const hemi = new THREE.HemisphereLight(0x38bdf8, 0x050a14, 0.75);
    scene.add(hemi);

    const keyLight = new THREE.DirectionalLight(0x7dd3fc, 1.5);
    keyLight.position.set(-8, 10, 10);
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0x10b981, 1.15);
    rimLight.position.set(10, 5, -6);
    scene.add(rimLight);

    const cyanPoint = new THREE.PointLight(0x06b6d4, 5.5, 22);
    cyanPoint.position.set(-7.5, 1.8, 2.2);
    scene.add(cyanPoint);

    const emeraldPoint = new THREE.PointLight(0x10b981, 4.8, 22);
    emeraldPoint.position.set(8.2, 1.4, 2.4);
    scene.add(emeraldPoint);

    // Perspective optical telemetry grid floor
    const grid = new THREE.GridHelper(56, 34, 0x0e4f68, 0x0a1c31);
    grid.position.set(0, -3.55, -2.5);
    scene.add(grid);

    // Subtle ambient photon particles
    const particleCount = isSoftwareGl ? 90 : 180;
    const pPositions = new Float32Array(particleCount * 3);
    for (let i = 0; i < particleCount; i += 1) {
      pPositions[i * 3] = (Math.random() - 0.5) * 34;
      pPositions[i * 3 + 1] = (Math.random() - 0.5) * 14 + 1;
      pPositions[i * 3 + 2] = (Math.random() - 0.5) * 18 - 4;
    }
    const pGeom = new THREE.BufferGeometry();
    pGeom.setAttribute('position', new THREE.BufferAttribute(pPositions, 3));
    const pMat = new THREE.PointsMaterial({
      color: 0x38bdf8,
      size: 0.08,
      transparent: true,
      opacity: 0.42,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const dustField = new THREE.Points(pGeom, pMat);
    scene.add(dustField);

    // Hardware stage positions — framed cleanly left-to-right around the centered glass login card
    const corePos = new THREE.Vector3(-9.8, 0.35, -0.6);
    const oltPos = new THREE.Vector3(-4.6, 2.25, -3.5);
    const splitterPos = new THREE.Vector3(4.55, 2.15, -3.4);
    const onuPositions = [
      new THREE.Vector3(9.6, 2.45, -0.8),
      new THREE.Vector3(10.35, 0.15, -0.1),
      new THREE.Vector3(9.45, -2.05, -0.9),
    ];

    const coreRouter = buildCoreRouterMesh();
    coreRouter.position.copy(corePos);
    coreRouter.rotation.y = 0.42;
    scene.add(coreRouter);

    const oltChassis = buildOltChassisMesh();
    oltChassis.position.copy(oltPos);
    oltChassis.rotation.y = 0.22;
    scene.add(oltChassis);

    const splitterBox = buildOpticalSplitterMesh();
    splitterBox.position.copy(splitterPos);
    splitterBox.rotation.y = -0.24;
    scene.add(splitterBox);

    const onuGroups = onuPositions.map((pos, idx) => {
      const onu = buildFieldOnuRouterMesh();
      onu.position.copy(pos);
      onu.rotation.y = -0.44 + (idx - 1) * 0.06;
      scene.add(onu);
      return onu;
    });

    // Fiber optic cable paths connecting Core Router -> OLT -> Splitter -> Field ONUs
    const fiberSpecs: Array<{
      points: THREE.Vector3[];
      color: number;
      radius: number;
      pulses: number;
      speed: number;
    }> = [
      // Core Router -> OLT dual redundant 100G backbone strands
      {
        points: [
          new THREE.Vector3(corePos.x + 1.0, corePos.y + 0.65, corePos.z + 0.2),
          new THREE.Vector3(-7.4, 2.15, -1.7),
          new THREE.Vector3(oltPos.x - 1.25, oltPos.y + 0.1, oltPos.z + 0.3),
        ],
        color: 0x06b6d4,
        radius: 0.055,
        pulses: 2,
        speed: 0.42,
      },
      {
        points: [
          new THREE.Vector3(corePos.x + 1.0, corePos.y - 0.15, corePos.z + 0.2),
          new THREE.Vector3(-7.2, 0.75, -2.4),
          new THREE.Vector3(oltPos.x - 1.25, oltPos.y - 0.35, oltPos.z + 0.2),
        ],
        color: 0x22d3ee,
        radius: 0.04,
        pulses: 2,
        speed: 0.36,
      },
      // OLT -> Optical Splitter high-arc GPON feeder fiber (glides behind/above login card)
      {
        points: [
          new THREE.Vector3(oltPos.x + 1.25, oltPos.y + 0.05, oltPos.z + 0.2),
          new THREE.Vector3(-1.3, 3.85, -4.4),
          new THREE.Vector3(1.5, 3.8, -4.3),
          new THREE.Vector3(splitterPos.x - 0.85, splitterPos.y + 0.15, splitterPos.z + 0.1),
        ],
        color: 0x06b6d4,
        radius: 0.052,
        pulses: 3,
        speed: 0.34,
      },
      {
        points: [
          new THREE.Vector3(oltPos.x + 1.25, oltPos.y - 0.45, oltPos.z + 0.2),
          new THREE.Vector3(-1.1, 2.95, -4.9),
          new THREE.Vector3(1.4, 2.9, -4.8),
          new THREE.Vector3(splitterPos.x - 0.85, splitterPos.y - 0.35, splitterPos.z + 0.1),
        ],
        color: 0x10b981,
        radius: 0.038,
        pulses: 2,
        speed: 0.3,
      },
      // Splitter -> 3 Field ONU / Client Router distribution drops
      {
        points: [
          new THREE.Vector3(splitterPos.x + 0.9, splitterPos.y + 0.52, splitterPos.z),
          new THREE.Vector3(7.1, 2.95, -2.0),
          new THREE.Vector3(onuPositions[0].x - 0.75, onuPositions[0].y, onuPositions[0].z),
        ],
        color: 0x10b981,
        radius: 0.042,
        pulses: 2,
        speed: 0.44,
      },
      {
        points: [
          new THREE.Vector3(splitterPos.x + 0.9, splitterPos.y + 0.08, splitterPos.z),
          new THREE.Vector3(7.45, 1.05, -1.6),
          new THREE.Vector3(onuPositions[1].x - 0.75, onuPositions[1].y, onuPositions[1].z),
        ],
        color: 0x06b6d4,
        radius: 0.045,
        pulses: 2,
        speed: 0.48,
      },
      {
        points: [
          new THREE.Vector3(splitterPos.x + 0.9, splitterPos.y - 0.42, splitterPos.z),
          new THREE.Vector3(7.05, -0.75, -2.2),
          new THREE.Vector3(onuPositions[2].x - 0.75, onuPositions[2].y, onuPositions[2].z),
        ],
        color: 0x10b981,
        radius: 0.042,
        pulses: 2,
        speed: 0.4,
      },
    ];

    const pulseSpecs: PulseSpec[] = [];
    const tubeSegments = isSoftwareGl ? 24 : 44;

    for (const spec of fiberSpecs) {
      const curve = new THREE.CatmullRomCurve3(spec.points);
      const tubeGeom = new THREE.TubeGeometry(curve, tubeSegments, spec.radius, 8, false);
      const tubeMat = new THREE.MeshStandardMaterial({
        color: spec.color,
        emissive: spec.color,
        emissiveIntensity: 0.85,
        transparent: true,
        opacity: 0.68,
        roughness: 0.25,
      });
      const tubeMesh = new THREE.Mesh(tubeGeom, tubeMat);
      scene.add(tubeMesh);

      for (let i = 0; i < spec.pulses; i += 1) {
        const orb = buildPulseOrb(spec.color);
        scene.add(orb);
        pulseSpecs.push({
          curve,
          speed: spec.speed,
          offset: i / spec.pulses,
          mesh: orb,
        });
      }
    }

    const anchors: NodeAnchor[] = [
      {
        id: 'core',
        label: 'CORE ROUTER',
        sublabel: '100G BGP / NAT',
        position: new THREE.Vector3(corePos.x, corePos.y + 2.3, corePos.z),
      },
      {
        id: 'olt',
        label: 'OLT',
        sublabel: 'GPON CHASSIS',
        position: new THREE.Vector3(oltPos.x, oltPos.y + 1.55, oltPos.z),
      },
      {
        id: 'splitter',
        label: 'SPLITTER',
        sublabel: '1:16 TJ BOX',
        position: new THREE.Vector3(splitterPos.x, splitterPos.y + 1.65, splitterPos.z),
      },
      {
        id: 'onu',
        label: 'FIELD ONU',
        sublabel: 'CLIENT ROUTERS',
        position: new THREE.Vector3(onuPositions[0].x, onuPositions[0].y + 1.45, onuPositions[0].z),
      },
    ];

    // Pre-allocated math helpers (zero per-frame GC allocation)
    const projVec = new THREE.Vector3();
    const pulsePos = new THREE.Vector3();
    const lookTarget = new THREE.Vector3(0, 0.2, -1.5);
    const pointer = { x: 0, y: 0 };

    const handlePointerMove = (e: MouseEvent) => {
      pointer.x = (e.clientX / window.innerWidth) * 2 - 1;
      pointer.y = -(e.clientY / window.innerHeight) * 2 + 1;
    };
    window.addEventListener('mousemove', handlePointerMove, { passive: true });

    const handleResize = () => {
      if (!container) return;
      const w = container.clientWidth || window.innerWidth;
      const h = container.clientHeight || window.innerHeight;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    window.addEventListener('resize', handleResize);

    const splitterPrism = splitterBox.getObjectByName('splitter-prism');
    let disposed = false;
    let rafId = 0;
    let timerId = 0;
    let lastTime = performance.now();
    let elapsed = 0;

    const scheduleNext = (fn: () => void) => {
      if (isSoftwareGl) {
        timerId = window.setTimeout(fn, 24);
      } else {
        rafId = window.requestAnimationFrame(fn);
      }
    };

    const tick = () => {
      if (disposed) return;
      const now = performance.now();
      const dt = Math.min((now - lastTime) / 1000, 0.05);
      lastTime = now;
      elapsed += dt;

      // Smooth parallax camera motion
      const targetX = baseCamPos.x + pointer.x * 1.35;
      const targetY = baseCamPos.y + pointer.y * 0.72;
      camera.position.x = THREE.MathUtils.damp(camera.position.x, targetX, 3.6, dt);
      camera.position.y = THREE.MathUtils.damp(camera.position.y, targetY, 3.6, dt);
      camera.lookAt(lookTarget);

      // Gentle alive float on hardware units
      coreRouter.position.y = corePos.y + Math.sin(elapsed * 0.9) * 0.09;
      oltChassis.position.y = oltPos.y + Math.sin(elapsed * 1.1 + 1.1) * 0.08;
      splitterBox.position.y = splitterPos.y + Math.sin(elapsed * 1.05 + 2.2) * 0.08;
      if (splitterPrism) {
        splitterPrism.rotation.y += dt * 1.15;
        splitterPrism.rotation.x += dt * 0.45;
      }
      for (let i = 0; i < onuGroups.length; i += 1) {
        onuGroups[i].position.y = onuPositions[i].y + Math.sin(elapsed * 1.2 + i * 1.4) * 0.07;
      }

      // Subtle photon dust drift
      dustField.rotation.y = elapsed * 0.018;

      // Animate continuous glowing light pulses Core Router -> OLT -> Splitter -> Field ONU
      for (let i = 0; i < pulseSpecs.length; i += 1) {
        const p = pulseSpecs[i];
        const t = (elapsed * p.speed + p.offset) % 1;
        p.curve.getPointAt(t, pulsePos);
        p.mesh.position.copy(pulsePos);
      }

      renderer.render(scene, camera);

      // Update floating HUD labels to stay locked onto 3D nodes without React re-renders
      const cw = container.clientWidth || window.innerWidth;
      const ch = container.clientHeight || window.innerHeight;
      for (let i = 0; i < anchors.length; i += 1) {
        const anchor = anchors[i];
        const el = labelRefs.current[anchor.id];
        if (!el) continue;
        projVec.copy(anchor.position).project(camera);
        if (projVec.z > 1) {
          el.style.opacity = '0';
        } else {
          const sx = (projVec.x * 0.5 + 0.5) * cw;
          const sy = (-projVec.y * 0.5 + 0.5) * ch;
          el.style.opacity = '1';
          el.style.transform = `translate3d(${sx.toFixed(1)}px, ${sy.toFixed(1)}px, 0) translate(-50%, -100%)`;
        }
      }

      scheduleNext(tick);
    };

    scheduleNext(tick);

    return () => {
      disposed = true;
      window.cancelAnimationFrame(rafId);
      window.clearTimeout(timerId);
      window.removeEventListener('mousemove', handlePointerMove);
      window.removeEventListener('resize', handleResize);
      scene.traverse((obj) => {
        if ((obj as THREE.Mesh).geometry) {
          (obj as THREE.Mesh).geometry.dispose();
        }
        const mat = (obj as THREE.Mesh).material;
        if (Array.isArray(mat)) {
          mat.forEach((m) => m.dispose());
        } else if (mat) {
          mat.dispose();
        }
      });
      envRT.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, []);

  const labelItems: Array<{ id: 'core' | 'olt' | 'splitter' | 'onu'; label: string; sublabel: string; accent: string }> = [
    { id: 'core', label: 'CORE ROUTER', sublabel: '100G BGP / NAT', accent: 'text-cyan-300 border-cyan-400/35' },
    { id: 'olt', label: 'OLT', sublabel: 'GPON CHASSIS', accent: 'text-cyan-200 border-cyan-400/30' },
    { id: 'splitter', label: 'SPLITTER', sublabel: '1:16 TJ BOX', accent: 'text-emerald-300 border-emerald-400/35' },
    { id: 'onu', label: 'FIELD ONU', sublabel: 'CLIENT ROUTERS', accent: 'text-emerald-200 border-emerald-400/35' },
  ];

  return (
    <div className="pointer-events-none fixed inset-0 overflow-hidden bg-[#050a14]">
      <div ref={containerRef} className="h-full w-full" />

      {/* Subtle atmospheric vignette for crystal-clear foreground contrast */}
      <div
        className="absolute inset-0"
        style={{
          background:
            'radial-gradient(circle at 50% 50%, rgba(5,10,20,0.22) 0%, rgba(5,10,20,0.58) 72%, rgba(5,10,20,0.86) 100%)',
        }}
      />

      {/* Projected 3D hardware node HUD labels */}
      <div className="hidden md:block">
        {labelItems.map((item) => (
          <div
            key={item.id}
            ref={(el) => {
              labelRefs.current[item.id] = el;
            }}
            style={{ opacity: 0, willChange: 'transform' }}
            className={`absolute left-0 top-0 rounded-md border bg-[#071122]/80 px-2.5 py-1 backdrop-blur-md transition-opacity duration-300 ${item.accent}`}
          >
            <div className="font-mono text-[10px] font-bold tracking-[0.16em] whitespace-nowrap">
              {item.label}
            </div>
            <div className="font-mono text-[9px] text-slate-400 whitespace-nowrap">
              {item.sublabel}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};

import React, { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import {
  Activity,
  ChevronDown,
  ChevronUp,
  Eye,
  MapPin,
  Pause,
  Play,
  Radio,
  Router as RouterIcon,
  Server,
  X,
} from 'lucide-react';
import { MikrotikRouter, OltDevice, OpticalHealth, OpticalSplitter, Subscriber } from '../types';
import {
  formatDistanceMeters,
  getOltCoords,
  getSplitterPortStats,
  getSubscriberCoords,
  haversineMeters,
  isValidLatLng,
} from '../utils/geo';

export type SelectedTopologyNode =
  | { kind: 'router'; data: MikrotikRouter }
  | { kind: 'olt'; data: OltDevice }
  | { kind: 'splitter'; data: OpticalSplitter }
  | { kind: 'onu'; data: Subscriber };

interface ThreeTopologyVisualizerProps {
  routers: MikrotikRouter[];
  olts: OltDevice[];
  splitters: OpticalSplitter[];
  subscribers: Subscriber[];
  focusedSubscriberId?: string | null;
  onInspectOnu?: (sub: Subscriber) => void;
  onLocateInGis?: (splitterId: string, subId?: string) => void;
}

type CameraPreset = 'full' | 'core' | 'splitters' | 'edge';
type HealthFilter = 'All' | OpticalHealth;

interface FiberLinkCurve {
  curve: THREE.CatmullRomCurve3;
  color: number;
  speed: number;
  health: OpticalHealth;
}

interface NodeHitEntry {
  group: THREE.Group;
  node: SelectedTopologyNode;
  worldPos: THREE.Vector3;
}

function detectSoftwareGl(renderer: THREE.WebGLRenderer): boolean {
  try {
    const gl = renderer.getContext();
    const debugInfo = gl.getExtension('WEBGL_debug_renderer_info');
    if (debugInfo) {
      const unmasked = String(gl.getParameter(debugInfo.UNMASKED_RENDERER_WEBGL) || '');
      if (/swiftshader|llvmpipe|softpipe|mesa|software/i.test(unmasked)) return true;
    }
    const vendor = String(gl.getParameter(gl.RENDERER) || '');
    return /swiftshader|llvmpipe|softpipe|software/i.test(vendor);
  } catch {
    return false;
  }
}

function healthColorHex(health: OpticalHealth): number {
  if (health === 'Optimal') return 0x10b981;
  if (health === 'Weak Signal') return 0xf59e0b;
  return 0xef4444;
}

function buildRouterMesh(): THREE.Group {
  const g = new THREE.Group();
  const bodyMat = new THREE.MeshStandardMaterial({ color: 0x142033, metalness: 0.65, roughness: 0.3 });
  const accentMat = new THREE.MeshStandardMaterial({
    color: 0x06b6d4,
    emissive: 0x0891b2,
    emissiveIntensity: 0.9,
    metalness: 0.3,
    roughness: 0.25,
  });
  const metalMat = new THREE.MeshStandardMaterial({ color: 0x64748b, metalness: 0.85, roughness: 0.22 });

  const chassis = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.9, 2.0), bodyMat);
  chassis.position.y = 0.45;
  g.add(chassis);

  // Rack ears
  for (const sx of [-1.82, 1.82]) {
    const ear = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.82, 0.14), metalMat);
    ear.position.set(sx, 0.45, 0.94);
    g.add(ear);
  }

  // Front LED visor strip
  const visor = new THREE.Mesh(new THREE.BoxGeometry(2.9, 0.12, 0.08), accentMat);
  visor.position.set(0, 0.62, 1.02);
  g.add(visor);

  // 4 SFP+ optical cages
  for (let i = 0; i < 4; i++) {
    const cage = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.24, 0.18), metalMat);
    cage.position.set(-0.9 + i * 0.6, 0.3, 1.03);
    g.add(cage);
  }

  // Top heatsink ribs
  for (let i = 0; i < 5; i++) {
    const fin = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.08, 0.12), metalMat);
    fin.position.set(0, 0.94, -0.6 + i * 0.3);
    g.add(fin);
  }
  return g;
}

function buildOltMesh(vendor: OltDevice['vendor']): THREE.Group {
  const g = new THREE.Group();
  const vendorAccent =
    vendor === 'VSOL' ? 0x22d3ee : vendor === 'BDCOM' ? 0x38bdf8 : 0xa78bfa;

  const chassisMat = new THREE.MeshStandardMaterial({ color: 0x18243b, metalness: 0.6, roughness: 0.35 });
  const trimMat = new THREE.MeshStandardMaterial({
    color: vendorAccent,
    emissive: vendorAccent,
    emissiveIntensity: 0.75,
    roughness: 0.25,
  });
  const portMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, metalness: 0.8, roughness: 0.25 });

  const base = new THREE.Mesh(new THREE.BoxGeometry(2.5, 0.72, 1.6), chassisMat);
  base.position.y = 0.36;
  g.add(base);

  const bezel = new THREE.Mesh(new THREE.BoxGeometry(2.35, 0.1, 0.06), trimMat);
  bezel.position.set(0, 0.56, 0.82);
  g.add(bezel);

  // PON SFP modules
  for (let i = 0; i < 4; i++) {
    const pon = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.2, 0.14), portMat);
    pon.position.set(-0.75 + i * 0.5, 0.28, 0.83);
    g.add(pon);
  }

  // Dual cooling exhaust fans on top
  for (const fx of [-0.65, 0.65]) {
    const fan = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 0.08, 16), portMat);
    fan.position.set(fx, 0.75, 0);
    g.add(fan);
  }
  return g;
}

function buildSplitterMesh(hasAlert: boolean): THREE.Group {
  const g = new THREE.Group();
  const shellMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.45, roughness: 0.4 });
  const statusColor = hasAlert ? 0xf59e0b : 0x10b981;
  const ledMat = new THREE.MeshStandardMaterial({
    color: statusColor,
    emissive: statusColor,
    emissiveIntensity: 1.0,
    roughness: 0.2,
  });
  const capMat = new THREE.MeshStandardMaterial({ color: 0x64748b, metalness: 0.75, roughness: 0.3 });

  const box = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.85, 0.75), shellMat);
  box.position.y = 0.42;
  g.add(box);

  // Pole mounting collar
  const poleBracket = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 1.1, 12), capMat);
  poleBracket.position.set(0, 0.42, -0.45);
  g.add(poleBracket);

  // Optical splice ports on bottom
  for (let i = -1; i <= 1; i++) {
    const boot = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, 0.24, 10), capMat);
    boot.position.set(i * 0.26, -0.06, 0.1);
    g.add(boot);
  }

  // Front LED indicator dome
  const led = new THREE.Mesh(new THREE.SphereGeometry(0.11, 12, 12), ledMat);
  led.position.set(0, 0.62, 0.4);
  g.add(led);

  return g;
}

function buildOnuMesh(health: OpticalHealth): THREE.Group {
  const g = new THREE.Group();
  const color = healthColorHex(health);
  const bodyMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, metalness: 0.4, roughness: 0.38 });
  const ledMat = new THREE.MeshStandardMaterial({
    color,
    emissive: color,
    emissiveIntensity: 1.15,
    roughness: 0.2,
  });
  const antennaMat = new THREE.MeshStandardMaterial({ color: 0x475569, metalness: 0.6, roughness: 0.35 });

  const base = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.22, 0.54), bodyMat);
  base.position.y = 0.11;
  g.add(base);

  // Dual Wi-Fi antennas
  for (const ax of [-0.26, 0.26]) {
    const ant = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.03, 0.42, 8), antennaMat);
    ant.position.set(ax, 0.32, -0.22);
    ant.rotation.x = -0.15;
    g.add(ant);
  }

  // Optical status crown
  const crown = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.06, 0.06), ledMat);
  crown.position.set(0, 0.23, 0.21);
  g.add(crown);

  return g;
}

export const ThreeTopologyVisualizer: React.FC<ThreeTopologyVisualizerProps> = ({
  routers,
  olts,
  splitters,
  subscribers,
  focusedSubscriberId,
  onInspectOnu,
  onLocateInGis,
}) => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const [selectedNode, setSelectedNode] = useState<SelectedTopologyNode | null>(null);
  const [preset, setPreset] = useState<CameraPreset>('full');
  const [healthFilter, setHealthFilter] = useState<HealthFilter>('All');
  const [packetsPaused, setPacketsPaused] = useState(false);
  const [packetSpeed, setPacketSpeed] = useState<'normal' | 'turbo'>('normal');
  const [dockCollapsed, setDockCollapsed] = useState(false);
  const [rendererMode, setRendererMode] = useState<'WebGL2' | 'Software'>('WebGL2');

  const packetsPausedRef = useRef(packetsPaused);
  packetsPausedRef.current = packetsPaused;
  const packetSpeedRef = useRef(packetSpeed);
  packetSpeedRef.current = packetSpeed;

  const cameraMoveRef = useRef<{
    targetPos: THREE.Vector3;
    targetLook: THREE.Vector3;
    active: boolean;
  }>({
    targetPos: new THREE.Vector3(0, 12.5, 22),
    targetLook: new THREE.Vector3(0, 0, 0),
    active: false,
  });

  const hitEntriesRef = useRef<NodeHitEntry[]>([]);

  const filteredSubscribers = useMemo(() => {
    if (healthFilter === 'All') return subscribers;
    return subscribers.filter((s) => s.opticalHealth === healthFilter);
  }, [subscribers, healthFilter]);

  // Trigger camera preset moves cleanly
  function applyPreset(nextPreset: CameraPreset) {
    setPreset(nextPreset);
    if (nextPreset === 'full') {
      cameraMoveRef.current = {
        targetPos: new THREE.Vector3(0, 13.5, 23),
        targetLook: new THREE.Vector3(0, 0, 0),
        active: true,
      };
    } else if (nextPreset === 'core') {
      cameraMoveRef.current = {
        targetPos: new THREE.Vector3(0, 6.5, 4.5),
        targetLook: new THREE.Vector3(0, 0.5, -5.8),
        active: true,
      };
    } else if (nextPreset === 'splitters') {
      cameraMoveRef.current = {
        targetPos: new THREE.Vector3(0, 7.2, 8.2),
        targetLook: new THREE.Vector3(0, 0.3, 1.0),
        active: true,
      };
    } else {
      cameraMoveRef.current = {
        targetPos: new THREE.Vector3(0, 6.8, 16.5),
        targetLook: new THREE.Vector3(0, 0.2, 7.6),
        active: true,
      };
    }
  }

  // Focus on an ONU if requested externally (e.g. "Locate on 3D Map" button)
  useEffect(() => {
    if (!focusedSubscriberId) return;
    const found = hitEntriesRef.current.find(
      (entry) => entry.node.kind === 'onu' && entry.node.data.id === focusedSubscriberId
    );
    if (found) {
      setSelectedNode(found.node);
      cameraMoveRef.current = {
        targetPos: new THREE.Vector3(found.worldPos.x + 2.4, found.worldPos.y + 3.2, found.worldPos.z + 4.4),
        targetLook: found.worldPos.clone(),
        active: true,
      };
    }
  }, [focusedSubscriberId, filteredSubscribers]);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const width = container.clientWidth || 960;
    const height = container.clientHeight || 520;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x060a14);
    scene.fog = new THREE.FogExp2(0x060a14, 0.016);

    const camera = new THREE.PerspectiveCamera(46, width / height, 0.1, 160);
    camera.position.set(0, 13.5, 23);

    const renderer = new THREE.WebGLRenderer({
      antialias: true,
      powerPreference: 'high-performance',
    });
    const isSoftware = detectSoftwareGl(renderer);
    setRendererMode(isSoftware ? 'Software' : 'WebGL2');

    renderer.setPixelRatio(isSoftware ? 1 : Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(width, height);
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.15;
    renderer.shadowMap.enabled = !isSoftware;
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    // Environment lighting (PMREM RoomEnvironment)
    const pmrem = new THREE.PMREMGenerator(renderer);
    const envTarget = pmrem.fromScene(new RoomEnvironment(), 0.04);
    scene.environment = envTarget.texture;
    scene.environmentIntensity = 0.72;

    const hemi = new THREE.HemisphereLight(0x67e8f9, 0x0f172a, 0.75);
    scene.add(hemi);

    const keyLight = new THREE.DirectionalLight(0xe0f2fe, 1.35);
    keyLight.position.set(10, 18, 12);
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0x10b981, 0.65);
    rimLight.position.set(-12, 8, -10);
    scene.add(rimLight);

    // Subtle NOC grid floor + tier planes
    const grid = new THREE.GridHelper(38, 38, 0x1e3a5f, 0x0f1b2e);
    grid.position.y = -0.02;
    scene.add(grid);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.07;
    controls.maxPolarAngle = Math.PI / 2.08;
    controls.minDistance = 4;
    controls.maxDistance = 42;
    controls.target.set(0, 0, 0);

    // Hierarchy layout coordinates (Z-axis tiers: Router -> OLT -> Splitters -> ONUs)
    const hitEntries: NodeHitEntry[] = [];
    const fiberCurves: FiberLinkCurve[] = [];
    const disposableGeos: THREE.BufferGeometry[] = [];
    const disposableMats: THREE.Material[] = [];

    const registerGroupDisposables = (grp: THREE.Object3D) => {
      grp.traverse((obj) => {
        if ((obj as THREE.Mesh).isMesh) {
          const m = obj as THREE.Mesh;
          if (m.geometry) disposableGeos.push(m.geometry);
          if (Array.isArray(m.material)) m.material.forEach((mat) => disposableMats.push(mat));
          else if (m.material) disposableMats.push(m.material);
        }
      });
    };

    // Tier 1: Core MikroTik Routers (z = -8.5)
    const routerPositions = new Map<string, THREE.Vector3>();
    const activeRouters = routers.slice(0, 2);
    activeRouters.forEach((rt, idx) => {
      const x = activeRouters.length === 1 ? 0 : (idx - (activeRouters.length - 1) / 2) * 8;
      const pos = new THREE.Vector3(x, 0, -8.5);
      routerPositions.set(rt.id, pos);
      const mesh = buildRouterMesh();
      mesh.position.copy(pos);
      mesh.userData = { nodeIndex: hitEntries.length };
      scene.add(mesh);
      registerGroupDisposables(mesh);
      hitEntries.push({ group: mesh, node: { kind: 'router', data: rt }, worldPos: pos.clone() });
    });

    // Tier 2: OLT Devices (z = -3.8)
    const oltPositions = new Map<string, THREE.Vector3>();
    olts.forEach((olt, idx) => {
      const span = Math.max(6, olts.length * 5.6);
      const x = olts.length === 1 ? 0 : -span / 2 + (idx / Math.max(1, olts.length - 1)) * span;
      const pos = new THREE.Vector3(x, 0, -3.8);
      oltPositions.set(olt.id, pos);

      const mesh = buildOltMesh(olt.vendor);
      mesh.position.copy(pos);
      mesh.userData = { nodeIndex: hitEntries.length };
      scene.add(mesh);
      registerGroupDisposables(mesh);
      hitEntries.push({ group: mesh, node: { kind: 'olt', data: olt }, worldPos: pos.clone() });

      const parentPos = routerPositions.get(olt.uplinkRouterId) || routerPositions.values().next().value;
      if (parentPos) {
        const mid = new THREE.Vector3(
          (parentPos.x + pos.x) * 0.5,
          1.3,
          (parentPos.z + pos.z) * 0.5
        );
        const curve = new THREE.CatmullRomCurve3([
          new THREE.Vector3(parentPos.x, 0.5, parentPos.z + 0.8),
          mid,
          new THREE.Vector3(pos.x, 0.45, pos.z - 0.7),
        ]);
        fiberCurves.push({ curve, color: 0x22d3ee, speed: 0.48, health: 'Optimal' });
      }
    });

    // Tier 3: Optical Splitters (z = 1.6)
    const splitterPositions = new Map<string, THREE.Vector3>();
    splitters.forEach((spl, idx) => {
      const span = Math.max(10, splitters.length * 3.1);
      const x = splitters.length === 1 ? 0 : -span / 2 + (idx / Math.max(1, splitters.length - 1)) * span;
      const pos = new THREE.Vector3(x, 0, 1.6);
      splitterPositions.set(spl.id, pos);

      const connectedSubs = filteredSubscribers.filter((s) => s.splitterId === spl.id);
      const hasAlert = connectedSubs.some((s) => s.opticalHealth !== 'Optimal');

      const mesh = buildSplitterMesh(hasAlert);
      mesh.position.copy(pos);
      mesh.userData = { nodeIndex: hitEntries.length };
      scene.add(mesh);
      registerGroupDisposables(mesh);
      hitEntries.push({ group: mesh, node: { kind: 'splitter', data: spl }, worldPos: pos.clone() });

      const oltPos = oltPositions.get(spl.oltId) || oltPositions.values().next().value;
      if (oltPos) {
        const worstHealth: OpticalHealth = connectedSubs.some((s) => s.opticalHealth === 'LOS / Critical')
          ? 'LOS / Critical'
          : hasAlert
            ? 'Weak Signal'
            : 'Optimal';
        const curve = new THREE.CatmullRomCurve3([
          new THREE.Vector3(oltPos.x, 0.35, oltPos.z + 0.7),
          new THREE.Vector3((oltPos.x + pos.x) * 0.5, 0.95, (oltPos.z + pos.z) * 0.5),
          new THREE.Vector3(pos.x, 0.45, pos.z - 0.35),
        ]);
        fiberCurves.push({
          curve,
          color: healthColorHex(worstHealth),
          speed: worstHealth === 'LOS / Critical' ? 0.14 : 0.4,
          health: worstHealth,
        });
      }
    });

    // Tier 4: Customer ONUs (z = 6.8 to 8.8)
    const visibleSubs = filteredSubscribers.slice(0, 18);
    visibleSubs.forEach((sub, idx) => {
      const splPos = splitterPositions.get(sub.splitterId);
      const span = Math.max(12, visibleSubs.length * 1.9);
      const x = visibleSubs.length === 1 ? 0 : -span / 2 + (idx / Math.max(1, visibleSubs.length - 1)) * span;
      const zOffset = (idx % 2) * 1.45;
      const pos = new THREE.Vector3(x, 0, 6.8 + zOffset);

      const mesh = buildOnuMesh(sub.opticalHealth);
      mesh.position.copy(pos);
      mesh.userData = { nodeIndex: hitEntries.length };
      scene.add(mesh);
      registerGroupDisposables(mesh);
      hitEntries.push({ group: mesh, node: { kind: 'onu', data: sub }, worldPos: pos.clone() });

      if (splPos) {
        const curve = new THREE.CatmullRomCurve3([
          new THREE.Vector3(splPos.x, 0.35, splPos.z + 0.35),
          new THREE.Vector3((splPos.x + pos.x) * 0.5, 0.72 + (idx % 3) * 0.15, (splPos.z + pos.z) * 0.5),
          new THREE.Vector3(pos.x, 0.15, pos.z - 0.2),
        ]);
        fiberCurves.push({
          curve,
          color: healthColorHex(sub.opticalHealth),
          speed: sub.opticalHealth === 'LOS / Critical' ? 0.12 : sub.opticalHealth === 'Weak Signal' ? 0.28 : 0.52,
          health: sub.opticalHealth,
        });
      }
    });

    hitEntriesRef.current = hitEntries;

    // Build TubeGeometry optical cables
    fiberCurves.forEach((fc) => {
      const tubeGeo = new THREE.TubeGeometry(fc.curve, 24, 0.032, 6, false);
      const tubeMat = new THREE.MeshStandardMaterial({
        color: fc.color,
        emissive: fc.color,
        emissiveIntensity: fc.health === 'LOS / Critical' ? 0.85 : 0.55,
        roughness: 0.3,
        metalness: 0.2,
      });
      const tube = new THREE.Mesh(tubeGeo, tubeMat);
      scene.add(tube);
      disposableGeos.push(tubeGeo);
      disposableMats.push(tubeMat);
    });

    // InstancedMesh for glowing data packets (2 packets per fiber curve)
    const packetsPerLink = 2;
    const totalPackets = Math.max(1, fiberCurves.length * packetsPerLink);
    const packetGeo = new THREE.SphereGeometry(0.095, 10, 10);
    const packetMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
    const packetInstanced = new THREE.InstancedMesh(packetGeo, packetMat, totalPackets);
    packetInstanced.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    scene.add(packetInstanced);
    disposableGeos.push(packetGeo);
    disposableMats.push(packetMat);

    // Pre-allocated math helpers outside render loop
    const tmpVec = new THREE.Vector3();
    const tmpMat = new THREE.Matrix4();
    const tmpColor = new THREE.Color();

    fiberCurves.forEach((fc, linkIdx) => {
      tmpColor.setHex(fc.health === 'Optimal' ? 0x5eead4 : fc.color);
      for (let p = 0; p < packetsPerLink; p++) {
        packetInstanced.setColorAt(linkIdx * packetsPerLink + p, tmpColor);
      }
    });
    if (packetInstanced.instanceColor) {
      packetInstanced.instanceColor.needsUpdate = true;
    }

    // Pointer raycasting for node inspection
    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2();
    let pointerDownPos = { x: 0, y: 0 };

    const handlePointerDown = (e: PointerEvent) => {
      pointerDownPos = { x: e.clientX, y: e.clientY };
    };

    const handlePointerUp = (e: PointerEvent) => {
      const dist = Math.hypot(e.clientX - pointerDownPos.x, e.clientY - pointerDownPos.y);
      if (dist > 6) return; // Ignore drags
      const rect = renderer.domElement.getBoundingClientRect();
      pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointer, camera);

      const targets = hitEntries.map((h) => h.group);
      const hits = raycaster.intersectObjects(targets, true);
      if (hits.length > 0) {
        let obj: THREE.Object3D | null = hits[0].object;
        while (obj && obj.userData?.nodeIndex === undefined) {
          obj = obj.parent;
        }
        if (obj && typeof obj.userData?.nodeIndex === 'number') {
          const entry = hitEntries[obj.userData.nodeIndex];
          if (entry) {
            setSelectedNode(entry.node);
            cameraMoveRef.current = {
              targetPos: new THREE.Vector3(
                entry.worldPos.x + 2.8,
                entry.worldPos.y + 3.4,
                entry.worldPos.z + 4.8
              ),
              targetLook: entry.worldPos.clone(),
              active: true,
            };
          }
        }
      }
    };

    renderer.domElement.addEventListener('pointerdown', handlePointerDown);
    renderer.domElement.addEventListener('pointerup', handlePointerUp);

    // ResizeObserver
    const ro = new ResizeObserver((entries) => {
      const entry = entries[0];
      if (!entry) return;
      const w = Math.max(320, Math.floor(entry.contentRect.width));
      const h = Math.max(320, Math.floor(entry.contentRect.height));
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    });
    ro.observe(container);

    // Render loop with software-GL afterDraw frame pacing
    let disposed = false;
    let rafId = 0;
    let timerId: ReturnType<typeof setTimeout> | null = null;
    let simTime = 0;
    let lastTime = performance.now();
    const glCtx = renderer.getContext() as WebGL2RenderingContext;

    const afterDraw = (cb: () => void) => {
      if (!isSoftware) {
        rafId = requestAnimationFrame(cb);
        return;
      }
      if (typeof glCtx.fenceSync === 'function') {
        const sync = glCtx.fenceSync(glCtx.SYNC_GPU_COMMANDS_COMPLETE, 0);
        if (!sync) {
          timerId = setTimeout(cb, 80);
          return;
        }
        glCtx.flush();
        const check = () => {
          if (disposed) {
            glCtx.deleteSync(sync);
            return;
          }
          const res = glCtx.clientWaitSync(sync, 0, 0);
          if (res === glCtx.TIMEOUT_EXPIRED) {
            timerId = setTimeout(check, 24);
          } else {
            glCtx.deleteSync(sync);
            timerId = setTimeout(cb, 80);
          }
        };
        timerId = setTimeout(check, 80);
      } else {
        timerId = setTimeout(cb, 80);
      }
    };

    const tick = () => {
      if (disposed) return;
      const now = performance.now();
      const dt = Math.min(0.08, (now - lastTime) / 1000);
      lastTime = now;

      if (!packetsPausedRef.current) {
        const mult = packetSpeedRef.current === 'turbo' ? 2.1 : 1.0;
        simTime += dt * mult;
      }

      if (cameraMoveRef.current.active) {
        camera.position.lerp(cameraMoveRef.current.targetPos, 0.08);
        controls.target.lerp(cameraMoveRef.current.targetLook, 0.08);
        if (camera.position.distanceTo(cameraMoveRef.current.targetPos) < 0.08) {
          cameraMoveRef.current.active = false;
        }
      }

      // Animate packets along curves
      for (let i = 0; i < fiberCurves.length; i++) {
        const fc = fiberCurves[i];
        for (let p = 0; p < packetsPerLink; p++) {
          const t = (simTime * fc.speed + p * 0.5 + i * 0.13) % 1;
          fc.curve.getPointAt(t, tmpVec);
          tmpMat.makeTranslation(tmpVec.x, tmpVec.y, tmpVec.z);
          packetInstanced.setMatrixAt(i * packetsPerLink + p, tmpMat);
        }
      }
      packetInstanced.instanceMatrix.needsUpdate = true;

      controls.update();
      renderer.render(scene, camera);
      afterDraw(tick);
    };

    tick();

    return () => {
      disposed = true;
      if (rafId) cancelAnimationFrame(rafId);
      if (timerId) clearTimeout(timerId);
      ro.disconnect();
      renderer.domElement.removeEventListener('pointerdown', handlePointerDown);
      renderer.domElement.removeEventListener('pointerup', handlePointerUp);
      controls.dispose();
      disposableGeos.forEach((g) => g.dispose());
      disposableMats.forEach((m) => m.dispose());
      envTarget.dispose();
      pmrem.dispose();
      renderer.dispose();
    };
  }, [routers, olts, splitters, filteredSubscribers]);

  const alertCount = subscribers.filter((s) => s.opticalHealth !== 'Optimal').length;

  return (
    <div className="noc-card relative overflow-hidden rounded-xl">
      {/* Solid dark header strip above canvas */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800/80 bg-[#0b1120] px-5 py-3.5">
        <div>
          <div className="flex items-center gap-2">
            <Radio className="h-4 w-4 text-cyan-400" />
            <h3 className="font-display text-sm font-bold text-slate-100">
              3D Interactive FTTH Optical Topology Visualizer
            </h3>
            <span className="font-mono text-[11px] text-cyan-400">[{rendererMode}]</span>
          </div>
          <p className="mt-0.5 text-xs text-slate-400">
            Core MikroTik → OLT (VSOL / BDCOM / TBS) → Optical Splitters → Customer ONUs · Click any 3D node to inspect
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-4 text-xs">
          <span className="inline-flex items-center gap-1.5 text-emerald-400">
            <span className="h-2 w-2 rounded-full bg-emerald-400" />
            Healthy dBm
          </span>
          <span className="inline-flex items-center gap-1.5 text-amber-400">
            <span className="h-2 w-2 rounded-full bg-amber-400" />
            Weak Attenuation
          </span>
          <span className="inline-flex items-center gap-1.5 text-rose-400">
            <span className="h-2 w-2 rounded-full bg-rose-500" />
            LOS / Fiber Cut ({alertCount})
          </span>
        </div>
      </div>

      {/* 3D WebGL Viewport */}
      <div className="relative h-[490px] w-full bg-[#060a14]">
        <div ref={mountRef} className="h-full w-full cursor-grab active:cursor-grabbing" />

        {/* Floating Inspector Card (solid surface, zero backdrop-blur over WebGL) */}
        {selectedNode && (
          <div className="absolute right-4 top-4 z-20 w-80 rounded-xl border border-slate-700 bg-[#0d1526] p-4 shadow-2xl">
            <div className="flex items-start justify-between gap-2 border-b border-slate-800 pb-2.5">
              <div className="flex items-center gap-2">
                {selectedNode.kind === 'router' && <RouterIcon className="h-4 w-4 text-cyan-400" />}
                {selectedNode.kind === 'olt' && <Server className="h-4 w-4 text-sky-400" />}
                {selectedNode.kind === 'splitter' && <MapPin className="h-4 w-4 text-emerald-400" />}
                {selectedNode.kind === 'onu' && <Activity className="h-4 w-4 text-cyan-400" />}
                <div>
                  <div className="font-mono text-[11px] font-semibold uppercase text-cyan-400">
                    {selectedNode.kind === 'onu'
                      ? selectedNode.data.userId
                      : selectedNode.kind === 'splitter'
                        ? selectedNode.data.code
                        : selectedNode.kind.toUpperCase()}
                  </div>
                  <div className="text-sm font-bold text-slate-100">
                    {selectedNode.kind === 'onu' ? selectedNode.data.fullName : selectedNode.data.name}
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setSelectedNode(null)}
                className="rounded-md p-1 text-slate-400 hover:bg-slate-800 hover:text-slate-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {selectedNode.kind === 'router' && (
              <dl className="mt-3 space-y-1.5 text-xs">
                <div className="flex justify-between">
                  <dt className="text-slate-400">Host / ROS</dt>
                  <dd className="font-mono text-slate-200">
                    {selectedNode.data.host} (v{selectedNode.data.rosVersion})
                  </dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-slate-400">Model</dt>
                  <dd className="text-slate-200">{selectedNode.data.model}</dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-slate-400">CPU Load / Sessions</dt>
                  <dd className="font-mono text-cyan-300 tabular-nums">
                    {selectedNode.data.cpuLoad}% · {selectedNode.data.activePppoeSessions} active
                  </dd>
                </div>
              </dl>
            )}

            {selectedNode.kind === 'olt' && (
              <dl className="mt-3 space-y-1.5 text-xs">
                <div className="flex justify-between">
                  <dt className="text-slate-400">Vendor / Type</dt>
                  <dd className="font-semibold text-slate-200">
                    {selectedNode.data.vendor} {selectedNode.data.ponType}
                  </dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-slate-400">Management IP</dt>
                  <dd className="font-mono text-slate-200">{selectedNode.data.ipAddress}</dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-slate-400">PON Tx / Active ONUs</dt>
                  <dd className="font-mono text-emerald-400 tabular-nums">
                    +{selectedNode.data.txPowerDbm.toFixed(1)} dBm · {selectedNode.data.activeOnus} ONUs
                  </dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-slate-400">POP Rack</dt>
                  <dd className="text-slate-300">{selectedNode.data.location}</dd>
                </div>
              </dl>
            )}

            {selectedNode.kind === 'splitter' && (() => {
              const sp = selectedNode.data;
              const stats = getSplitterPortStats(sp, subscribers);
              const parentOlt = olts.find((o) => o.id === sp.oltId);
              const oltCoord = parentOlt ? getOltCoords(parentOlt, 0) : null;
              const gpsTrunk =
                oltCoord && isValidLatLng(sp.latitude, sp.longitude)
                  ? haversineMeters(oltCoord.lat, oltCoord.lng, sp.latitude, sp.longitude)
                  : null;
              return (
                <div className="mt-3 space-y-2.5 text-xs">
                  <dl className="space-y-1.5">
                    <div className="flex justify-between">
                      <dt className="text-slate-400">Pole & Split Ratio</dt>
                      <dd className="font-mono text-slate-200">
                        {sp.poleNumber} ({sp.ratio})
                      </dd>
                    </div>
                    <div className="flex justify-between">
                      <dt className="text-slate-400">GPS Coordinates</dt>
                      <dd className="font-mono text-cyan-300 tabular-nums">
                        {sp.latitude.toFixed(5)}, {sp.longitude.toFixed(5)}
                      </dd>
                    </div>
                    <div className="flex justify-between">
                      <dt className="text-slate-400">OTDR / GPS Trunk</dt>
                      <dd className="font-mono text-cyan-300 tabular-nums">
                        {Math.round(sp.trunkDistanceKm * 1000).toLocaleString()}m
                        {gpsTrunk !== null ? ` · GPS ${formatDistanceMeters(gpsTrunk)}` : ''}
                      </dd>
                    </div>
                    <div className="flex justify-between">
                      <dt className="text-slate-400">Ports Occupied</dt>
                      <dd
                        className={`font-mono font-semibold tabular-nums ${
                          stats.isFull ? 'text-rose-400' : 'text-emerald-400'
                        }`}
                      >
                        {stats.used} / {stats.total} ({stats.free} Free)
                      </dd>
                    </div>
                    <div className="text-[11px] text-slate-400">{sp.locationAddress}</div>
                  </dl>
                  {onLocateInGis && (
                    <button
                      type="button"
                      onClick={() => onLocateInGis(sp.id)}
                      className="w-full rounded-lg border border-cyan-500/40 bg-cyan-500/10 py-1.5 text-xs font-semibold text-cyan-300 hover:bg-cyan-500/20"
                    >
                      Inspect on GIS Fiber Map
                    </button>
                  )}
                </div>
              );
            })()}

            {selectedNode.kind === 'onu' && (() => {
              const sub = selectedNode.data;
              const sp = splitters.find((x) => x.id === sub.splitterId);
              const homeCoord = getSubscriberCoords(sub, sp);
              const gpsDrop =
                sp && isValidLatLng(sp.latitude, sp.longitude)
                  ? haversineMeters(sp.latitude, sp.longitude, homeCoord.lat, homeCoord.lng)
                  : null;
              return (
                <div className="mt-3 space-y-2.5 text-xs">
                  <dl className="space-y-1.5">
                    <div className="flex justify-between">
                      <dt className="text-slate-400">ONU Rx Optical Power</dt>
                      <dd
                        className={`font-mono font-bold tabular-nums ${
                          sub.opticalHealth === 'Optimal'
                            ? 'text-emerald-400'
                            : sub.opticalHealth === 'Weak Signal'
                              ? 'text-amber-400'
                              : 'text-rose-400'
                        }`}
                      >
                        {sub.onuRxDbm.toFixed(2)} dBm ({sub.opticalHealth})
                      </dd>
                    </div>
                    <div className="flex justify-between">
                      <dt className="text-slate-400">Home GPS</dt>
                      <dd className="font-mono text-cyan-300 tabular-nums">
                        {homeCoord.lat.toFixed(5)}, {homeCoord.lng.toFixed(5)}
                      </dd>
                    </div>
                    <div className="flex justify-between">
                      <dt className="text-slate-400">OTDR Fiber Length</dt>
                      <dd className="font-mono text-cyan-300 tabular-nums">
                        {sub.oltToSplitterMeters}m + {sub.splitterToOnuMeters}m ={' '}
                        {(sub.oltToSplitterMeters + sub.splitterToOnuMeters).toLocaleString()}m
                      </dd>
                    </div>
                    {gpsDrop !== null && (
                      <div className="flex justify-between">
                        <dt className="text-slate-400">Straight-Line Drop (GPS)</dt>
                        <dd className="font-mono text-emerald-400 tabular-nums">
                          {formatDistanceMeters(gpsDrop)} ({sp?.code} P#{sub.splitterPort})
                        </dd>
                      </div>
                    )}
                    <div className="flex justify-between">
                      <dt className="text-slate-400">PPPoE / VLAN</dt>
                      <dd className="font-mono text-slate-200">
                        {sub.pppoeUsername} · VLAN {sub.vlanId}
                      </dd>
                    </div>
                    <div className="flex justify-between">
                      <dt className="text-slate-400">Live Speed</dt>
                      <dd className="font-mono text-slate-200 tabular-nums">
                        ↓{sub.currentRxMbps} / ↑{sub.currentTxMbps} Mbps
                      </dd>
                    </div>
                  </dl>
                  <div className="flex gap-2">
                    {onInspectOnu && (
                      <button
                        type="button"
                        onClick={() => onInspectOnu(sub)}
                        className="flex-1 rounded-lg bg-cyan-600 py-1.5 text-xs font-semibold text-white hover:bg-cyan-500"
                      >
                        ONU Diagnostics
                      </button>
                    )}
                    {onLocateInGis && (
                      <button
                        type="button"
                        onClick={() => onLocateInGis(sub.splitterId, sub.id)}
                        className="rounded-lg border border-slate-700 bg-slate-800 px-3 py-1.5 text-xs font-semibold text-slate-200 hover:bg-slate-700"
                      >
                        GIS
                      </button>
                    )}
                  </div>
                </div>
              );
            })()}
          </div>
        )}

        {/* Collapsible Bottom Control Dock */}
        <div className="absolute bottom-3 left-1/2 z-20 -translate-x-1/2">
          {dockCollapsed ? (
            <button
              type="button"
              onClick={() => setDockCollapsed(false)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-[#0d1526] px-3.5 py-1.5 text-xs font-semibold text-slate-200 shadow-lg hover:border-cyan-500/60"
            >
              <Eye className="h-3.5 w-3.5 text-cyan-400" />
              <span>Show 3D Controls</span>
              <ChevronUp className="h-3.5 w-3.5" />
            </button>
          ) : (
            <div className="flex flex-wrap items-center gap-2 rounded-xl border border-slate-700 bg-[#0d1526] px-3 py-2 shadow-2xl">
              <div className="flex items-center gap-1 border-r border-slate-800 pr-2">
                {(
                  [
                    { id: 'full', label: 'Full Topology' },
                    { id: 'core', label: 'Core & OLTs' },
                    { id: 'splitters', label: 'Splitters' },
                    { id: 'edge', label: 'ONU Edge' },
                  ] as const
                ).map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => applyPreset(item.id)}
                    className={`rounded-md px-2.5 py-1 text-[11px] font-semibold transition-colors whitespace-nowrap ${
                      preset === item.id
                        ? 'bg-cyan-500/20 text-cyan-300 border border-cyan-500/40'
                        : 'text-slate-400 hover:text-slate-100'
                    }`}
                  >
                    {item.label}
                  </button>
                ))}
              </div>

              <div className="flex items-center gap-1 border-r border-slate-800 pr-2">
                {(['All', 'Optimal', 'Weak Signal', 'LOS / Critical'] as const).map((hf) => (
                  <button
                    key={hf}
                    type="button"
                    onClick={() => setHealthFilter(hf)}
                    className={`rounded-md px-2 py-1 text-[11px] font-semibold whitespace-nowrap ${
                      healthFilter === hf
                        ? 'bg-slate-700 text-white'
                        : 'text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    {hf === 'Weak Signal' ? 'Weak' : hf === 'LOS / Critical' ? 'LOS' : hf}
                  </button>
                ))}
              </div>

              <button
                type="button"
                onClick={() => setPacketsPaused((v) => !v)}
                className="inline-flex items-center gap-1 rounded-md border border-slate-700 bg-slate-800/80 px-2.5 py-1 text-[11px] font-semibold text-slate-200 hover:border-cyan-500/50 whitespace-nowrap"
              >
                {packetsPaused ? <Play className="h-3 w-3 text-emerald-400" /> : <Pause className="h-3 w-3 text-amber-400" />}
                <span>{packetsPaused ? 'Resume' : 'Pause'}</span>
              </button>

              <button
                type="button"
                onClick={() => setPacketSpeed((s) => (s === 'normal' ? 'turbo' : 'normal'))}
                className="rounded-md border border-slate-700 bg-slate-800/80 px-2.5 py-1 font-mono text-[11px] font-semibold text-cyan-300 hover:border-cyan-500/50 whitespace-nowrap"
              >
                {packetSpeed === 'turbo' ? '2x Flow' : '1x Flow'}
              </button>

              <button
                type="button"
                onClick={() => setDockCollapsed(true)}
                title="Hide Controls"
                className="rounded-md p-1 text-slate-400 hover:bg-slate-800 hover:text-slate-100"
              >
                <ChevronDown className="h-3.5 w-3.5" />
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

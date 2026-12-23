import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { ChevronDown, ChevronUp, Eye, EyeOff, Layers, RotateCcw, Ruler, Grid3X3 } from 'lucide-react';
import { COMPONENT_CATALOG, FRAME_DIMS } from '../cad/frameSpec';
import { buildPhantom2Frame, type BuiltFrameAssembly } from '../viewer/frameBuilder';
import { createFrameMaterials, type FrameMaterialLibrary } from '../viewer/materials';

type CameraPresetId = 'iso' | 'top' | 'front' | 'side' | 'gimbal' | 'battery';

interface CameraPreset {
  id: CameraPresetId;
  label: string;
  pos: [number, number, number];
  target: [number, number, number];
}

const CAMERA_PRESETS: CameraPreset[] = [
  { id: 'iso', label: '3/4 Iso', pos: [0.58, 0.42, -0.60], target: [0.0, 0.105, 0.025] },
  { id: 'top', label: 'Atas', pos: [0.0, 0.70, 0.01], target: [0.0, 0.18, 0.02] },
  { id: 'front', label: 'Depan', pos: [0.0, 0.14, -0.66], target: [0.0, 0.115, 0.0] },
  { id: 'side', label: 'Samping', pos: [0.70, 0.15, 0.02], target: [0.0, 0.12, 0.03] },
  { id: 'gimbal', label: 'Gimbal', pos: [0.16, 0.12, -0.26], target: [0.0, 0.15, -0.075] },
  { id: 'battery', label: 'Baterai', pos: [-0.28, 0.25, 0.42], target: [0.0, 0.18, 0.11] },
];

const _tmpVec = new THREE.Vector3();

function createContactShadowTexture(): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(size / 2, size / 2, size * 0.05, size / 2, size / 2, size * 0.48);
  grad.addColorStop(0, 'rgba(15, 23, 42, 0.28)');
  grad.addColorStop(0.55, 'rgba(15, 23, 42, 0.11)');
  grad.addColorStop(1, 'rgba(15, 23, 42, 0.0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function CadViewport() {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const [explode, setExplode] = useState(0);
  const [activePreset, setActivePreset] = useState<CameraPresetId>('iso');
  const [showWireframe, setShowWireframe] = useState(false);
  const [showGuides, setShowGuides] = useState(false);
  const [showHierarchy, setShowHierarchy] = useState(false);
  const [dockCollapsed, setDockCollapsed] = useState(false);
  const [selectedPart, setSelectedPart] = useState<{ id: string; label: string } | null>(null);
  const [hiddenParts, setHiddenParts] = useState<Record<string, boolean>>({});
  const [contextLost, setContextLost] = useState(false);

  // Refs synced to the imperative Three.js controller without tearing down the canvas
  const explodeTargetRef = useRef(0);
  const presetTargetRef = useRef<{ pos: THREE.Vector3; target: THREE.Vector3 } | null>(null);
  const requestRenderRef = useRef<() => void>(() => {});
  const assemblyRef = useRef<BuiltFrameAssembly | null>(null);
  const matsRef = useRef<FrameMaterialLibrary | null>(null);

  useEffect(() => {
    explodeTargetRef.current = explode;
    requestRenderRef.current();
  }, [explode]);

  useEffect(() => {
    const mats = matsRef.current;
    if (!mats) return;
    mats.carbon.wireframe = showWireframe;
    mats.carbonTube.wireframe = showWireframe;
    mats.carbonBox.wireframe = showWireframe;
    mats.aluminum.wireframe = showWireframe;
    mats.rubber.wireframe = showWireframe;
    mats.steel.wireframe = showWireframe;
    mats.brass.wireframe = showWireframe;
    requestRenderRef.current();
  }, [showWireframe]);

  useEffect(() => {
    const asm = assemblyRef.current;
    if (!asm) return;
    asm.dimensionGuides.visible = showGuides;
    requestRenderRef.current();
  }, [showGuides]);

  useEffect(() => {
    const asm = assemblyRef.current;
    if (!asm) return;
    Object.entries(asm.parts).forEach(([id, group]) => {
      group.visible = !hiddenParts[id];
    });
    requestRenderRef.current();
  }, [hiddenParts]);

  // Keyboard shortcut 'H' toggles bottom dock collapse
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      if (e.key === 'h' || e.key === 'H') {
        setDockCollapsed((prev) => !prev);
      } else if (e.key === 'r' || e.key === 'R') {
        const iso = CAMERA_PRESETS[0];
        presetTargetRef.current = {
          pos: new THREE.Vector3(...iso.pos),
          target: new THREE.Vector3(...iso.target),
        };
        setActivePreset('iso');
        requestRenderRef.current();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    // Detect software WebGL (SwiftShader / llvmpipe / WARP) strictly for rendering cost
    const isSoftwareGl = (() => {
      const probe = document.createElement('canvas').getContext('webgl2');
      if (!probe) return true;
      const ext = probe.getExtension('WEBGL_debug_renderer_info');
      const param = ext ? ext.UNMASKED_RENDERER_WEBGL : probe.RENDERER;
      const gpu = String(probe.getParameter(param));
      probe.getExtension('WEBGL_lose_context')?.loseContext();
      return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
    })();

    const width = container.clientWidth || 800;
    const height = container.clientHeight || 600;

    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl,
      powerPreference: 'high-performance',
    });
    renderer.setSize(width, height);
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    container.appendChild(renderer.domElement);

    const onContextLost = (e: Event) => {
      e.preventDefault();
      setContextLost(true);
    };
    const onContextRestored = () => setContextLost(false);
    renderer.domElement.addEventListener('webglcontextlost', onContextLost);
    renderer.domElement.addEventListener('webglcontextrestored', onContextRestored);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0xeef1f5);
    scene.fog = new THREE.Fog(0xeef1f5, 1.35, 3.2);

    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const envTex = pmremGenerator.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = envTex;
    pmremGenerator.dispose();

    const initialAspect = width / Math.max(1, height);
    const camera = new THREE.PerspectiveCamera(38, initialAspect, 0.008, 10);
    const initialPreset = CAMERA_PRESETS[0];
    const distScale = initialAspect < 1 ? Math.min(1.65, 1.05 / Math.max(0.45, initialAspect)) : 1.0;
    const initTarget = new THREE.Vector3(...initialPreset.target);
    const initPos = new THREE.Vector3(...initialPreset.pos)
      .sub(initTarget)
      .multiplyScalar(distScale)
      .add(initTarget);
    camera.position.copy(initPos);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.target.copy(initTarget);
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.08;
    controls.minDistance = 0.14;
    controls.maxDistance = 1.8;
    controls.maxPolarAngle = Math.PI * 0.495;
    controls.update();

    // 3-point warm/cool studio lighting rig (matches Blender studio rig!)
    const hemi = new THREE.HemisphereLight(0xf1f5f9, 0x94a3b8, 0.85);
    scene.add(hemi);

    const keyLight = new THREE.DirectionalLight(0xfff7ed, 2.1);
    keyLight.position.set(0.62, 0.88, -0.52);
    keyLight.castShadow = !isSoftwareGl;
    keyLight.shadow.mapSize.set(1024, 1024);
    keyLight.shadow.camera.near = 0.1;
    keyLight.shadow.camera.far = 2.6;
    const d = 0.42;
    keyLight.shadow.camera.left = -d;
    keyLight.shadow.camera.right = d;
    keyLight.shadow.camera.top = d;
    keyLight.shadow.camera.bottom = -d;
    keyLight.shadow.bias = -0.0005;
    keyLight.shadow.normalBias = 0.008;
    scene.add(keyLight);

    const fillLight = new THREE.DirectionalLight(0xdbeafe, 0.95);
    fillLight.position.set(-0.75, 0.45, -0.35);
    scene.add(fillLight);

    const rimLight = new THREE.DirectionalLight(0xf8fafc, 1.35);
    rimLight.position.set(-0.28, 0.62, 0.72);
    scene.add(rimLight);

    // Millimeter drafting floor + subtle contact shadow disc
    const grid = new THREE.GridHelper(1.2, 24, 0x94a3b8, 0xcbd5e1);
    grid.position.y = 0.0002;
    const gridMats = Array.isArray(grid.material) ? grid.material : [grid.material];
    gridMats.forEach((m) => {
      m.transparent = true;
      m.opacity = 0.55;
      m.polygonOffset = true;
      m.polygonOffsetFactor = -1;
      m.polygonOffsetUnits = -1;
    });
    scene.add(grid);

    const floorGeom = new THREE.PlaneGeometry(3.5, 3.5);
    const floorMat = new THREE.MeshStandardMaterial({
      color: 0xeaeef3,
      roughness: 0.92,
      metalness: 0.0,
    });
    const floorMesh = new THREE.Mesh(floorGeom, floorMat);
    floorMesh.rotation.x = -Math.PI / 2;
    floorMesh.position.y = -0.0004;
    floorMesh.receiveShadow = true;
    scene.add(floorMesh);

    const contactTex = createContactShadowTexture();
    const contactGeom = new THREE.CircleGeometry(0.28, 48);
    const contactMat = new THREE.MeshBasicMaterial({
      map: contactTex,
      transparent: true,
      depthWrite: false,
      opacity: 0.78,
    });
    const contactDisc = new THREE.Mesh(contactGeom, contactMat);
    contactDisc.rotation.x = -Math.PI / 2;
    contactDisc.position.set(0, 0.0006, 0.02);
    scene.add(contactDisc);

    // Subtle soft grounding strips directly beneath both landing skid rails
    const railShadowGeom = new THREE.PlaneGeometry(0.036, 0.24);
    const railShadowMat = new THREE.MeshBasicMaterial({
      color: 0x0f172a,
      transparent: true,
      opacity: 0.09,
      depthWrite: false,
    });
    for (const sx of [-0.12, 0.12]) {
      const rs = new THREE.Mesh(railShadowGeom, railShadowMat);
      rs.rotation.x = -Math.PI / 2;
      rs.position.set(sx, 0.0008, 0.0);
      scene.add(rs);
    }

    // Build exact procedural drone frame
    const mats = createFrameMaterials(renderer);
    matsRef.current = mats;
    const assembly = buildPhantom2Frame(mats);
    assemblyRef.current = assembly;
    scene.add(assembly.root);

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    // Coalesced on-demand renderer with software-WebGL fence pacing
    let frameId = 0;
    let renderBusy = false;
    let renderDirty = false;
    let disposed = false;
    let currentExplode = 0;
    let lastTime = performance.now();

    function afterDraw(cb: () => void) {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      const sync = gl.fenceSync ? gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0) : null;
      gl.flush();
      if (!sync) {
        frameId = window.setTimeout(cb, 60);
        return;
      }
      const poll = () => {
        if (disposed) {
          gl.deleteSync(sync);
          return;
        }
        const state = gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (state === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 5);
        } else {
          gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 60);
        }
      };
      frameId = window.setTimeout(poll, 5);
    }

    function requestRender() {
      if (disposed) return;
      if (renderBusy) {
        renderDirty = true;
        return;
      }
      renderBusy = true;
      frameId = requestAnimationFrame(() => {
        if (disposed) return;
        renderDirty = false;
        const now = performance.now();
        const dt = Math.min((now - lastTime) / 1000, 0.05);
        lastTime = now;

        let animating = false;

        // Smooth exploded-view transition
        const expTarget = explodeTargetRef.current;
        if (Math.abs(currentExplode - expTarget) > 0.002) {
          currentExplode = isSoftwareGl
            ? expTarget
            : THREE.MathUtils.damp(currentExplode, expTarget, 9, dt);
          if (Math.abs(currentExplode - expTarget) <= 0.002) currentExplode = expTarget;
          else animating = true;

          for (const item of assembly.explodables) {
            _tmpVec.copy(item.explodeOffset).multiplyScalar(currentExplode);
            item.group.position.copy(item.basePos).add(_tmpVec);
          }
        }

        // Smooth scripted camera preset transition (cancelled when user drags!)
        const camGoal = presetTargetRef.current;
        if (camGoal) {
          if (isSoftwareGl) {
            camera.position.copy(camGoal.pos);
            controls.target.copy(camGoal.target);
            presetTargetRef.current = null;
          } else {
            camera.position.lerp(camGoal.pos, 1 - Math.exp(-8 * dt));
            controls.target.lerp(camGoal.target, 1 - Math.exp(-8 * dt));
            if (
              camera.position.distanceTo(camGoal.pos) < 0.003 &&
              controls.target.distanceTo(camGoal.target) < 0.003
            ) {
              camera.position.copy(camGoal.pos);
              controls.target.copy(camGoal.target);
              presetTargetRef.current = null;
            } else {
              animating = true;
            }
          }
        }

        controls.update();
        renderer.render(scene, camera);

        const done = () => {
          renderBusy = false;
          if (renderDirty || animating) requestRender();
        };
        if (isSoftwareGl) afterDraw(done);
        else done();
      });
    }
    requestRenderRef.current = requestRender;

    controls.addEventListener('start', () => {
      presetTargetRef.current = null;
    });
    controls.addEventListener('change', requestRender);

    // Click-to-inspect raycasting (ignore drag orbits)
    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2();
    let downPos = { x: 0, y: 0 };

    const onPointerDown = (e: PointerEvent) => {
      downPos = { x: e.clientX, y: e.clientY };
    };
    const onPointerUp = (e: PointerEvent) => {
      if (Math.hypot(e.clientX - downPos.x, e.clientY - downPos.y) > 5) return;
      const rect = renderer.domElement.getBoundingClientRect();
      pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointer, camera);
      const hits = raycaster.intersectObjects(assembly.selectableMeshes, false);
      const visibleHit = hits.find((h) => {
        let cur: THREE.Object3D | null = h.object;
        while (cur) {
          if (!cur.visible) return false;
          cur = cur.parent;
        }
        return true;
      });
      if (visibleHit && visibleHit.object.userData.partId) {
        setSelectedPart({
          id: String(visibleHit.object.userData.partId),
          label: String(visibleHit.object.userData.label),
        });
      } else {
        setSelectedPart(null);
      }
    };
    renderer.domElement.addEventListener('pointerdown', onPointerDown);
    renderer.domElement.addEventListener('pointerup', onPointerUp);

    // ResizeObserver keeps canvas razor-sharp across tabs and mobile viewports
    const resizeObserver = new ResizeObserver((entries) => {
      const entry = entries[0];
      if (!entry) return;
      const w = Math.max(1, Math.floor(entry.contentRect.width));
      const h = Math.max(1, Math.floor(entry.contentRect.height));
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
      requestRender();
    });
    resizeObserver.observe(container);

    // Initial draw
    requestRender();

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      resizeObserver.disconnect();
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      renderer.domElement.removeEventListener('pointerup', onPointerUp);
      renderer.domElement.removeEventListener('webglcontextlost', onContextLost);
      renderer.domElement.removeEventListener('webglcontextrestored', onContextRestored);
      controls.dispose();
      assembly.dispose();
      mats.dispose();
      floorGeom.dispose();
      floorMat.dispose();
      contactGeom.dispose();
      contactMat.dispose();
      contactTex.dispose();
      railShadowGeom.dispose();
      railShadowMat.dispose();
      envTex.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, []);

  const handlePreset = (preset: CameraPreset) => {
    setActivePreset(preset.id);
    presetTargetRef.current = {
      pos: new THREE.Vector3(...preset.pos),
      target: new THREE.Vector3(...preset.target),
    };
    requestRenderRef.current();
  };

  const togglePartVisibility = (id: string) => {
    setHiddenParts((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  return (
    <div
      className="relative h-full w-full overflow-hidden bg-[#eef1f5]"
      data-testid="cad-viewport-root"
      data-explode={Math.round(explode * 100)}
      data-preset={activePreset}
    >
      {/* Dedicated empty mount point for Three.js WebGL canvas */}
      <div ref={mountRef} className="h-full w-full" data-testid="threejs-canvas-mount" />

      {contextLost && (
        <div className="absolute inset-0 z-30 flex items-center justify-center bg-[#eef1f5]/95 p-6 text-center">
          <div className="max-w-sm border border-slate-300 bg-white p-6">
            <p className="text-sm font-semibold text-slate-900">Konteks WebGL terhenti sementara</p>
            <p className="mt-1 text-xs text-slate-600">
              Muat ulang halaman atau buka tab Skrip Blender untuk mengakses kode Python lengkap.
            </p>
          </div>
        </div>
      )}

      {/* Minimal top-left specification overlay (quiet, unboxed, zero pills) */}
      <div className="pointer-events-none absolute left-4 top-4 z-10 sm:left-6 sm:top-5">
        <p className="text-sm font-semibold tracking-tight text-slate-900">
          DJI Phantom 2 Custom Carbon Frame
        </p>
        <p className="mt-0.5 font-mono text-[11px] text-slate-600 tabular-nums">
          Wheelbase {FRAME_DIMS.wheelbaseDiagonal.toFixed(1)} mm · Skid {FRAME_DIMS.skidHeightToBottomPlate.toFixed(1)} mm · Span {FRAME_DIMS.skidBottomSpan.toFixed(1)} mm
        </p>
        {selectedPart && (
          <p className="mt-1.5 inline-block border border-slate-300 bg-white/95 px-2.5 py-1 text-xs font-medium text-slate-800">
            Dipilih: <span className="font-mono text-[#9f1239]">{selectedPart.id}</span> · {selectedPart.label}
          </p>
        )}
      </div>

      {/* Part visibility drawer — only rendered when user toggles "Komponen" */}
      {showHierarchy && !dockCollapsed && (
        <div
          className="absolute bottom-28 left-1/2 z-20 w-[min(92vw,340px)] -translate-x-1/2 border border-slate-300 bg-white/95 p-3 shadow-lg sm:bottom-24 sm:left-auto sm:right-6 sm:translate-x-0"
          role="dialog"
          aria-label="Visibilitas Komponen 3D"
        >
          <div className="mb-2 flex items-center justify-between border-b border-slate-200 pb-2">
            <span className="text-xs font-semibold text-slate-900">Komponen Frame</span>
            <button
              type="button"
              onClick={() => setHiddenParts({})}
              className="text-[11px] font-medium text-[#9f1239] hover:underline whitespace-nowrap shrink-0"
            >
              Tampilkan semua
            </button>
          </div>
          <ul className="cad-scroll max-h-56 space-y-1 overflow-y-auto pr-1">
            {COMPONENT_CATALOG.map((item) => {
              const hidden = !!hiddenParts[item.id];
              return (
                <li key={item.id}>
                  <button
                    type="button"
                    onClick={() => togglePartVisibility(item.id)}
                    className={`flex w-full items-center justify-between gap-2 px-2 py-1.5 text-left text-xs transition-colors ${
                      hidden
                        ? 'text-slate-400 hover:bg-slate-50'
                        : 'text-slate-800 hover:bg-slate-100'
                    }`}
                  >
                    <span className="truncate font-medium">{item.label}</span>
                    {hidden ? (
                      <EyeOff className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                    ) : (
                      <Eye className="h-3.5 w-3.5 shrink-0 text-slate-600" />
                    )}
                  </button>
                </li>
              );
            })}
          </ul>
        </div>
      )}

      {/* Unified Collapsible Bottom Control Dock (zero side-panel occlusion) */}
      <div
        className={`absolute bottom-4 left-1/2 z-20 flex w-[min(96vw,920px)] -translate-x-1/2 flex-col items-center transition-transform duration-200 ${
          dockCollapsed ? 'translate-y-[calc(100%-26px)]' : 'translate-y-0'
        }`}
      >
        <button
          type="button"
          onClick={() => setDockCollapsed((v) => !v)}
          aria-expanded={!dockCollapsed}
          aria-label={dockCollapsed ? 'Tampilkan kontrol viewport' : 'Sembunyikan kontrol viewport'}
          className="flex items-center gap-1 border border-b-0 border-slate-300 bg-white/95 px-3 py-1 text-[11px] font-medium text-slate-700 hover:text-slate-950 whitespace-nowrap shrink-0"
        >
          {dockCollapsed ? (
            <>
              <ChevronUp className="h-3.5 w-3.5" />
              <span>Tampilkan Kontrol</span>
            </>
          ) : (
            <>
              <ChevronDown className="h-3.5 w-3.5" />
              <span>Sembunyikan</span>
            </>
          )}
        </button>

        <div className="flex w-full flex-wrap items-center justify-between gap-x-4 gap-y-2 border border-slate-300 bg-white/95 px-3.5 py-2.5 shadow-sm sm:flex-nowrap">
          {/* Camera presets */}
          <div className="flex items-center gap-1 overflow-x-auto" role="group" aria-label="Sudut kamera">
            {CAMERA_PRESETS.map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => handlePreset(p)}
                className={`px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                  activePreset === p.id
                    ? 'bg-slate-900 text-white'
                    : 'text-slate-700 hover:bg-slate-100'
                }`}
              >
                {p.label}
              </button>
            ))}
          </div>

          <div className="hidden h-5 w-px bg-slate-200 sm:block" aria-hidden="true" />

          {/* Exploded View slider */}
          <label className="flex min-w-[165px] items-center gap-2 text-xs text-slate-700">
            <span className="font-medium whitespace-nowrap shrink-0">Exploded</span>
            <input
              type="range"
              min={0}
              max={100}
              value={Math.round(explode * 100)}
              onChange={(e) => setExplode(Number(e.target.value) / 100)}
              aria-label="Persentase tampilan terurai"
              className="cad-slider w-24 sm:w-28"
            />
            <span className="w-8 font-mono text-[11px] text-slate-600 tabular-nums">
              {Math.round(explode * 100)}%
            </span>
          </label>

          <div className="hidden h-5 w-px bg-slate-200 sm:block" aria-hidden="true" />

          {/* View toggles */}
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => setShowGuides((v) => !v)}
              aria-pressed={showGuides}
              title="Panduan dimensi 350 / 240 / 175 mm"
              className={`flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                showGuides ? 'bg-[#9f1239] text-white' : 'text-slate-700 hover:bg-slate-100'
              }`}
            >
              <Ruler className="h-3.5 w-3.5" />
              <span>Dimensi</span>
            </button>
            <button
              type="button"
              onClick={() => setShowWireframe((v) => !v)}
              aria-pressed={showWireframe}
              title="Mode wireframe mesh"
              className={`flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                showWireframe ? 'bg-slate-900 text-white' : 'text-slate-700 hover:bg-slate-100'
              }`}
            >
              <Grid3X3 className="h-3.5 w-3.5" />
              <span>Wire</span>
            </button>
            <button
              type="button"
              onClick={() => setShowHierarchy((v) => !v)}
              aria-pressed={showHierarchy}
              title="Daftar visibilitas komponen"
              className={`flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                showHierarchy ? 'bg-slate-900 text-white' : 'text-slate-700 hover:bg-slate-100'
              }`}
            >
              <Layers className="h-3.5 w-3.5" />
              <span>Part</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setExplode(0);
                setHiddenParts({});
                setShowWireframe(false);
                handlePreset(CAMERA_PRESETS[0]);
              }}
              aria-label="Reset tampilan 3D"
              title="Reset tampilan (R)"
              className="p-1.5 text-slate-600 hover:bg-slate-100 hover:text-slate-900"
            >
              <RotateCcw className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

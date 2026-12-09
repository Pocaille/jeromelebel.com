import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import type { Lang, MainViewId } from '../data/content';
import type { ShaderDefinition } from '../data/shaders';
import type { BestOfAudioController } from '../hooks/useBestOfAudio';
import { setupJeromeRig, type JeromeRig } from '../buddy/rigSolver';
import { buildBuddyProps } from '../buddy/propsBuilder';
import {
  computeViewportProjection,
  CornerDepthOccluder,
  type ViewportProjection,
} from '../buddy/domPlatforms';
import {
  type BuddySnapshot,
  JeromeChoreographer,
} from '../buddy/choreography';

interface JeromeBuddyOverlayProps {
  route: MainViewId;
  lang: Lang;
  activeShader: ShaderDefinition;
  audio: BestOfAudioController;
  isSleepingRequested?: boolean;
  onSleepChange?: (sleeping: boolean) => void;
}

const GLB_URL = '/assets/models/jerome-biped.glb';

export default function JeromeBuddyOverlay({
  route,
  lang,
  activeShader,
  audio,
  isSleepingRequested = false,
  onSleepChange,
}: JeromeBuddyOverlayProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const handleGroupRef = useRef<HTMLDivElement | null>(null);
  const handleRef = useRef<HTMLButtonElement | null>(null);

  const routeRef = useRef<MainViewId>(route);
  const audioRef = useRef<BestOfAudioController>(audio);
  const shaderRef = useRef<ShaderDefinition>(activeShader);
  const sleepReqRef = useRef<boolean>(isSleepingRequested);
  const projRef = useRef<ViewportProjection>(
    computeViewportProjection(
      typeof window !== 'undefined' ? window.innerWidth : 1280,
      typeof window !== 'undefined' ? window.innerHeight : 800
    )
  );
  const choreoRef = useRef<JeromeChoreographer | null>(null);
  const rigRef = useRef<JeromeRig | null>(null);
  const keyLightRef = useRef<THREE.DirectionalLight | null>(null);
  const rimLightRef = useRef<THREE.DirectionalLight | null>(null);
  const hemiLightRef = useRef<THREE.HemisphereLight | null>(null);
  const propsRef = useRef<ReturnType<typeof buildBuddyProps> | null>(null);

  const [ready, setReady] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [buddyVisible, setBuddyVisible] = useState(false);
  const [liveStatus, setLiveStatus] = useState('');

  routeRef.current = route;
  audioRef.current = audio;
  shaderRef.current = activeShader;
  sleepReqRef.current = isSleepingRequested;

  // React to route transitions without recreating WebGLRenderer
  useEffect(() => {
    const choreo = choreoRef.current;
    if (!choreo) return;
    const m = audioRef.current.getBeatMetrics();
    choreo.setRoute(route, projRef.current, m.playing || m.awake > 0.08);
  }, [route]);

  // React to sleep / wake toggles
  useEffect(() => {
    const choreo = choreoRef.current;
    if (!choreo) return;
    if (isSleepingRequested) {
      choreo.sendToSleepBehindCorner(projRef.current);
    } else if (choreo.mode === 'SLEEPING') {
      choreo.wakeFromSleep(projRef.current);
    }
  }, [isSleepingRequested]);

  // Harmonize key/rim/hemisphere lights + GLSL rim uniform with active shader theme
  useEffect(() => {
    const { theme } = activeShader;
    if (rigRef.current) {
      rigRef.current.themeUniforms.uThemeAccent.value.set(theme.accent);
      rigRef.current.themeUniforms.uThemeBg.value.set(theme.bgSolid);
    }
    if (propsRef.current) {
      propsRef.current.updatePalette(theme.accent);
    }
    if (keyLightRef.current) {
      keyLightRef.current.color.set(theme.textMain).lerp(new THREE.Color('#ffffff'), 0.65);
    }
    if (rimLightRef.current) {
      rimLightRef.current.color.set(theme.accent);
    }
    if (hemiLightRef.current) {
      hemiLightRef.current.color.set(theme.textMain).lerp(new THREE.Color('#ffffff'), 0.5);
      hemiLightRef.current.groundColor.set(theme.bgSolid);
    }
  }, [activeShader]);

  // Subtle head look-at toward mouse pointer when near
  useEffect(() => {
    const onMove = (e: PointerEvent) => {
      choreoRef.current?.setPointerLookPx(e.clientX, e.clientY, projRef.current);
    };
    window.addEventListener('pointermove', onMove, { passive: true });
    return () => window.removeEventListener('pointermove', onMove);
  }, []);

  // Main Three.js + GLTF + Choreography loop
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    let disposed = false;
    let rafId = 0;

    const renderer = new THREE.WebGLRenderer({
      canvas,
      alpha: true,
      antialias: true,
      powerPreference: 'high-performance',
    });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    renderer.setClearColor(0x000000, 0);

    const scene = new THREE.Scene();
    const initialProj = computeViewportProjection(window.innerWidth, window.innerHeight);
    projRef.current = initialProj;

    const camera = new THREE.PerspectiveCamera(
      initialProj.fovDeg,
      initialProj.widthPx / initialProj.heightPx,
      0.1,
      40
    );
    camera.position.set(0, 0, initialProj.cameraZ);

    const theme = shaderRef.current.theme;
    const hemi = new THREE.HemisphereLight(
      new THREE.Color(theme.textMain).lerp(new THREE.Color('#ffffff'), 0.5),
      new THREE.Color(theme.bgSolid),
      1.15
    );
    const keyLight = new THREE.DirectionalLight(
      new THREE.Color(theme.textMain).lerp(new THREE.Color('#ffffff'), 0.65),
      2.15
    );
    keyLight.position.set(2.4, 4.2, 4.5);

    const rimLight = new THREE.DirectionalLight(new THREE.Color(theme.accent), 1.45);
    rimLight.position.set(-2.6, 2.2, -3.2);

    const fillLight = new THREE.DirectionalLight(0xd8e4ff, 0.55);
    fillLight.position.set(-2.0, -0.5, 2.8);

    scene.add(hemi, keyLight, rimLight, fillLight);
    hemiLightRef.current = hemi;
    keyLightRef.current = keyLight;
    rimLightRef.current = rimLight;

    const occluder = new CornerDepthOccluder();
    scene.add(occluder.mesh);

    const propsRig = buildBuddyProps(theme.accent);
    propsRef.current = propsRig;
    scene.add(propsRig.group);

    const syncSize = () => {
      const proj = computeViewportProjection(window.innerWidth, window.innerHeight);
      projRef.current = proj;
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
      renderer.setSize(proj.widthPx, proj.heightPx, false);
      camera.aspect = proj.widthPx / proj.heightPx;
      camera.position.z = proj.cameraZ;
      camera.updateProjectionMatrix();
    };
    syncSize();
    window.addEventListener('resize', syncSize);

    const reducedMotionMQ = window.matchMedia('(prefers-reduced-motion: reduce)');
    let reducedMotion = reducedMotionMQ.matches;
    const onRMChange = (e: MediaQueryListEvent) => {
      reducedMotion = e.matches;
    };
    reducedMotionMQ.addEventListener('change', onRMChange);

    const snapshot: BuddySnapshot = {
      visible: false,
      mode: 'BORED_IDLE',
      screenX: -999,
      screenY: -999,
      widthPx: 88,
      heightPx: 190,
      isDragging: false,
      isSleeping: false,
    };

    const loader = new GLTFLoader();
    loader.load(
      GLB_URL,
      (gltf) => {
        if (disposed) return;
        const rig = setupJeromeRig(
          gltf.scene,
          gltf.animations || [],
          shaderRef.current.theme.accent,
          shaderRef.current.theme.bgSolid
        );
        rigRef.current = rig;
        scene.add(rig.root);

        const choreo = new JeromeChoreographer(rig, propsRig, occluder);
        choreoRef.current = choreo;

        const m = audioRef.current.getBeatMetrics();
        choreo.initializeAtRoute(
          routeRef.current,
          projRef.current,
          m.playing || m.awake > 0.08
        );
        if (sleepReqRef.current) {
          choreo.sendToSleepBehindCorner(projRef.current);
        }
        setReady(true);

        let lastMs = performance.now();
        let prevVis = false;
        const tick = (nowMs: number) => {
          if (disposed) return;
          rafId = window.requestAnimationFrame(tick);

          const dt = Math.min(0.05, Math.max(0.001, (nowMs - lastMs) / 1000));
          lastMs = nowMs;

          const modalOpen = Boolean(document.querySelector('dialog[open]'));
          const beatMetrics = audioRef.current.getBeatMetrics();
          choreo.step(
            dt,
            nowMs / 1000,
            beatMetrics,
            projRef.current,
            reducedMotion,
            modalOpen,
            snapshot
          );

          if (snapshot.visible !== prevVis) {
            prevVis = snapshot.visible;
            setBuddyVisible(snapshot.visible);
          }

          const groupEl = handleGroupRef.current;
          if (groupEl) {
            if (snapshot.visible) {
              groupEl.style.transform = `translate3d(${Math.round(snapshot.screenX)}px, ${Math.round(snapshot.screenY)}px, 0)`;
              groupEl.style.width = `${snapshot.widthPx}px`;
              groupEl.style.height = `${snapshot.heightPx}px`;
            } else {
              groupEl.style.transform = 'translate3d(-9999px, -9999px, 0)';
            }
          }

          if (snapshot.visible) {
            renderer.render(scene, camera);
          } else {
            renderer.clear();
          }
        };
        rafId = window.requestAnimationFrame(tick);
      },
      undefined,
      () => {
        // Silent graceful fallback if GLB fails to load
      }
    );

    return () => {
      disposed = true;
      window.cancelAnimationFrame(rafId);
      window.removeEventListener('resize', syncSize);
      reducedMotionMQ.removeEventListener('change', onRMChange);
      if (rigRef.current) {
        rigRef.current.root.traverse((obj) => {
          const mesh = obj as THREE.Mesh;
          if (mesh.geometry) mesh.geometry.dispose();
          const mats = Array.isArray(mesh.material)
            ? mesh.material
            : mesh.material
              ? [mesh.material]
              : [];
          for (const mat of mats) {
            mat.dispose();
          }
        });
      }
      propsRig.dispose();
      occluder.dispose();
      renderer.dispose();
      choreoRef.current = null;
      rigRef.current = null;
      propsRef.current = null;
    };
  }, []);

  // Pointer drag state via setPointerCapture (Modern Web Guidance `drag`)
  const dragSessionRef = useRef<{
    pointerId: number;
    startX: number;
    startY: number;
    moved: boolean;
  } | null>(null);

  const handlePointerDown = (e: React.PointerEvent<HTMLButtonElement>) => {
    const control = (e.target as HTMLElement).closest('button');
    if (e.button !== 0 || (control && control !== handleRef.current)) return;
    const choreo = choreoRef.current;
    if (!choreo) return;

    dragSessionRef.current = {
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      moved: false,
    };
    handleRef.current?.setPointerCapture(e.pointerId);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLButtonElement>) => {
    const ses = dragSessionRef.current;
    if (!ses || ses.pointerId !== e.pointerId) return;
    if (!handleRef.current?.hasPointerCapture(e.pointerId)) return;

    const choreo = choreoRef.current;
    if (!choreo) return;

    if (!ses.moved) {
      const dist = Math.hypot(e.clientX - ses.startX, e.clientY - ses.startY);
      if (dist >= 5) {
        ses.moved = true;
        setDragging(true);
        choreo.onPointerGrabStart(e.clientX, e.clientY, projRef.current);
      }
    }
    if (ses.moved) {
      choreo.onPointerDragMove(e.clientX, e.clientY, projRef.current);
    }
  };

  const finishDragOrClick = (e: React.PointerEvent<HTMLButtonElement>) => {
    const ses = dragSessionRef.current;
    if (!ses || ses.pointerId !== e.pointerId) return;
    dragSessionRef.current = null;

    const choreo = choreoRef.current;
    if (!choreo) return;

    if (ses.moved) {
      setDragging(false);
      choreo.onPointerRelease(projRef.current);
      setLiveStatus(lang === 'fr' ? 'Jérôme relâché' : 'Released Jérôme');
    } else {
      const m = audioRef.current.getBeatMetrics();
      const wasPlaying = m.playing || m.awake > 0.08;
      choreo.triggerQuickPoke(wasPlaying, () => audioRef.current.togglePlay());
      setLiveStatus(
        wasPlaying
          ? lang === 'fr'
            ? 'Nouveau pas de danse'
            : 'Switched dance move'
          : lang === 'fr'
            ? 'Musique lancée — Jérôme danse'
            : 'Music started — Jérôme is dancing'
      );
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLButtonElement>) => {
    const choreo = choreoRef.current;
    if (!choreo) return;
    const step = 18;
    if (e.key === 'ArrowLeft') {
      e.preventDefault();
      choreo.nudgeByKeyboard(-step, 0, projRef.current);
    } else if (e.key === 'ArrowRight') {
      e.preventDefault();
      choreo.nudgeByKeyboard(step, 0, projRef.current);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      choreo.nudgeByKeyboard(0, -step, projRef.current);
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      choreo.nudgeByKeyboard(0, step, projRef.current);
    } else if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      const m = audioRef.current.getBeatMetrics();
      choreo.triggerQuickPoke(m.playing || m.awake > 0.08, () =>
        audioRef.current.togglePlay()
      );
    }
  };

  const ariaLabel =
    lang === 'fr'
      ? 'Double 3D de Jérôme LeBel. Cliquer pour lancer la musique ou changer de pas, glisser pour déplacer, flèches du clavier pour ajuster.'
      : 'Jérôme LeBel 3D avatar. Click to play music or switch moves, drag to throw, arrow keys to move.';

  return (
    <div className="jerome-buddy-layer" data-ready={ready ? 'true' : 'false'}>
      <canvas ref={canvasRef} className="jerome-buddy-canvas" aria-hidden="true" />

      <div
        ref={handleGroupRef}
        className={`jerome-buddy-handle-group ${buddyVisible ? 'is-visible' : ''} ${
          dragging ? 'is-dragging' : ''
        }`}
      >
        <button
          ref={handleRef}
          type="button"
          className={`jerome-buddy-handle ${dragging ? 'dragging' : ''}`}
          aria-label={ariaLabel}
          tabIndex={buddyVisible ? 0 : -1}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={finishDragOrClick}
          onLostPointerCapture={finishDragOrClick}
          onKeyDown={handleKeyDown}
        />
        <button
          type="button"
          tabIndex={buddyVisible ? 0 : -1}
          className="jerome-buddy-sleep-btn"
          aria-label={lang === 'fr' ? 'Cacher Jérôme 3D' : 'Hide 3D Jérôme'}
          title={lang === 'fr' ? 'Envoyer se reposer derrière le coin' : 'Send to rest behind corner'}
          onClick={() => onSleepChange?.(true)}
        >
          ×
        </button>
      </div>

      <div className="visually-hidden" aria-live="polite">
        {liveStatus}
      </div>
    </div>
  );
}

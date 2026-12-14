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
import { BUDDY_REMOTE_EVENT } from '../buddy/remoteMoves';

interface JeromeBuddyOverlayProps {
  route: MainViewId;
  lang: Lang;
  activeShader: ShaderDefinition;
  audio: BestOfAudioController;
  videoPlaying?: boolean;
  homeSecondLoop?: boolean;
  onHomeAvatarSoundClick?: () => void;
  onNavigateToMusic?: () => void;
  onNavigateToProfil?: () => void;
}

function disposeModel(model: THREE.Object3D) {
  const textures = new Set<THREE.Texture>();
  const geometries = new Set<THREE.BufferGeometry>();
  const materials = new Set<THREE.Material>();
  model.traverse(obj => {
    if (!(obj instanceof THREE.Mesh)) return;
    if (obj instanceof THREE.SkinnedMesh) obj.skeleton.dispose();
    geometries.add(obj.geometry);
    for (const mat of Array.isArray(obj.material) ? obj.material : [obj.material]) materials.add(mat);
  });
  for (const mat of materials) {
    for (const value of Object.values(mat)) if (value instanceof THREE.Texture) textures.add(value);
    mat.dispose();
  }
  for (const tex of textures) {
    tex.dispose();
    if (typeof ImageBitmap !== 'undefined' && tex.image instanceof ImageBitmap) tex.image.close();
  }
  for (const geo of geometries) geo.dispose();
}

export default function JeromeBuddyOverlay({
  route,
  lang,
  activeShader,
  audio,
  videoPlaying = false,
  homeSecondLoop = false,
  onHomeAvatarSoundClick,
  onNavigateToMusic,
  onNavigateToProfil,
}: JeromeBuddyOverlayProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const handleGroupRef = useRef<HTMLDivElement | null>(null);

  const routeRef = useRef<MainViewId>(route);
  const audioRef = useRef<BestOfAudioController>(audio);
  const shaderRef = useRef<ShaderDefinition>(activeShader);
  const homeSecondLoopRef = useRef<boolean>(homeSecondLoop);
  const onHomeSoundRef = useRef<(() => void) | undefined>(onHomeAvatarSoundClick);
  const onNavigateToMusicRef = useRef<(() => void) | undefined>(onNavigateToMusic);
  const onNavigateToProfilRef = useRef<(() => void) | undefined>(onNavigateToProfil);
  const quietRef = useRef(videoPlaying);
  quietRef.current = videoPlaying;
  const dragRef = useRef<{ id: number; x: number; y: number; active: boolean } | null>(null);
  const suppressClick = useRef(false);
  const [peek, setPeek] = useState(false);
  const [reduced, setReduced] = useState(false);
  const homeTriggeredRef = useRef<boolean>(false);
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
  const [buddyVisible, setBuddyVisible] = useState(false);
  const [clickable, setClickable] = useState(false);
  const [liveStatus, setLiveStatus] = useState('');

  routeRef.current = route;
  audioRef.current = audio;
  shaderRef.current = activeShader;
  homeSecondLoopRef.current = homeSecondLoop;
  onHomeSoundRef.current = onHomeAvatarSoundClick;
  onNavigateToMusicRef.current = onNavigateToMusic;
  onNavigateToProfilRef.current = onNavigateToProfil;

  useEffect(() => {
    const onScroll = () => choreoRef.current?.onScroll(projRef.current);
    let soundChosen = false;
    const onSoundChoice = (event: MouseEvent) => {
      if (event.isTrusted && event.target instanceof Element && event.target.closest('[data-home-sound-btn]')) soundChosen = true;
    };
    const loop = (e: Event) => {
      if (route !== 'home' || homeTriggeredRef.current || audioRef.current.getBeatMetrics().playing ||
        !(e.target instanceof HTMLVideoElement) || !e.target.closest('.home-video-stage') ||
        window.matchMedia('(prefers-reduced-motion: reduce)').matches || document.querySelector('dialog[open]')) return;
      const video = e.target;
      if (!choreoRef.current || !video.muted || soundChosen) return;
      homeTriggeredRef.current = true;
      choreoRef.current.triggerHomeSoundClick(projRef.current, () => {
        if (soundChosen || !video.muted || video.paused || !video.isConnected ||
          audioRef.current.getBeatMetrics().playing || document.querySelector('dialog[open]')) return;
        if (onHomeSoundRef.current) onHomeSoundRef.current();
        else video.closest('.home-video-stage')?.querySelector<HTMLButtonElement>('[data-home-sound-btn].is-muted')?.click();
      });
    };
    document.addEventListener('scroll', onScroll, true);
    document.addEventListener('ended', loop, true);
    document.addEventListener('click', onSoundChoice, true);
    return () => {
      document.removeEventListener('scroll', onScroll, true);
      document.removeEventListener('ended', loop, true);
      document.removeEventListener('click', onSoundChoice, true);
    };
  }, [route]);

  // React to route transitions without recreating WebGLRenderer
  useEffect(() => {
    const choreo = choreoRef.current;
    if (route !== 'home') {
      homeTriggeredRef.current = false;
    }
    if (!choreo) return;
    const m = audioRef.current.getBeatMetrics();
    choreo.setRoute(route, projRef.current, m.playing);
  }, [route]);

  // Trigger avatar entrance on 2nd loop of home video to click Sound ON & dance
  useEffect(() => {
    if (!homeSecondLoop || reduced) {
      return;
    }
    const choreo = choreoRef.current;
    if (!choreo || homeTriggeredRef.current || route !== 'home') return;
    homeTriggeredRef.current = true;
    choreo.triggerHomeSoundClick(projRef.current, () => {
      onHomeSoundRef.current?.();
    });
  }, [homeSecondLoop, route, reduced]);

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
    const onRemote = (e: Event) => {
      const detail = (e as CustomEvent<{ moveId: string | null }>).detail;
      choreoRef.current?.triggerRemoteMove(detail?.moveId ?? null, projRef.current);
    };
    window.addEventListener('pointermove', onMove, { passive: true });
    window.addEventListener(BUDDY_REMOTE_EVENT, onRemote);
    return () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener(BUDDY_REMOTE_EVENT, onRemote);
    };
  }, []);

  // Main Three.js + GLTF + Choreography loop
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    let disposed = false;
    let rafId = 0;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        canvas,
        alpha: true,
        antialias: true,
        powerPreference: window.innerWidth <= 700 ? 'low-power' : 'default',
      });
    } catch { return; }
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

    let scale = 1;
    let cost = 0, samples = 0;
    const syncSize = () => {
      const proj = computeViewportProjection(window.innerWidth, window.innerHeight);
      projRef.current = proj;
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, proj.isMobile ? 1.4 : 1.8) * scale);
      renderer.setSize(proj.widthPx, proj.heightPx, false);
      camera.aspect = proj.widthPx / proj.heightPx;
      camera.position.z = proj.cameraZ;
      camera.updateProjectionMatrix();
    };
    syncSize();
    window.addEventListener('resize', syncSize);

    const reducedMotionMQ = window.matchMedia('(prefers-reduced-motion: reduce)');
    let reducedMotion = reducedMotionMQ.matches;
    setReduced(reducedMotion);
    const onRMChange = (e: MediaQueryListEvent) => {
      reducedMotion = e.matches;
      setReduced(e.matches);
    };
    reducedMotionMQ.addEventListener('change', onRMChange);

    const snapshot: BuddySnapshot = {
      visible: false,
      clickable: false,
      mode: 'WAIT_ENTRANCE',
      screenX: -999,
      screenY: -999,
      widthPx: 92,
      heightPx: 190,
    };

    const loader = new GLTFLoader();
    let resume: (() => void) | undefined;
    const visibility = () => {
      window.cancelAnimationFrame(rafId);
      if (!document.hidden) resume?.();
      else { dragRef.current = null; choreoRef.current?.drag.release(); }
    };
    document.addEventListener('visibilitychange', visibility);
    const hd = !initialProj.isMobile && navigator.hardwareConcurrency >= 8 && window.devicePixelRatio > 1;
    const GLB_URL = '/assets/models/jerome-' + (hd ? 'hd' : 'biped') + '.glb';
    loader.load(
      GLB_URL,
      (gltf) => {
        if (disposed) { disposeModel(gltf.scene); return; }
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
          m.playing
        );
        if (
          !reducedMotion && homeSecondLoopRef.current &&
          routeRef.current === 'home' &&
          !homeTriggeredRef.current
        ) {
          homeTriggeredRef.current = true;
          choreo.triggerHomeSoundClick(projRef.current, () => {
            onHomeSoundRef.current?.();
          });
        }
        setReady(true);

        let lastMs = performance.now();
        let prevVis = false;
        let prevClick = false;
        let prevPeek = false;
        const tick = (nowMs: number) => {
          if (disposed || document.hidden) return;
          rafId = window.requestAnimationFrame(tick);
          const fps = reducedMotion ? 12 : !prevVis ? 20 : projRef.current.isMobile || quietRef.current ? 30 : 60;
          if (nowMs - lastMs < 1000 / fps - 1.2) return;
          const start = performance.now();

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
          const isPeek = snapshot.mode === 'HOME_CORNER_PEEK';
          if (prevPeek !== isPeek) {
            prevPeek = isPeek;
            setPeek(isPeek);
          }
          if (modalOpen) {
            choreo.drag.release();
            dragRef.current = null;
          }
          canvas.dataset.mode = snapshot.mode;

          if (snapshot.visible !== prevVis) {
            prevVis = snapshot.visible;
            setBuddyVisible(snapshot.visible);
          }
          if (snapshot.clickable !== prevClick) {
            prevClick = snapshot.clickable;
            setClickable(snapshot.clickable);
          }

          const groupEl = handleGroupRef.current;
          if (groupEl) {
            if (snapshot.visible && snapshot.clickable) {
              groupEl.style.transform = `translate3d(${Math.round(snapshot.screenX)}px, ${Math.round(snapshot.screenY)}px, 0)`;
              groupEl.style.width = `${snapshot.widthPx}px`;
              groupEl.style.height = `${snapshot.heightPx}px`;
            } else {
              groupEl.style.transform = 'translate3d(-9999px, -9999px, 0)';
            }
          }

          if (snapshot.visible) {
            renderer.render(scene, camera);
            cost += performance.now() - start;
            if (++samples === 90) {
              const mean = cost / samples;
              const next = mean > 14 ? Math.max(.65, scale - .15) : mean < 5 ? Math.min(1, scale + .05) : scale;
              if (next !== scale) { scale = next; syncSize(); }
              samples = cost = 0;
            }
          } else if (canvas.dataset.drawn === 'yes') {
            renderer.clear();
          }
          canvas.dataset.drawn = snapshot.visible ? 'yes' : 'no';
        };
        resume = () => { lastMs = performance.now(); rafId = window.requestAnimationFrame(tick); };
        if (!document.hidden) resume();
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
      document.removeEventListener('visibilitychange', visibility);
      choreoRef.current?.dispose();
      if (rigRef.current) disposeModel(rigRef.current.root);
      propsRig.dispose();
      occluder.dispose();
      renderer.dispose();
      choreoRef.current = null;
      rigRef.current = null;
      propsRef.current = null;
    };
  }, []);

  const handleSingleClick = (event: React.MouseEvent<HTMLButtonElement>) => {
    if (!clickable || document.querySelector('dialog[open]')) return;
    if (suppressClick.current && event.detail > 0) {
      suppressClick.current = false;
      return;
    }
    const action = choreoRef.current?.tap(performance.now() / 1000, audioRef.current.getBeatMetrics().playing);
    if (action === 'profile') onNavigateToProfilRef.current?.();
    if (action === 'music') {
      // Keep playback in the actual user gesture (also required by mobile Safari).
      if (!audioRef.current.getBeatMetrics().playing) audioRef.current.togglePlay();
      onNavigateToMusicRef.current?.();
      setLiveStatus(lang === 'fr' ? 'Ouverture de Musique et lecture du Best of Pocaille' : 'Opening Music and playing Best of Pocaille');
    }
  };
  const press = (event: React.PointerEvent<HTMLButtonElement>) => {
    suppressClick.current = false;
    if (event.pointerType !== 'mouse' || event.button !== 0 || peek || reduced || projRef.current.isMobile) return;
    dragRef.current = { id: event.pointerId, x: event.clientX, y: event.clientY, active: false };
    event.currentTarget.setPointerCapture(event.pointerId);
  };
  const move = (event: React.PointerEvent<HTMLButtonElement>) => {
    const drag = dragRef.current, c = choreoRef.current;
    if (!drag || !c || drag.id !== event.pointerId) return;
    if (!drag.active && Math.hypot(event.clientX - drag.x, event.clientY - drag.y) > 6) {
      c.startDrag(drag.x, drag.y, projRef.current);
      drag.active = suppressClick.current = true;
    }
    if (drag.active) c.drag.move(event.clientX, event.clientY, projRef.current);
  };
  const release = () => {
    choreoRef.current?.drag.release();
    dragRef.current = null;
  };
  const canClick = buddyVisible && clickable;
  const ariaLabel = lang === 'fr'
    ? peek ? 'Découvrir le profil de Jérôme' : 'Interagir avec Jérôme. Quatre clics sans musique lancent le Best of Pocaille.'
    : peek ? 'Discover Jérôme’s profile' : 'Interact with Jérôme. Four clicks while silent start Best of Pocaille.';

  return (
    <div className="jerome-buddy-layer" data-ready={ready ? 'true' : 'false'}>
      <canvas ref={canvasRef} className="jerome-buddy-canvas" aria-hidden="true" />

      <div
        ref={handleGroupRef}
        className={`jerome-buddy-handle-group ${canClick ? 'is-clickable' : ''}`}
      >
        {canClick && (
          <button
            type="button"
            className="jerome-buddy-handle"
            aria-label={ariaLabel}
            onPointerDown={press}
            onPointerMove={move}
            onPointerUp={release}
            onLostPointerCapture={release}
            onPointerCancel={release}
            onClick={handleSingleClick}
          />
        )}
      </div>

      <div className="visually-hidden" aria-live="polite">
        {liveStatus}
      </div>
    </div>
  );
}

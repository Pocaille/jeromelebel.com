import { useEffect, useState } from 'react';
import {
  isAudioSimEnabled,
  type AudioBeatMetrics,
  type AudioSimOverrides,
} from '../hooks/useBestOfAudio';

interface SliderRowProps {
  label: string;
  value: number;
  locked: boolean;
  onChange: (v: number) => void;
  onUnlock: () => void;
}

function SliderRow({ label, value, locked, onChange, onUnlock }: SliderRowProps) {
  return (
    <label
      style={{
        display: 'grid',
        gridTemplateColumns: '70px 1fr 34px 20px',
        alignItems: 'center',
        gap: '6px',
        fontSize: '11px',
      }}
    >
      <span style={{ opacity: locked ? 1 : 0.72 }}>{label}</span>
      <input
        type="range"
        min={0}
        max={1}
        step={0.01}
        value={value}
        onChange={(e) => onChange(parseFloat(e.target.value))}
      />
      <span style={{ textAlign: 'right', fontVariantNumeric: 'tabular-nums' }}>
        {value.toFixed(2)}
      </span>
      <button
        type="button"
        onClick={onUnlock}
        title="Auto"
        disabled={!locked}
        style={{
          padding: 0,
          border: '1px solid rgba(255,255,255,0.2)',
          background: locked ? 'rgba(255,255,255,0.16)' : 'transparent',
          color: '#fff',
          fontSize: '10px',
          cursor: locked ? 'pointer' : 'default',
          opacity: locked ? 1 : 0.25,
        }}
      >
        A
      </button>
    </label>
  );
}

/**
 * Dev-only floating control panel active when ?audiosim=1 is present.
 * Allows inspecting the 124 BPM synthetic groove/break/drop loop or locking exact states.
 */
export function AudioSimPanel() {
  const [visible] = useState(() => isAudioSimEnabled());
  const [metrics, setMetrics] = useState<AudioBeatMetrics | null>(null);
  const [simState, setSimState] = useState<AudioSimOverrides | null>(null);

  useEffect(() => {
    if (!visible) return;
    const id = window.setInterval(() => {
      const api = window.__AUDIO_SIM__;
      if (!api) return;
      setMetrics({ ...api.getMetrics() });
      setSimState(api.getState());
    }, 80);
    return () => window.clearInterval(id);
  }, [visible]);

  if (!visible || !metrics || !simState) return null;

  const setPatch = (patch: Partial<AudioSimOverrides>) => {
    window.__AUDIO_SIM__?.setOverrides(patch);
    const api = window.__AUDIO_SIM__;
    if (api) {
      setSimState(api.getState());
      setMetrics({ ...api.getMetrics() });
    }
  };

  const applyPreset = (name: 'auto' | 'calm' | 'wake' | 'kick' | 'off' | 'break' | 'drop') => {
    if (name === 'auto') {
      window.__AUDIO_SIM__?.reset();
      return;
    }
    const presets: Record<string, Partial<AudioSimOverrides>> = {
      calm: {
        running: false,
        awake: 0,
        groove: 0,
        breakAmt: 0,
        drop: 0,
        beat: 0,
        downbeat: 0,
        bass: 0,
        mid: 0,
        high: 0,
      },
      wake: {
        running: false,
        awake: 0.5,
        groove: 0.35,
        breakAmt: 0,
        drop: 0,
        beat: 0.2,
        downbeat: 0,
        bass: 0.3,
        mid: 0.25,
        high: 0.2,
      },
      kick: {
        running: false,
        awake: 1,
        groove: 0.85,
        breakAmt: 0,
        drop: 0,
        beat: 1,
        downbeat: 1,
        bass: 0.88,
        mid: 0.65,
        high: 0.7,
        beatPhase: 0.04,
        barPhase: 0.01,
      },
      off: {
        running: false,
        awake: 1,
        groove: 0.72,
        breakAmt: 0,
        drop: 0,
        beat: 0,
        downbeat: 0,
        bass: 0.42,
        mid: 0.48,
        high: 0.55,
        beatPhase: 0.52,
        barPhase: 0.5,
      },
      break: {
        running: false,
        awake: 1,
        groove: 0.12,
        breakAmt: 1,
        drop: 0,
        beat: 0,
        downbeat: 0,
        bass: 0.08,
        mid: 0.22,
        high: 0.28,
      },
      drop: {
        running: false,
        awake: 1,
        groove: 0.95,
        breakAmt: 0,
        drop: 1,
        beat: 1,
        downbeat: 1,
        bass: 0.95,
        mid: 0.78,
        high: 0.82,
        beatPhase: 0.03,
        barPhase: 0.01,
      },
    };
    setPatch(presets[name]);
  };

  return (
    <aside
      aria-label="Audio Simulator (dev)"
      style={{
        position: 'fixed',
        right: '12px',
        bottom: '12px',
        zIndex: 9999,
        width: '270px',
        padding: '10px 12px',
        background: 'rgba(10, 12, 20, 0.88)',
        border: '1px solid rgba(255, 255, 255, 0.22)',
        color: '#f2f4f8',
        fontFamily: 'ui-monospace, Menlo, monospace',
        fontSize: '11px',
        display: 'flex',
        flexDirection: 'column',
        gap: '6px',
        backdropFilter: 'blur(8px)',
      }}
    >
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <strong>AUDIO SIM · {simState.bpm} BPM</strong>
        <button
          type="button"
          onClick={() => setPatch({ running: !simState.running })}
          style={{
            background: 'rgba(255,255,255,0.14)',
            border: '1px solid rgba(255,255,255,0.28)',
            color: '#fff',
            padding: '2px 7px',
            fontSize: '11px',
            cursor: 'pointer',
          }}
        >
          {simState.running ? 'Pause' : 'Run'}
        </button>
      </div>

      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '4px' }}>
        {(['auto', 'calm', 'wake', 'kick', 'off', 'break', 'drop'] as const).map((p) => (
          <button
            key={p}
            type="button"
            onClick={() => applyPreset(p)}
            style={{
              background: 'rgba(255,255,255,0.09)',
              border: '1px solid rgba(255,255,255,0.22)',
              color: '#fff',
              padding: '2px 6px',
              fontSize: '10px',
              cursor: 'pointer',
              textTransform: 'uppercase',
            }}
          >
            {p}
          </button>
        ))}
      </div>

      <SliderRow
        label="u_awake"
        value={metrics.awake}
        locked={simState.awake !== null}
        onChange={(v) => setPatch({ awake: v })}
        onUnlock={() => setPatch({ awake: null })}
      />
      <SliderRow
        label="u_groove"
        value={metrics.groove}
        locked={simState.groove !== null}
        onChange={(v) => setPatch({ groove: v })}
        onUnlock={() => setPatch({ groove: null })}
      />
      <SliderRow
        label="u_break"
        value={metrics.breakAmt}
        locked={simState.breakAmt !== null}
        onChange={(v) => setPatch({ breakAmt: v })}
        onUnlock={() => setPatch({ breakAmt: null })}
      />
      <SliderRow
        label="u_drop"
        value={metrics.drop}
        locked={simState.drop !== null}
        onChange={(v) => setPatch({ drop: v })}
        onUnlock={() => setPatch({ drop: null })}
      />
      <SliderRow
        label="u_beat"
        value={metrics.beat}
        locked={simState.beat !== null}
        onChange={(v) => setPatch({ beat: v })}
        onUnlock={() => setPatch({ beat: null })}
      />

      <div style={{ opacity: 0.72, fontSize: '10px' }}>
        bar {metrics.barPhase.toFixed(2)} · phrase {metrics.phrase.toFixed(2)} · hi{' '}
        {metrics.high.toFixed(2)}
      </div>
    </aside>
  );
}

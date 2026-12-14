"""Regenerate the Best Of timeline with Python + NumPy and ffmpeg. No runtime DSP assets."""
import json
from pathlib import Path
import subprocess
import sys
import numpy as np

ROOT = Path(__file__).resolve().parents[1]
TS = ROOT / "src/data/bestOfTracks.ts"
RATE = 16000


def features(path, period):
    pcm = np.frombuffer(subprocess.check_output(["ffmpeg","-v","error","-i",str(path),
        "-vn","-ac","1","-ar",str(RATE),"-f","f32le","pipe:1"]), dtype="<f4")
    # 64 ms Hann window, 10 ms hop. Use relative levels within each master.
    frames = np.lib.stride_tricks.sliding_window_view(pcm, 1024)[::160]
    win = np.hanning(1024)
    bands = []
    for start in range(0, len(frames), 1024):
        block = frames[start:start+1024]
        spectrum = abs(np.fft.rfft(block*win)) ** 2
        bands.append(np.stack([np.mean(block**2, axis=1), spectrum[:,2:5].sum(1),
                              spectrum[:,3:10].sum(1), spectrum[:,190:470].sum(1)]))
    rms, sub, low, high = np.sqrt(np.concatenate(bands, axis=1))
    def norm(a):
        return np.clip(a / max(1e-7, np.percentile(a, 92)), 0, 1.5)
    bass = norm(low)
    # A sustained bass note alone is not a kick. Count separated low-band attacks.
    flux = np.maximum(0, bass - np.roll(bass, 6))
    attacks = np.where((flux > .32) & (bass > .44))[0]
    peaks = attacks[np.diff(attacks, prepend=-100) > 10]
    def section(a, b):
        l, r = max(0, round((a-.032)*100)), min(len(low),round((b-.032)*100))
        if r <= l: return np.zeros(4)
        hit = peaks[(peaks >= l) & (peaks < r)]
        density = min(1, len(hit)*period*100/(r-l))
        kick = density * (.4 + .6 * np.mean(flux[hit])) if len(hit) else 0
        return np.array([rms[l:r].mean(), sub[l:r].mean(), high[l:r].mean(), kick])
    rms, sub, high = map(norm, (rms, sub, high))
    return section


def analyze(t):
    markers, duration = t.pop('manual'), t.pop('duration')
    beat = 60/t['bpm']
    bar = beat*4
    sample = features(ROOT / 'public' / t['src'].lstrip('/'), beat)
    anchors = t['fourCountAnchors']
    levels = np.array([sample(s,s+bar) for s in anchors])
    weights = np.array([.32,.24,.12,.32])
    peak = np.percentile(levels@weights, 82)
    cues, breaks = [], []
    def add(s,kind,number=None):
        record = dict(timeSec=round(s,9),kind=kind,source='auto' if number is None else 'rekordbox')
        if number is not None:
            record['hotCue'] = number+1
            record['barBeat'] = 1 + round((s-anchors[0])/beat)%4
        cues.append(record)
    def report(a,b,reason):
        print(f"  review {a:.3f}–{b:.3f}s: {reason}")
    print(t['id'])
    def return_between_exits(start,end):
        # Require two quiet bars followed by at least two sustained kick bars.
        # Low-band attacks alone (e.g. a bassline) do not imply a return.
        for k in range(2,len(anchors)-1):
            at = anchors[k]
            if anchors[k-2] < start-.002 or at+2*bar > end+.002:
                continue
            low = levels[k-2:k]
            high = levels[k:k+2]
            if (low[:,0].max()<.34 and low[:,1].max()<.12 and low[:,3].max()<.26
                and high[:,0].min()>.48 and high[:,1].min()>.3 and high[:,3].min()>.55):
                return at
        return None

    if markers[0][0] > .01: add(0,'intro')
    last_off = None
    previous = None
    for i,(s,num) in enumerate(markers):
        incoming = num < 4
        end = markers[i+1][0] if i+1 < len(markers) else duration
        before = sample(max(0,s-2*bar),s)
        after = sample(s,min(end,s+2*bar))
        if incoming == previous:
            report(markers[i-1][0],s,'successive kick returns' if incoming else 'successive kick exits')
        if incoming:
            if last_off is not None:
                breaks.append([last_off,s])
            rise = (after-before)@weights
            level = after@weights
            kind = 'climax' if level >= peak and rise > .075 else 'drop' if rise > .055 else 'groove'
            if rise < .015: report(s,min(s+bar,end),'weak kick contrast, preserving manual return')
            add(s,kind,num)
            # Keep buildup inside the break. Let the player preserve the manual return.
            window = s - (markers[i-1][0] if i else 0)
            for bars in (4,2,1):
                length = bars*bar
                if length >= window-.05: continue
                a, b = sample(s-length,s-length*.55),sample(s-length*.4,s)
                if (b[2]-a[2] > .055 or b[0]-a[0] > .09) and b[0] > .15:
                    add(round(s-length,6),'buildup')
                    break
            if kind != 'groove' and end-s > 2*bar:
                add(round(s+2*bar,6),'groove')
            last_off = None
        else:
            if last_off is not None:
                at = return_between_exits(markers[i-1][0],s)
                if at is not None:
                    print(f"  inferred kick return {at:.6f}s between manual exits")
                    breaks.append([last_off,at])
                    add(at,'drop')
                    if at+2*bar < s-.05:
                        add(round(at+2*bar,6),'groove')
                    last_off = None
            if last_off is None: last_off = s
            add(s,'break' if i+1<len(markers) else 'outro',num)
            if after[3] > .53: report(s,end,'persistent low-band attacks during marked exit')
        previous = incoming
    if last_off is not None: breaks.append([last_off,round(duration,6)])
    # Only infer full unmarked gaps between sustained kick sections, never shift a cue.
    quiet = (levels[:,3]<.18) & (levels[:,1]<.28) & (levels[:,0]<.56)
    edges = np.flatnonzero(np.diff(quiet.astype(int),prepend=0,append=0))
    for start,stop in edges.reshape(-1,2):
        if stop-start<2 or start<2 or stop+2>len(anchors): continue
        a,b = anchors[start],anchors[stop]
        if any(x<b and y>a for x,y in breaks) or any(a-bar<s<b+bar for s,_ in markers): continue
        if levels[start-2:start,3].mean()>.48 and levels[stop:stop+2,3].mean()>.48:
            breaks.append([a,b])
            cues[:] = [c for c in cues if not a<=c['timeSec']<b]
            add(a,'break')
            add(b,'groove')
        else: report(a,b,'uncertain quiet passage, no automatic break')
    # Generation must neither remove a Hot Cue nor cover an authored return.
    exported = sorted((c['timeSec'],c['hotCue']-1) for c in cues if c['source']=='rekordbox')
    if exported != [tuple(m) for m in markers]:
        raise ValueError('Manual marker mismatch: '+t['id'])
    if any(a<=s<b for a,b in breaks for s,n in markers if n<4):
        raise ValueError('A break spans a kick return: '+t['id'])
    t['breaks'] = sorted(breaks)
    t['cues'] = sorted(cues,key=lambda c:c['timeSec'])
    print(' ',len(markers),'manual cues,',len(cues)-len(markers),'automatic,',len(breaks),'breaks')
    return t


def render(t):
    def js(x):
        return json.dumps(x,ensure_ascii=False,allow_nan=False)
    lines = ['  {']
    for key,val in t.items():
        if key=='fourCountAnchors':
            rows=[', '.join(map(str,val[i:i+8])) for i in range(0,len(val),8)]
            lines.append('    fourCountAnchors: [\n      '+',\n      '.join(rows)+',\n    ],')
        elif key=='cues':
            lines.append('    cues: [')
            for c in val:
                lines.append('      { '+', '.join(f'{k}: {js(v)}' for k,v in c.items())+' },')
            lines.append('    ],')
        else: lines.append(f'    {key}: {js(val)},')
    return '\n'.join(lines+['  },'])


if __name__=='__main__':
    data=json.loads(subprocess.check_output([sys.executable,'-B',str(ROOT/'scripts/import-rekordbox.py'),*sys.argv[1:]]))
    result='\n'.join(render(analyze(t)) for t in data)
    head=TS.read_text().split('export const BEST_OF_TRACKS:')[0]
    TS.write_text(head+'export const BEST_OF_TRACKS: BestOfTrack[] = [\n'+result+'\n];\n')

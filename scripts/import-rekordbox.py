"""Read the 'best' playlist only. Output JSON to stdout for analyze-bestof.py."""
from pathlib import Path
import json
import sys
import re
import subprocess
from urllib.parse import unquote, urlparse
from xml.etree import ElementTree

ROOT = Path(__file__).resolve().parents[1]
XML = ROOT.parent / "Projects Pictures/music/Out/lib_2.xml"
# Match the web order explicitly: there are duplicate titles, including different masters.
TRACKS = [164358520, 17499332, 129588248, 29590592, 19339200, 266283318,
          12648451, 102513453, 256161957, 104588724]


def check_alignment(original, web, uid, expected_lead):
    # Decode both containers with their edit lists. Measure matched PCM, not
    # the presence of AAC priming metadata (it may already be compensated).
    import numpy as np
    rate = 44100
    def pcm(path):
        data = subprocess.check_output(['ffmpeg','-v','error','-i',str(path),
                                        '-vn','-ac','1','-ar',str(rate),'-f','f32le','pipe:1'])
        return np.frombuffer(data,dtype='<f4')
    source, encoded = pcm(original), pcm(web)
    size = 2**17
    limit = round(.12*rate)
    window = np.hanning(size)
    results = []
    for fraction in (.2,.5,.8):
        start = int((min(len(source),len(encoded))-size)*fraction)
        a,b = [arr[start:start+size] * window for arr in (source,encoded)]
        norm = np.sqrt(np.sum(a*a) * np.sum(b*b))
        if norm < 1e-7:
            continue
        corr = np.fft.irfft(np.fft.rfft(a)*np.fft.rfft(b).conj()) / norm
        region = np.concatenate([corr[-limit:],corr[:limit+1]])
        best = int(np.argmax(region))
        if region[best]>.65:
            results.append(best-limit)
    print(f"{uid}: web lead in samples at {rate} Hz: {results}",file=sys.stderr)
    if len(results)<2 or any(abs(n-expected_lead*rate)>3 for n in results):
        raise ValueError(f"Recheck the encoded master and offset before importing {uid}")


def read_playlist(path, verify=False):
    root = ElementTree.parse(path).getroot()
    keys = {int(t.get("Key")) for t in root.findall(".//NODE[@Name='best']/TRACK")}
    if keys != set(TRACKS):
        raise ValueError("The 'best' playlist changed. Review the track mapping first.")
    tracks = {int(t.get("TrackID")): t for t in root.findall("./COLLECTION/TRACK")
              if int(t.get("TrackID")) in keys}
    text = (ROOT / "src/data/bestOfTracks.ts").read_text()
    web = re.findall(r'\bid: "([^"]+)",\s*title: "([^"]+)",\s*src: "([^"]+)"', text)
    out = []
    for key, (uid, title, src) in zip(TRACKS, web, strict=True):
        t = tracks[key]
        original = Path(unquote(urlparse(t.get("Location")).path))
        if title.replace("’", "'").lower() not in original.stem.lower():
            raise ValueError(f"Track mismatch: {uid} vs {original.name}")
        file = ROOT / "public" / src.lstrip("/")
        duration = float(subprocess.check_output(["ffprobe", "-v", "error", "-show_entries",
                         "format=duration", "-of", "csv=p=0", str(file)]))
        if abs(duration - float(t.get("TotalTime"))) > 1:
            raise ValueError(f"Check master for {uid}")
        # The decoded web master leads the XML source by 2112 samples ONLY here.
        lead = 2112 / 44100 if uid == "children-of-boyard" else 0
        if verify:
            check_alignment(original,file,uid,lead)
        def web_time(s):
            return round(float(s) - lead, 9)
        grid = sorted([web_time(m.get("Inizio")), float(m.get("Bpm")), int(m.get("Battito"))]
                      for m in t.findall("TEMPO"))
        cues = sorted([web_time(m.get("Start")), int(m.get("Num"))]
                      for m in t.findall("POSITION_MARK") if 0 <= int(m.get("Num")) < 8)
        if not grid or not cues or len(cues) != len({n for _, n in cues}):
            raise ValueError(f"Check cues/grid for {uid}")
        # Extend the first segment backwards to the start of the recording.
        # Only emit downbeats within the segment, coalescing millisecond rounding.
        anchors = []
        for i, (sec, bpm, beat) in enumerate(grid):
            period = 60 / bpm
            start = sec - (beat - 1) * period
            end = grid[i+1][0] if i+1 < len(grid) else duration
            while start < (sec - .002 if i else 0):
                start += 4 * period
            while start < end - .002:
                anchors.append(round(start, 7))
                start += 4 * period
        if any(abs((b-a)*grid[0][1]/60 - 4) > .02 for a,b in zip(anchors,anchors[1:])):
            raise ValueError(f"Unexpected bar length for {uid}, inspect tempo transitions")
        out.append(dict(id=uid,title=title,src=src,bpm=grid[0][1],grid=grid,
                        fourCountAnchors=anchors,manual=cues,duration=duration))
    return out


if __name__ == "__main__":
    import argparse
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('xml',nargs='?',default=XML,type=Path)
    parser.add_argument('--check-alignment',action='store_true',
                        help='Compare three decoded PCM windows per song using NumPy')
    args = parser.parse_args()
    print(json.dumps(read_playlist(args.xml,args.check_alignment)))

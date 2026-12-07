"""Cut the ElevenLabs MP3s into one file per narration block, using Whisper word timings.
    python3 split_audio.py <ffmpeg>   (reads out/audio_words.json, transcript.md)"""
import json, re, subprocess, sys, os
from difflib import SequenceMatcher
FF = sys.argv[1]
md = open("transcript.md").read()
blocks = [(m.group(1), m.group(2).strip()) for m in re.finditer(r"^### (\S+) \([^)]*\)\n(.+?)(?=\n\n|\n---|\Z)", md, re.M | re.S)]
norm = lambda t: re.sub(r"[^a-z0-9]", "", t.lower())
words = json.load(open("out/audio_words.json"))
stream = [(f, w) for f in sorted(words) for w in words[f] if norm(w["w"])]
toks = [norm(w["w"]) for _, w in stream]

def find(ptoks, lo, hi):
    best, bi = 0, lo
    k = len(ptoks)
    for i in range(lo, max(lo, hi - k) + 1):
        r = SequenceMatcher(None, " ".join(ptoks), " ".join(toks[i:i + k])).ratio()
        if r > best: best, bi = r, i
    return bi, best

os.makedirs("out/audio/source", exist_ok=True)
cur, cuts = 0, []
for i, (sid, text) in enumerate(blocks):
    p = [norm(t) for t in text.split() if norm(t)]
    # start: best match of the first 8 words, preferring a full occurrence of the paragraph
    starts = []
    for j in range(cur, len(toks) - 7):
        r = SequenceMatcher(None, " ".join(p[:8]), " ".join(toks[j:j + 8])).ratio()
        if r > 0.75: starts.append((j, r))
    # choose the occurrence whose file actually contains the paragraph's ending
    chosen = None
    for j, r in starts:
        f = stream[j][0]
        hi = min(len(toks), j + int(len(p) * 1.4) + 10)
        e, re_ = find(p[-6:], j + max(1, len(p) // 2), hi)
        if re_ > 0.7 and stream[e + 5 if e + 5 < len(stream) else -1][0] == f or (re_ > 0.7 and stream[min(e + len(p[-6:]) - 1, len(stream) - 1)][0] == f):
            chosen = (j, e + len(p[-6:]) - 1, r, re_); break
    if not chosen: sys.exit(f"could not place {sid}")
    s, e, r1, r2 = chosen
    f = stream[s][0]
    t0 = max(0, stream[s][1]["s"] - 0.08)
    t1 = stream[e][1]["e"] + 0.3
    if e + 1 < len(stream) and stream[e + 1][0] == f:
        t1 = min(t1, (stream[e][1]["e"] + stream[e + 1][1]["s"]) / 2 + 0.05)
    cuts.append((sid, f, t0, t1, r1, r2))
    cur = e + 1
# snap each cut to the middle of the nearest real pause (Whisper timings drift ~0.1-0.3 s)
def silences(f):
    err = subprocess.run([FF, "-i", f"out/audio/source/{f}", "-af", "silencedetect=noise=-38dB:d=0.12", "-f", "null", "-"], capture_output=True, text=True).stderr
    st = [float(x) for x in re.findall(r"silence_start: ([\d.]+)", err)]
    en = [float(x) for x in re.findall(r"silence_end: ([\d.]+)", err)]
    return list(zip(st, en))
SIL = {f: silences(f) for f in {c[1] for c in cuts}}
def snap(f, t, kind):
    # starts may only move earlier (pause ending before the first word), ends only later
    if kind == "start": near = [(a, b) for a, b in SIL[f] if t - 0.6 <= b <= t + 0.1]
    else: near = [(a, b) for a, b in SIL[f] if t - 0.1 <= a <= t + 0.6]
    if not near: return t
    a, b = min(near, key=lambda ab: abs((ab[0] + ab[1]) / 2 - t))
    return max(0, b - 0.12) if kind == "start" else a + 0.15
cuts = [(sid, f, snap(f, t0 + 0.08, "start") if t0 > 0 else 0, snap(f, t1 - 0.3, "end"), r1, r2) for sid, f, t0, t1, r1, r2 in cuts]
for sid, f, t0, t1, r1, r2 in cuts:
    subprocess.run([FF, "-y", "-loglevel", "error", "-ss", f"{t0:.3f}", "-t", f"{t1 - t0:.3f}", "-i", f"out/audio/source/{f}",
                    "-af", "afade=t=out:st=%.3f:d=0.08" % (t1 - t0 - 0.08), "-c:a", "libmp3lame", "-b:a", "192k", f"out/audio/{sid}.mp3"], check=True)
    print(f"{sid:14} {f[11:30]} {t0:7.2f}-{t1:7.2f}  ({t1 - t0:5.1f} s)  match {r1:.2f}/{r2:.2f}")

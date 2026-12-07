"""Transcribe narration MP3s with word timestamps → out/audio_words.json"""
import glob, json, os, subprocess, sys
import numpy as np
FF = sys.argv[1]
from faster_whisper import WhisperModel
m = WhisperModel("small.en", device="cpu", compute_type="int8")
out = {}
for f in sorted(glob.glob("out/audio/source/*.mp3")):
    pcm = subprocess.run([FF, "-loglevel", "error", "-i", f, "-ac", "1", "-ar", "16000", "-f", "s16le", "-"], capture_output=True, check=True).stdout
    audio = np.frombuffer(pcm, np.int16).astype(np.float32) / 32768
    segs, _ = m.transcribe(audio, word_timestamps=True, beam_size=5)
    words = [{"w": w.word.strip(), "s": round(w.start, 2), "e": round(w.end, 2)} for s in segs for w in s.words]
    out[os.path.basename(f)] = words
    print(os.path.basename(f)[:40], len(words), "words |", " ".join(x["w"] for x in words[:14]), "...", " ".join(x["w"] for x in words[-10:]), flush=True)
json.dump(out, open("out/audio_words.json", "w"))

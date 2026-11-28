"""Step 2: generate the AI narration with Kokoro (open-source neural TTS, runs locally).

For every cue in chess/script.json that has text, synthesizes a WAV file and
measures its duration + word timings (for subtitles). Unchanged lines are cached.

Writes chess/build/voice/<cue>.wav and chess/build/narration.json.
Model files are downloaded from Hugging Face on first run (~330 MB, no API key).
"""
import hashlib
import json
import os
import re
import sys
import urllib.request
from pathlib import Path

import numpy as np
import soundfile as sf

ROOT = Path(__file__).resolve().parent.parent
NAME = sys.argv[1] if len(sys.argv) > 1 else "sacrifice"
BUILD = ROOT / "build" / NAME
VOICE_DIR = BUILD / "voice"
MODEL_DIR = Path(os.environ.get("KOKORO_DIR", Path.home() / ".cache" / "kokoro"))
HF = "https://huggingface.co/onnx-community/Kokoro-82M-v1.0-ONNX/resolve/main"


def download(url: str, dest: Path):
    if dest.exists() and dest.stat().st_size > 0:
        return
    dest.parent.mkdir(parents=True, exist_ok=True)
    print(f"  downloading {url.split('/')[-1]} ...", flush=True)
    tmp = dest.with_suffix(dest.suffix + ".part")
    urllib.request.urlretrieve(url, tmp)
    tmp.rename(dest)


def load_kokoro(voice: str):
    from kokoro_onnx import Kokoro

    model = MODEL_DIR / "model.onnx"
    download(f"{HF}/onnx/model.onnx", model)
    voice_bin = MODEL_DIR / "voices" / f"{voice}.bin"
    download(f"{HF}/voices/{voice}.bin", voice_bin)
    npz = MODEL_DIR / f"voice-{voice}.npz"
    if not npz.exists():
        style = np.fromfile(voice_bin, dtype=np.float32).reshape(-1, 1, 256)
        np.savez(npz, **{voice: style})
    return Kokoro(str(model), str(npz))


def spoken(text: str, pronunciations: dict) -> str:
    out = text
    for k, v in pronunciations.items():
        out = re.sub(rf"\b{re.escape(k)}(?!\w)", v, out)
    return out


def trim(audio: np.ndarray, sr: int, thresh=0.008, pad=0.04):
    """Trim leading/trailing silence, returning trimmed audio."""
    env = np.abs(audio)
    idx = np.where(env > thresh)[0]
    if len(idx) == 0:
        return audio
    a = max(0, idx[0] - int(pad * sr))
    b = min(len(audio), idx[-1] + int(pad * sr))
    return audio[a:b]


def word_timings(text: str, duration: float):
    """Distribute words across the clip, weighted by length + punctuation pauses."""
    words = text.split()
    weights = []
    for w in words:
        wt = len(re.sub(r"[^\w]", "", w)) + 1.5
        if re.search(r"[.!?]$", w):
            wt += 4.5
        elif re.search(r"[,;:]$", w):
            wt += 2.5
        weights.append(wt)
    total = sum(weights)
    t, out = 0.0, []
    for w, wt in zip(words, weights):
        d = duration * wt / total
        out.append({"w": w, "start": round(t, 3), "end": round(t + d, 3)})
        t += d
    return out


def main():
    script = json.loads((ROOT / "scripts" / f"{NAME}.json").read_text())
    voice = os.environ.get("NARRATOR_VOICE", script.get("voice", "bm_george"))
    lang = script.get("lang", "en-gb")
    speed = float(script.get("speed", 1.0))
    prons = script.get("pronunciations", {})
    VOICE_DIR.mkdir(parents=True, exist_ok=True)

    cache_file = BUILD / "narration.json"
    previous = {}
    if cache_file.exists():
        previous = {c["id"]: c for c in json.loads(cache_file.read_text())["lines"]}

    kokoro = None
    lines = []
    for cue in script["cues"]:
        text = cue.get("text")
        if not text:
            continue
        say = spoken(cue.get("say", text), prons)
        key = hashlib.sha1(f"{voice}|{lang}|{speed}|{say}".encode()).hexdigest()[:12]
        wav = VOICE_DIR / f"{cue['id']}.wav"
        prev = previous.get(cue["id"])
        if prev and prev.get("hash") == key and wav.exists():
            lines.append(prev)
            continue
        if kokoro is None:
            print(f"Loading Kokoro TTS (voice {voice}) ...", flush=True)
            kokoro = load_kokoro(voice)
        audio, sr = kokoro.create(say, voice=voice, speed=speed, lang=lang)
        audio = trim(np.asarray(audio, dtype=np.float32), sr)
        peak = float(np.max(np.abs(audio))) or 1.0
        audio = audio / peak * 0.89  # normalize to about -1 dBFS
        sf.write(wav, audio, sr, subtype="PCM_16")
        duration = len(audio) / sr
        print(f"  {cue['id']:<12} {duration:5.2f}s  {say}", flush=True)
        lines.append({
            "id": cue["id"],
            "hash": key,
            "file": str(wav.relative_to(ROOT)),
            "text": text,
            "say": say,
            "duration": round(duration, 3),
            "words": word_timings(text, duration),
        })

    total = sum(l["duration"] for l in lines)
    cache_file.write_text(json.dumps({"voice": voice, "lines": lines}, indent=1))
    print(f"✓ Narration: {len(lines)} lines, {total:.1f}s of speech -> chess/build/{NAME}/narration.json")


if __name__ == "__main__":
    sys.exit(main())

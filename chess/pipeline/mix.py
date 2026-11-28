"""Step 4: build the soundtrack — narration + original procedural music + sound effects.

* Music is synthesized here (no licensing issues): a dark cinematic score whose
  mood follows the script sections (intro, suspense, sacrifice, windmill, ...).
* Music is automatically ducked (lowered) whenever the narrator speaks.
* Sound effects: wooden piece clacks, captures, checks, cinematic hits, whooshes.

Reads src/GameOfTheCentury/data/<name>.json, writes public/chess/<name>.m4a
"""
import json
import subprocess
import sys
from pathlib import Path

import numpy as np
import soundfile as sf
from scipy.signal import butter, fftconvolve, resample_poly, sosfilt

ROOT = Path(__file__).resolve().parents[2]
NAME = sys.argv[1] if len(sys.argv) > 1 else "sacrifice"
SR = 48000
rng = np.random.default_rng(1956)


def lowpass(x, hz, order=2):
    return sosfilt(butter(order, hz, "low", fs=SR, output="sos"), x)


def highpass(x, hz, order=2):
    return sosfilt(butter(order, hz, "high", fs=SR, output="sos"), x)


def bandpass(x, lo, hi, order=2):
    return sosfilt(butter(order, [lo, hi], "band", fs=SR, output="sos"), x)


def env_adsr(n, a, r):
    e = np.ones(n)
    na, nr = int(a * SR), int(r * SR)
    if na:
        e[:na] = np.linspace(0, 1, na) ** 2
    if nr:
        e[-nr:] *= np.linspace(1, 0, nr) ** 1.5
    return e


def saw(freq, n, phase=0.0):
    t = np.arange(n) / SR
    return 2 * ((t * freq + phase) % 1.0) - 1


def note(midi):
    return 440.0 * 2 ** ((midi - 69) / 12)


# ---------------- music building blocks ----------------
def pad(chord, dur, bright=900, vol=0.18):
    n = int(dur * SR)
    out = np.zeros(n)
    for m in chord:
        for det in (-0.09, 0.0, 0.11):
            out += saw(note(m) * (1 + det / 100), n, rng.random())
    out = lowpass(out / (len(chord) * 3), bright, 2)
    lfo = 1 + 0.15 * np.sin(2 * np.pi * 0.13 * np.arange(n) / SR)
    return out * env_adsr(n, min(2.5, dur / 3), min(2.5, dur / 3)) * lfo * vol


def drone(midi, dur, vol=0.22):
    n = int(dur * SR)
    t = np.arange(n) / SR
    f = note(midi)
    x = np.sin(2 * np.pi * f * t) + 0.5 * lowpass(saw(f, n), 220) + 0.3 * np.sin(2 * np.pi * f * 0.5 * t)
    return x * env_adsr(n, 2.0, 2.0) * vol


def thump(vol=0.5, f0=70, f1=38, dur=0.45):
    n = int(dur * SR)
    t = np.arange(n) / SR
    f = f1 + (f0 - f1) * np.exp(-t * 18)
    ph = 2 * np.pi * np.cumsum(f) / SR
    return np.sin(ph) * np.exp(-t * 9) * vol


def heartbeat(dur, bpm=58, vol=0.45):
    n = int(dur * SR)
    out = np.zeros(n)
    step = 60 / bpm
    t = 0.4
    while t < dur - 0.6:
        for off, v in ((0, 1.0), (0.24, 0.7)):
            i = int((t + off) * SR)
            b = thump(vol * v)
            out[i:i + len(b)] += b[: max(0, n - i)]
        t += step
    return out


def pluck(midi, dur=0.5, vol=0.2, bright=1800):
    n = int(dur * SR)
    t = np.arange(n) / SR
    x = saw(note(midi), n) + 0.5 * saw(note(midi) * 1.003, n)
    x = lowpass(x * np.exp(-t * 7), bright)
    return x * vol


def ostinato(dur, notes, bpm=104, vol=0.16):
    n = int(dur * SR)
    out = np.zeros(n)
    step = 60 / bpm / 2
    k, t = 0, 0.0
    while t < dur - 0.5:
        p = pluck(notes[k % len(notes)], vol=vol)
        i = int(t * SR)
        out[i:i + len(p)] += p[: max(0, n - i)]
        k += 1
        t += step
    return out * env_adsr(n, 1.5, 1.5)


def riser(dur, vol=0.12):
    n = int(dur * SR)
    t = np.arange(n) / SR
    noise = rng.standard_normal(n)
    out = np.zeros(n)
    # swept band of noise + rising tone
    for i in range(0, n, 2048):
        k = i / n
        seg = noise[i:i + 2048]
        out[i:i + len(seg)] = bandpass(seg, 200 + 2500 * k ** 2, 400 + 5000 * k ** 2, 1)
    f = 110 * 2 ** (2 * t / dur)
    tone = np.sin(2 * np.pi * np.cumsum(f) / SR)
    return (out * 0.6 + tone * 0.25) * (t / dur) ** 2 * vol


# chords (MIDI): D minor world
Dm = [50, 57, 62, 65]
Bb = [46, 53, 58, 62]
Gm = [43, 50, 55, 58]
A7 = [45, 52, 57, 61]
F = [41, 48, 53, 57]
Dmaj = [50, 57, 62, 66]


def section_music(kind, dur):
    if kind in ("intro", "opening", "na4"):
        chords = [Dm, Bb, Gm, A7] if kind != "na4" else [Gm, A7]
        seg = dur / len(chords)
        x = np.concatenate([pad(c, seg + 0.01) for c in chords])[: int(dur * SR)]
        return x + drone(38, dur, 0.12)[: len(x)]
    if kind in ("tension", "suspense"):
        return drone(38, dur, 0.24) + pad([50, 53, 56], dur, 600, 0.12) + heartbeat(dur) + riser(dur, 0.09)
    if kind == "be6":
        return drone(38, dur, 0.2) + pad([46, 53, 58, 62, 65], dur, 1400, 0.2)
    if kind == "windmill":
        return ostinato(dur, [50, 62, 57, 62, 53, 62, 57, 62], 104) + pad(Dm, dur, 800, 0.12) + drone(38, dur, 0.14)
    if kind in ("after", "endgame"):
        chords = [Bb, F, Gm, A7]
        seg = dur / len(chords)
        return np.concatenate([pad(c, seg + 0.01, 1100, 0.17) for c in chords])[: int(dur * SR)]
    if kind == "hunt":
        return ostinato(dur, [50, 57, 62, 57], 120, 0.14) + heartbeat(dur, 72, 0.35) + drone(38, dur, 0.16)
    if kind in ("mate", "outro"):
        chords = [Bb, F, Gm, Dmaj]
        seg = dur / len(chords)
        return np.concatenate([pad(c, seg + 0.01, 1500, 0.2) for c in chords])[: int(dur * SR)]
    return pad(Dm, dur)


def reverb(x, secs=2.8, wet=0.35):
    n = int(secs * SR)
    t = np.arange(n) / SR
    ir = rng.standard_normal(n) * np.exp(-t * 3.2)
    ir = lowpass(ir, 5000)
    ir /= np.sqrt(np.sum(ir ** 2))
    y = fftconvolve(x, ir)[: len(x)]
    return x * (1 - wet) + y * wet


# ---------------- sound effects ----------------
def clack(vol=0.5, pitch=1.0):
    n = int(0.25 * SR)
    t = np.arange(n) / SR
    click = bandpass(rng.standard_normal(n), 1500, 5000) * np.exp(-t * 260)
    body = (np.sin(2 * np.pi * 950 * pitch * t) * 0.5 + np.sin(2 * np.pi * 2300 * pitch * t) * 0.25) * np.exp(-t * 55)
    thud = np.sin(2 * np.pi * 140 * pitch * t) * np.exp(-t * 30) * 0.6
    return (click * 1.2 + body + thud) * vol


def boom(vol=0.8, dur=2.6):
    n = int(dur * SR)
    t = np.arange(n) / SR
    f = 30 + 70 * np.exp(-t * 4)
    sub = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t * 1.6)
    crack = lowpass(rng.standard_normal(n), 1800) * np.exp(-t * 9) * 0.5
    x = sub + crack
    return reverb(x, 3.0, 0.4) * vol


def whoosh(vol=0.25, dur=1.1):
    n = int(dur * SR)
    t = np.arange(n) / SR
    noise = rng.standard_normal(n)
    out = np.zeros(n)
    for i in range(0, n, 1024):
        k = i / n
        c = 400 + 2600 * np.sin(np.pi * k)
        seg = noise[i:i + 1024]
        out[i:i + len(seg)] = bandpass(seg, c * 0.6, c * 1.4, 1)
    return out * np.sin(np.pi * t / dur) ** 2 * vol


def sfx_for(kind):
    if kind == "move":
        return clack(0.45)
    if kind == "castle":
        a = clack(0.4)
        return np.concatenate([a, np.zeros(0)]) + np.pad(clack(0.35, 0.9), (0, 0))[: len(a)]
    if kind in ("capture", "capturecheck"):
        x = clack(0.65, 0.85)
        x[: len(clack())] += clack(0.4, 1.2)
        if kind == "capturecheck":
            x = np.concatenate([x, np.zeros(int(0.3 * SR))])
            ping = np.sin(2 * np.pi * 1320 * np.arange(len(x)) / SR) * np.exp(-np.arange(len(x)) / SR * 5) * 0.06
            x += ping
        return x
    if kind == "check":
        x = np.concatenate([clack(0.5), np.zeros(int(0.35 * SR))])
        x += np.sin(2 * np.pi * 1320 * np.arange(len(x)) / SR) * np.exp(-np.arange(len(x)) / SR * 5) * 0.06
        return x
    if kind == "mate":
        return boom(0.9)
    if kind == "boom":
        return boom(0.75)
    if kind == "hit":
        return boom(0.5, 1.8)
    if kind == "whoosh":
        return whoosh()
    return clack(0.4)


def place(buf, x, at):
    i = int(at * SR)
    if i >= len(buf):
        return
    x = x[: len(buf) - i]
    buf[i:i + len(x)] += x


def main():
    tl = json.loads((ROOT / "src" / "GameOfTheCentury" / "data" / f"{NAME}.json").read_text())
    fps = tl["fps"]
    total = tl["durationInFrames"] / fps
    n = int(total * SR) + SR

    # narration
    voice = np.zeros(n)
    speech = np.zeros(n)
    for v in tl["voice"]:
        a, sr = sf.read(ROOT / "chess" / v["file"], dtype="float64")
        if a.ndim > 1:
            a = a.mean(1)
        a = resample_poly(a, SR, sr)
        a = highpass(a, 70)
        start = v["frame"] / fps
        place(voice, a, start)
        i0, i1 = int(start * SR), int((start + len(a) / SR) * SR)
        speech[i0:min(n, i1)] = 1

    # music by section, with crossfades
    music = np.zeros(n)
    for s in tl["music"]:
        a, b = s["start"] / fps, s["end"] / fps
        dur = b - a + 1.2
        x = section_music(s["section"], dur)
        place(music, x * env_adsr(len(x), 0.6, 1.2), a)
    music = reverb(highpass(music, 35), 3.5, 0.3)

    # ducking: -20 dB under speech, smooth attack/release
    target = np.where(speech > 0, 0.22, 1.0)
    k_att = np.exp(-1 / (0.12 * SR))
    k_rel = np.exp(-1 / (0.6 * SR))
    gain = np.empty(n)
    g = 1.0
    # vectorised enough for a few minutes of audio
    for i in range(0, n, 256):
        tgt = target[i]
        k = k_att if tgt < g else k_rel
        g = tgt + (g - tgt) * (k ** 256)
        gain[i:i + 256] = g
    music *= gain * 0.55

    # sound effects
    fx = np.zeros(n)
    for e in tl["sfx"]:
        if e["frame"] < 0:
            continue
        place(fx, sfx_for(e["kind"]), e["frame"] / fps)
    fx = reverb(fx, 1.2, 0.18)

    mix = voice * 1.0 + music + fx * 0.8
    stereo = np.stack([mix, mix], axis=1)
    # gentle stereo width for music/fx only
    width = lowpass(music + fx * 0.5, 4000) * 0.06
    stereo[:, 0] += width
    stereo[:, 1] -= width
    peak = np.max(np.abs(stereo))
    stereo = np.tanh(stereo / peak * 1.1) / np.tanh(1.1) * 0.94
    stereo = stereo[: int(total * SR)]

    out_dir = ROOT / "public" / "chess"
    out_dir.mkdir(parents=True, exist_ok=True)
    wav = ROOT / "chess" / "build" / NAME / "soundtrack.wav"
    sf.write(wav, stereo.astype(np.float32), SR, subtype="PCM_16")
    m4a = out_dir / f"{NAME}.m4a"
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", str(wav), "-c:a", "aac", "-b:a", "256k", str(m4a)], check=True)
    speech_secs = speech.sum() / SR
    print(f"✓ Soundtrack: {total:.1f}s ({speech_secs:.0f}s narration, music ducked under voice) -> public/chess/{NAME}.m4a")


if __name__ == "__main__":
    main()

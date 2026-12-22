"""Turn one narration take into a timed track for the video.

python prepare.py reel take.wav words.json   (words.json: [[word, start, end], ...] from a transcriber)
Cuts the take at each script line, adds a short pause between lines, evens the
loudness, and writes reel.wav, reel.json (timings) and ../../video/<name>.srt.
"""
import difflib, json, re, sys, wave
from pathlib import Path
import numpy as np

name, take, words = sys.argv[1:4]
here = Path(__file__).parent
PAUSE = {'reel': .38, 'youtube': .62}[name]          # silence between lines
LEAD, TAIL = .45, {'reel': 1.8, 'youtube': 3.2}[name]  # before the first and after the last
norm = lambda s: re.sub(r'[^a-z0-9]', '', s.lower())
lines = [l.strip() for l in (here / f'{name}.txt').read_text().splitlines() if l.strip()]
heard = json.loads(Path(words).read_text())
with wave.open(take) as w:
    sr = w.getframerate(); audio = np.frombuffer(w.readframes(w.getnframes()), np.int16).astype(np.float32) / 32768

# match script words to heard words; unmatched ones get interpolated times
script = [(i, t) for i, l in enumerate(lines) for t in l.replace('-', ' ').split()]
H = [norm(h[0]) for h in heard]
time = [None] * len(script)
for a, b, n in difflib.SequenceMatcher(None, [norm(t) for _, t in script], H, autojunk=False).get_matching_blocks():
    for k in range(n): time[a + k] = heard[b + k][1:3]
known = [k for k, t in enumerate(time) if t]
for k, t in enumerate(time):
    if t: continue
    p = max([x for x in known if x < k], default=None); q = min([x for x in known if x > k], default=None)
    lo = time[p][1] if p is not None else 0; hi = time[q][0] if q is not None else len(audio) / sr
    span = (q if q is not None else len(time)) - (p if p is not None else -1)
    s = lo + (hi - lo) * (k - (p if p is not None else -1) - 1) / max(1, span - 1); time[k] = [s, min(hi, s + .2)]

def quietest(a, b):
    """The quietest 20 ms between a and b seconds: a safe place to cut."""
    a, b = int(a * sr), int(b * sr); w = int(.02 * sr)
    if b - a <= w: return (a + b) // 2
    e = [float(np.square(audio[k:k + w]).mean()) for k in range(a, b - w, w // 4)]
    return a + int(np.argmin(e)) * (w // 4) + w // 2

first = [min(k for k, (i, _) in enumerate(script) if i == n) for n in range(len(lines))] + [len(script)]
cuts = [0] + [quietest(time[k - 1][1] - .12, time[k][0] + .12) for k in first[1:-1]] + [len(audio)]
fade = int(.008 * sr); out = [np.zeros(int(LEAD * sr), np.float32)]; pos = LEAD; data = []
for n, (a, b) in enumerate(zip(cuts, cuts[1:])):
    seg = audio[a:b].copy(); loud = np.where(np.abs(seg) > .012)[0]
    s, e = max(0, loud[0] - int(.05 * sr)), min(len(seg), loud[-1] + int(.12 * sr)); seg = seg[s:e]
    voiced = seg[np.abs(seg) > .02]; seg *= .11 / max(1e-4, float(np.sqrt(np.mean(np.square(voiced)))))  # same loudness for every line
    seg[:fade] *= np.linspace(0, 1, fade); seg[-fade:] *= np.linspace(1, 0, fade)
    off = pos - (a + s) / sr
    data.append(dict(text=lines[n], start=round(pos, 3), end=round(pos + len(seg) / sr, 3),
                     words=[[script[k][1], round(time[k][0] + off, 3), round(time[k][1] + off, 3)] for k in range(first[n], first[n + 1])]))
    gap = PAUSE if n < len(lines) - 1 else TAIL
    out += [seg, np.zeros(int(gap * sr), np.float32)]; pos += len(seg) / sr + gap
track = np.concatenate(out); track *= .89 / np.abs(track).max()
with wave.open(str(here / f'{name}.wav'), 'wb') as w:
    w.setnchannels(1); w.setsampwidth(2); w.setframerate(sr); w.writeframes((track * 32767).astype(np.int16).tobytes())
(here / f'{name}.json').write_text(json.dumps(dict(duration=round(len(track) / sr, 3), lines=data), indent=1))

# captions: split at sentence ends, then long sentences at commas
stamp = lambda t: '%02d:%02d:%02d,%03d' % (t // 3600, t % 3600 // 60, t % 60, round(t % 1 * 1000) % 1000)
caps = []
for l in data:
    cur = []
    for k, (t, s, e) in enumerate(l['words']):
        cur.append((t, s, e)); chars = sum(len(c[0]) + 1 for c in cur)
        if re.search(r'[.?!]$', t) or (t.endswith(',') and chars > 34) or k == len(l['words']) - 1:
            caps.append((cur[0][1], cur[-1][2], ' '.join(c[0] for c in cur))); cur = []
srt = []
for k, (s, e, t) in enumerate(caps):
    nxt = caps[k + 1][0] if k + 1 < len(caps) else e + 1
    srt.append(f'{k + 1}\n{stamp(s)} --> {stamp(min(nxt - .02, max(e + .25, s + .9)))}\n{t.replace("Thirty one", "31").replace("thirty one", "31")}\n')
v = here.parent.parent / 'video'; v.mkdir(exist_ok=True)
(v / f'{ {"reel": "facebook-reel", "youtube": "youtube-video"}[name] }.srt').write_text('\n'.join(srt))
print(name, 'lasts %.1fs' % (len(track) / sr), '|', len(caps), 'captions | words matched', len(known), 'of', len(script))

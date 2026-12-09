# Hudhud

The drawings of Hudhud, from the artist's sheets to what the app ships.

`assets/hudhud/raw` holds the sheets exactly as they arrived and is **never
written to**. Everything else here is built from them, so the whole cut can be
redone from the originals at any time:

```
python3 -m venv .venv && .venv/bin/pip install pillow numpy scipy
.venv/bin/python scripts/mascot/build.py     # the 18 poses
.venv/bin/python scripts/mascot/icons.py     # the app's icons
```

- `sheets.py` — which pose sits where on each sheet.
- `cutout.py` — taking him off the white page. The one thing it must not do is
  key out white: his crest is banded white, the streak pennant is a white flag,
  and his eyes have white in them. So the background is found by **where it
  is** rather than by what colour it is — the near-white region that reaches
  the edge of a sheet is the page, and every other near-white pixel, enclosed
  by his outline, is Hudhud.
- `build.py` — cuts the poses out, drops the loose sparkles and confetti from
  `celebrate` and `excited` so the app can animate its own, puts every pose on
  one 1024px square at one scale with the grounded ones on a shared baseline,
  and writes the masters and the WebP.
- `icons.py` — the app icon from the logo head, on the app's own emerald.

Output:

| where | what |
| --- | --- |
| `assets/hudhud/master/hudhud-<pose>.png` | 1024px transparent masters — **not committed**; they rebuild from the raws, which are |
| `apps/learner/public/mascot/hudhud-<pose>-{256,512,1024}.webp` | what the app ships |
| `apps/learner/public/{favicon-*,apple-touch-icon,pwa-*}.png` | the app's icons |

No service, paid or otherwise, is involved: it is Pillow, NumPy and SciPy on
this machine. The poses come off the sheets at roughly 700–780px and land on a
1024px square, a scale of about 1.26×, which Lanczos covers without visible
softening — there is no upscaling model in the pipeline because at that ratio
there is nothing for one to do.

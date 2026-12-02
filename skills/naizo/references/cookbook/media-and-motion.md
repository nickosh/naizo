# Self-Contained Media, Expressive Visuals, Motion, & Procedural Audio

Use this guide when building visually expressive, tactile single-file **`naizo.js`** applications – including **embedded pictures & SVG graphics**, **generative `<canvas>` visuals**, **choreographed SVG & UI animations**, **modular SVG avatars**, and **procedural Web Audio sound effects & ambient music loops** – that work offline over `file://` and survive `⬇ Save to PC` (`Naizo.downloadHTML()`) with **zero external `.png`, `.svg`, `.mp3`, or `.wav` files**.

---

## Part 1: Embedded Pictures, Vector Graphics, & `<canvas>` Visuals

### 1. Choosing the Right Self-Contained Visual Medium (Keep `#naizodb` Lean)

A portable `.html` file can embed rich imagery directly inside the document without external asset paths breaking on `file://` or email/Slack sharing, provided you keep `<script id="naizodb">` focused on compact structured data:

| Visual Need                           | Best Single-File Technique                                                                         | Where It Lives                                                                                      |
| ------------------------------------- | -------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------- |
| Icons, diagrams, crests, & avatars    | Inline `<svg>` or CSS `background-image: url("data:image/svg+xml,...")`                            | Static markup / `<style>`, or rendered into `[naizo-ignore]` from compact `#naizodb` trait keys     |
| Small textures, stamps, or thumbnails | Compact URL-encoded SVG or `< 8 KB` WebP/PNG `data:image/webp;base64,...` URI                      | Static `<img>` / CSS variables in `<style>` – **never** megabyte-scale Base64 strings in `#naizodb` |
| Rich heroes, sky gradients, & charts  | Procedural `<canvas>` (`devicePixelRatio`-scaled) or parametric SVG gradients driven by `#naizodb` | `<div naizo-ignore>` frame + `<canvas data-naizo-strip="true">` redrawn from `#naizodb` numbers     |

### 2. HiDPI (`devicePixelRatio`) Generative `<canvas>` Visuals Driven by `#naizodb`

Store compact numeric or enum parameters in `#naizodb` (for example, `naizo="hour"` or `naizo="mood"`) and paint crisp retina `<canvas>` scenes inside a `data-naizo-strip="true"` child of a `[naizo-ignore]` shell:

```html
<label>
  Time of Day (<span naizo="sky_hour">17</span>:00)
  <input type="range" min="0" max="23" naizo="sky_hour" value="17" />
</label>

<div id="sky-stage" naizo-ignore style="height: 160px; border-radius: 10px; overflow: hidden"></div>

<script>
  function paintSkyBanner() {
    const stage = document.getElementById('sky-stage');
    if (!stage) return;
    let canvas = stage.querySelector('canvas');
    if (!canvas) {
      canvas = document.createElement('canvas');
      canvas.setAttribute('data-naizo-strip', 'true');
      canvas.style.cssText = 'width: 100%; height: 100%; display: block;';
      stage.replaceChildren(canvas);
    }
    const dpr = window.devicePixelRatio || 1;
    const w = stage.clientWidth || 640;
    const h = stage.clientHeight || 160;
    if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
    }
    const ctx = canvas.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const hour = Number(Naizo.getField('sky_hour') ?? 17);
    const isNight = hour < 6 || hour >= 20;
    const isDusk = (hour >= 6 && hour <= 8) || (hour >= 17 && hour < 20);
    const grad = ctx.createLinearGradient(0, 0, 0, h);
    grad.addColorStop(0, isNight ? '#0f172a' : isDusk ? '#312e81' : '#0284c7');
    grad.addColorStop(1, isNight ? '#1e293b' : isDusk ? '#f97316' : '#bae6fd');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    // Sun / moon orb positioned smoothly along an arc from hour 0..23
    const t = hour / 23;
    const orbX = 48 + t * (w - 96);
    const orbY = h * 0.72 - Math.sin(t * Math.PI) * (h * 0.48);
    ctx.beginPath();
    ctx.arc(orbX, orbY, 16, 0, Math.PI * 2);
    ctx.fillStyle = isNight ? '#f8fafc' : '#fde047';
    ctx.fill();
  }

  window.addEventListener('resize', paintSkyBanner);
  window.addEventListener('naizo:hydrate', paintSkyBanner);
  window.addEventListener('naizo:change', paintSkyBanner);
  window.Naizo?.ready(paintSkyBanner);
</script>
```

### 3. Dual Light/Dark Inline SVG Favicons (Chromium & Safari Dark-Tab Safe)

A single SVG favicon relying on `currentColor` or internal `@media (prefers-color-scheme: dark)` caches as dark-on-dark in Chromium's URL-keyed favicon decoder and renders black in Safari dark tabs. Declare two `<link rel="icon" media="...">` data URLs with hardcoded hex colors (`%231c1917` for light, `%23f5f5f4` for dark):

```html
<link
  rel="icon"
  type="image/svg+xml"
  media="(prefers-color-scheme: light)"
  href="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 100 100'%3E%3Ccircle cx='50' cy='50' r='42' fill='none' stroke='%231c1917' stroke-width='8'/%3E%3Crect x='39' y='26' width='22' height='22' rx='4.5' fill='%231c1917'/%3E%3Crect x='26' y='52' width='22' height='22' rx='4.5' fill='%231c1917'/%3E%3Crect x='52' y='52' width='22' height='22' rx='4.5' fill='%231c1917'/%3E%3C/svg%3E"
/>
<link
  rel="icon"
  type="image/svg+xml"
  media="(prefers-color-scheme: dark)"
  href="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 100 100'%3E%3Ccircle cx='50' cy='50' r='42' fill='none' stroke='%23f5f5f4' stroke-width='8'/%3E%3Crect x='39' y='26' width='22' height='22' rx='4.5' fill='%23f5f5f4'/%3E%3Crect x='26' y='52' width='22' height='22' rx='4.5' fill='%23f5f5f4'/%3E%3Crect x='52' y='52' width='22' height='22' rx='4.5' fill='%23f5f5f4'/%3E%3C/svg%3E"
/>
```

---

## Part 2: Animated SVG Architecture & UI Motion Craft

### 1. Position & Scale Icons with `<g transform="translate(x, y) scale(s)">` + `transform-box: fill-box`

Avoid nesting `<svg x="..." y="..." width="..." height="...">` inside another `<svg>`:

- Inner `<svg>` elements default to **`overflow: hidden`**, clipping expanding rings, spring bounces, and glow halos at the inner `viewBox` edge.
- Default **`transform-box: view-box`** resolves `transform-origin: center` against the viewport rather than each shape's own geometry, swinging shapes off-center.

Place sub-icons inside `<g transform="translate(x, y) scale(s)">` and set `transform-box: fill-box; transform-origin: center;` on every animated shape:

```html
<svg viewBox="0 0 240 120" width="240" height="120" role="img" aria-label="Status crest showcase">
  <style>
    .ring,
    .c-top,
    .c-bl,
    .c-br {
      transform-box: fill-box;
      transform-origin: center;
    }

    /* 1px in SVG CSS = 1 local user unit inside the 100x100 group, scaling uniformly under scale(0.4) */
    @keyframes crestHeartTop {
      0%,
      29%,
      100% {
        transform: translate(0, 0) scale(1);
      }
      11.5% {
        transform: translate(0, -1.4px) scale(1.22);
      }
    }
    @keyframes crestRingBreath {
      0%,
      6%,
      33.33%,
      100% {
        transform: scale(1);
      }
      18.5% {
        transform: scale(1.064);
      }
    }

    .anim-saving .ring {
      animation: crestRingBreath 1.55s ease-out infinite;
    }
    .anim-saving .c-top {
      animation: crestHeartTop 1.55s ease-in-out infinite;
    }

    @media (prefers-reduced-motion: reduce) {
      .ring,
      .c-top,
      .c-bl,
      .c-br {
        animation: none !important;
      }
    }
  </style>

  <g class="anim-saving" transform="translate(100, 40) scale(0.4)">
    <circle class="ring" cx="50" cy="50" r="42" fill="none" stroke="#10b981" stroke-width="8" />
    <rect class="c-top" x="39" y="26" width="22" height="22" rx="4.5" fill="#10b981" />
    <rect class="c-bl" x="26" y="52" width="22" height="22" rx="4.5" fill="#10b981" />
    <rect class="c-br" x="52" y="52" width="22" height="22" rx="4.5" fill="#10b981" />
  </g>
</svg>
```

### 2. Split Outer Positioning `<g transform="...">` from Inner Animated `<g class="anim-...">`

In SVG2, `transform="translate(66, 18) scale(1.333)"` on a `<g>` is a CSS presentation attribute. Attaching `@keyframes` `transform: scale(1.1)` to that **same** `<g>` overwrites its translation and teleports the group to `(0, 0)`. Always separate placement (outer `<g>`) from motion (inner `<g>`):

```xml
<g transform="translate(66, 18) scale(1.333)" fill="none" stroke="#ef4444" stroke-width="1.85">
  <g class="anim-net-error">
    <ellipse cx="12" cy="12" rx="4.6" ry="9.5" />
    <circle cx="12" cy="12" r="9.5" />
  </g>
</g>
```

### 3. `px` User-Unit Offsets, Static `<symbol>` vs. Animated Shapes, & Unique `<clipPath>` IDs

- **Use `px` (not `%`) inside scaled `<g>` groups:** Under `transform-box: fill-box`, `translate(10%, 0)` resolves relative to each shape's own width (`2.2` units on a `22×22` stone vs. `8.4` units on an `84×84` ring), whereas `translate(1.4px, 0)` equals `1.4` local user units for every sibling.
- **Static `<symbol>` + `<use>` vs. inlined animated shapes:** Define `<svg style="display: none"><symbol id="app-crest" viewBox="0 0 100 100">...</symbol></svg>` for static marks, and inline real `<circle>` / `<rect>` elements whenever `@keyframes` target inner sub-shapes (`<use>` creates a closed shadow tree that blocks `.anim .c-top` selectors).
- **Globally unique `<defs>` / `<clipPath>` IDs:** Prefix every `<defs>` ID (`id="net-card-wave-clip"`) so multiple inline SVGs never collide:

```xml
<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
  <defs>
    <clipPath id="net-card-wave-clip">
      <rect class="wave-band" x="-4" y="0" width="9" height="24" rx="4" />
    </clipPath>
  </defs>
  <g fill="none" stroke="#10b981" stroke-opacity="0.38" stroke-width="1.85">
    <ellipse cx="12" cy="12" rx="4.6" ry="9.5" />
    <circle cx="12" cy="12" r="9.5" />
  </g>
  <g fill="none" stroke="#10b981" stroke-width="1.85" clip-path="url(#net-card-wave-clip)">
    <ellipse cx="12" cy="12" rx="4.6" ry="9.5" />
    <circle cx="12" cy="12" r="9.5" />
  </g>
</svg>
```

### 4. Beat-Boundary Completion, FLIP `translate3d` Transitions, & Stage Choreography

1. **Beat-Boundary Completion:** Track `beatStartedAt = performance.now()` when starting a rhythmic pulse; when saving or hover ends, hold the class for `BEAT_MS - ((performance.now() - beatStartedAt) % BEAT_MS)` so the active beat settles smoothly to `scale(1)`.
2. **FLIP `translate3d` for Discrete Slot Moves:** Measure `fromRect = el.getBoundingClientRect()` before moving a card/pill to a new slot and `toRect = el.getBoundingClientRect()` after; if `toRect.width > 0` and `!matchMedia('(prefers-reduced-motion: reduce)').matches`, apply `translate3d(fromRect.left - toRect.left, fromRect.top - toRect.top, 0)` with `transition: none`, force reflow (`void el.offsetWidth`), and clear `transform`.
3. **Re-Render-Safe Stage Choreography & `data-naizo-strip` Splash Banners:** Clear flight classes (`stageEl.classList.remove('stage-anim-merge', ...)`) at the top of `renderStage()` so re-rendered cards never inherit `opacity: 0`, and mount celebration banners on `document.body` with `data-naizo-strip="true"` so mid-banner HTML exports strip them cleanly.

### 5. Composable Modular SVG Avatars & `#naizodb` DNA Splicing

Store compact pass-through `dna: { bg, body, head, hat, prop }` keys on items in `#naizodb` and assemble `<g>` layers at render time with a **4-way white sticker `drop-shadow` outline**:

```javascript
const AVATAR_PARTS = {
  bg: {
    meadow:
      '<rect width="120" height="120" rx="18" fill="#ecfdf5"/><circle cx="60" cy="58" r="44" fill="#fffbeb" opacity="0.92"/>',
    dusk: '<rect width="120" height="120" rx="18" fill="#eef2ff"/><circle cx="60" cy="58" r="44" fill="#fef3c7" opacity="0.9"/>',
  },
  body: {
    cape: '<path d="M34 108 Q60 72 86 108 Z" fill="#a8432b"/>',
    mech: '<rect x="38" y="76" width="44" height="32" rx="8" fill="#475569"/>',
  },
  head: {
    neko: '<circle cx="60" cy="54" r="22" fill="#f59e0b"/><polygon points="42,38 48,22 56,35" fill="#f59e0b"/><polygon points="78,38 72,22 64,35" fill="#f59e0b"/>',
    owl: '<circle cx="60" cy="54" r="22" fill="#78716c"/><circle cx="52" cy="52" r="6" fill="#fff"/><circle cx="68" cy="52" r="6" fill="#fff"/>',
  },
  hat: { crown: '<polygon points="44,32 50,18 60,28 70,18 76,32" fill="#eab308"/>', none: '' },
  prop: {
    wand: '<line x1="84" y1="88" x2="98" y2="62" stroke="#ca8a04" stroke-width="4" stroke-linecap="round"/>',
    none: '',
  },
};

function renderAvatarSvg(dna = {}) {
  const bg = AVATAR_PARTS.bg[dna.bg] || AVATAR_PARTS.bg.meadow;
  const body = AVATAR_PARTS.body[dna.body] || AVATAR_PARTS.body.cape;
  const head = AVATAR_PARTS.head[dna.head] || AVATAR_PARTS.head.neko;
  const hat = AVATAR_PARTS.hat[dna.hat] || '';
  const prop = AVATAR_PARTS.prop[dna.prop] || '';
  return `<svg viewBox="0 0 120 120" width="72" height="72" aria-hidden="true">
    ${bg}
    <g style="filter: drop-shadow(0px 2px 0px #fff) drop-shadow(0px -1.5px 0px #fff) drop-shadow(2px 0px 0px #fff) drop-shadow(-2px 0px 0px #fff)">
      ${body}${head}${hat}${prop}
    </g>
  </svg>`;
}
```

---

## Part 3: Procedural Sound FX & Generative Music Loops (`AudioContext`)

Browser **Web Audio API (`AudioContext`)** synthesizes tactile UI sounds and relaxing focus/game music loops in pure code with zero audio files to host.

### 1. Lazy `AudioContext` Unlock, `#naizodb` Mute State, & Four Synth FX Recipes

Lazily create one shared `AudioContext` inside user-gesture handlers, persist `soundMuted` in `db.custom`, and vary pitch across 3 variants to avoid listener fatigue:

```javascript
let audioCtx = null;

function getAudioContext() {
  if (Boolean(Naizo.get('soundMuted'))) return null;
  const Ctx = window.AudioContext || window.webkitAudioContext;
  if (!Ctx) return null;
  if (!audioCtx) audioCtx = new Ctx();
  if (audioCtx.state === 'suspended') void audioCtx.resume();
  return audioCtx;
}

function createNoiseBuffer(ctx, durationSec = 0.2) {
  const length = Math.floor(ctx.sampleRate * durationSec);
  const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < length; i += 1) data[i] = Math.random() * 2 - 1;
  return buffer;
}

function playStudioSound(kind) {
  const ctx = getAudioContext();
  const variant = Math.floor(Math.random() * 3);
  if (!ctx) return variant;
  const now = ctx.currentTime;

  if (kind === 'boing') {
    const osc = ctx.createOscillator();
    const lfo = ctx.createOscillator();
    const lfoGain = ctx.createGain();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(180 + variant * 25, now);
    osc.frequency.exponentialRampToValueAtTime(420, now + 0.38);
    lfo.frequency.value = 24;
    lfoGain.gain.value = 55;
    lfo.connect(lfoGain).connect(osc.frequency);
    gain.gain.setValueAtTime(0.18, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.42);
    osc.connect(gain).connect(ctx.destination);
    osc.start(now);
    lfo.start(now);
    osc.stop(now + 0.44);
    lfo.stop(now + 0.44);
  } else if (kind === 'chomp') {
    [0, 0.16, 0.32].forEach((offset) => {
      const t = now + offset;
      const saw = ctx.createOscillator();
      const f1 = ctx.createBiquadFilter();
      const env = ctx.createGain();
      saw.type = 'sawtooth';
      saw.frequency.setValueAtTime(155, t);
      f1.type = 'bandpass';
      f1.Q.value = 3.5;
      f1.frequency.setValueAtTime(320, t);
      f1.frequency.linearRampToValueAtTime(780, t + 0.07);
      f1.frequency.linearRampToValueAtTime(280, t + 0.14);
      env.gain.setValueAtTime(0.14, t);
      env.gain.exponentialRampToValueAtTime(0.001, t + 0.15);
      saw.connect(f1).connect(env).connect(ctx.destination);
      saw.start(t);
      saw.stop(t + 0.16);
    });
  } else if (kind === 'chord') {
    [261.63, 329.63, 392.0, 493.88, 587.33].forEach((freq, idx) => {
      const pluck = ctx.createOscillator();
      const gPluck = ctx.createGain();
      const tPluck = now + idx * 0.075;
      pluck.type = 'triangle';
      pluck.frequency.value = freq * 2;
      gPluck.gain.setValueAtTime(0.08, tPluck);
      gPluck.gain.exponentialRampToValueAtTime(0.001, tPluck + 0.45);
      pluck.connect(gPluck).connect(ctx.destination);
      pluck.start(tPluck);
      pluck.stop(tPluck + 0.48);
    });
  } else if (kind === 'crumple') {
    const buf = createNoiseBuffer(ctx, 0.15);
    [0, 0.09, 0.19].forEach((offset, idx) => {
      const src = ctx.createBufferSource();
      const bp = ctx.createBiquadFilter();
      const g = ctx.createGain();
      src.buffer = buf;
      bp.type = 'bandpass';
      bp.frequency.value = 2500 + idx * 450;
      bp.Q.value = 2.2;
      g.gain.setValueAtTime(0.16, now + offset);
      g.gain.exponentialRampToValueAtTime(0.001, now + offset + 0.11);
      src.connect(bp).connect(g).connect(ctx.destination);
      src.start(now + offset);
    });
  }
  return variant;
}
```

### 2. Lookahead-Scheduled Procedural Music & Ambient Arpeggio Loops

Never trigger musical notes directly inside `setInterval()` using `Date.now()` – main-thread DOM renders cause audible timing jitter. Instead, use a lightweight **Web Audio lookahead scheduler** (`50 ms` timer scheduling notes `0.15 s` ahead on `ctx.currentTime`) routed through a master `GainNode` for click-free fade-in/out:

```javascript
const PENTATONIC_CHORDS = [
  [261.63, 329.63, 392.0, 523.25], // C major pentatonic
  [220.0, 261.63, 329.63, 392.0], // A minor7
  [174.61, 220.0, 261.63, 349.23], // F major
  [196.0, 246.94, 293.66, 392.0], // G6
];

let musicTimer = null;
let musicMasterGain = null;
let nextNoteTime = 0;
let stepIndex = 0;

function scheduleMusicStep(ctx, when, step) {
  const chord = PENTATONIC_CHORDS[Math.floor(step / 8) % PENTATONIC_CHORDS.length];
  const freq = chord[step % chord.length];
  const osc = ctx.createOscillator();
  const filter = ctx.createBiquadFilter();
  const env = ctx.createGain();

  osc.type = step % 4 === 0 ? 'triangle' : 'sine';
  osc.frequency.setValueAtTime(freq, when);
  filter.type = 'lowpass';
  filter.frequency.setValueAtTime(950, when);

  env.gain.setValueAtTime(0.0001, when);
  env.gain.linearRampToValueAtTime(0.07, when + 0.03);
  env.gain.exponentialRampToValueAtTime(0.0001, when + 0.42);

  osc.connect(filter).connect(env).connect(musicMasterGain);
  osc.start(when);
  osc.stop(when + 0.45);
}

function toggleAmbientMusic(play) {
  if (!play || Boolean(Naizo.get('soundMuted'))) {
    if (musicTimer !== null) {
      clearInterval(musicTimer);
      musicTimer = null;
    }
    if (musicMasterGain && audioCtx) {
      musicMasterGain.gain.setTargetAtTime(0.0001, audioCtx.currentTime, 0.08);
    }
    return false;
  }
  const ctx = getAudioContext();
  if (!ctx) return false;
  if (!musicMasterGain) {
    musicMasterGain = ctx.createGain();
    musicMasterGain.connect(ctx.destination);
  }
  musicMasterGain.gain.setValueAtTime(0.0001, ctx.currentTime);
  musicMasterGain.gain.linearRampToValueAtTime(0.85, ctx.currentTime + 0.25);

  if (musicTimer === null) {
    nextNoteTime = ctx.currentTime + 0.05;
    musicTimer = setInterval(() => {
      while (nextNoteTime < ctx.currentTime + 0.15) {
        scheduleMusicStep(ctx, nextNoteTime, stepIndex++);
        nextNoteTime += 0.28; // ~107 BPM eighth-note pulse
      }
    }, 50);
  }
  return true;
}
```

---

## Pitfalls to Avoid & Why

- **Storing rendered `<svg>` markup or large Base64 `data:image/png` strings inside `<script id="naizodb">`:** Bloats `#naizodb` and Git diffs by hundreds of kilobytes and slows AI co-editing. Store compact `{ head: "neko", sky_hour: 17 }` keys in `#naizodb` and keep static data URIs in `<style>` / `<body>` or draw `<canvas>` / `<svg>` into `[naizo-ignore]` containers.
- **Nesting `<svg x="..." y="..." width="..." height="...">` or mixing `transform="..."` with CSS `@keyframes` on the same `<g>`:** Nested `<svg>` clips halos (`overflow: hidden`), while CSS `transform` overwrites SVG `translate(...) scale(...)` presentation attributes. Use an outer placement `<g>` + inner animated `<g>` with `transform-box: fill-box; transform-origin: center`.
- **Targeting inner sub-shapes with `@keyframes` through `<use href="#symbol">`:** `<use>` instantiates a closed SVG shadow tree that blocks descendant CSS animations. Reserve `<symbol>` + `<use>` for static icons and inline animated SVGs directly.
- **Creating `new AudioContext()` on page load or playing music notes directly on `setInterval` ticks:** Browsers block ungestured autoplay (`'suspended'`), and JS timer jitter makes unbuffered loops sound choppy. Unlock `AudioContext` inside a click handler and schedule notes ahead on `ctx.currentTime`.

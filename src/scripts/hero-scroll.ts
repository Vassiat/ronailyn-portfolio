const DOT_SPACING = 55;
const MIN_SIZE = 5;
const MAX_SIZE = 86;
const MAX_DELAY = 2.4;
const FADE_DURATION = 0.6;
const MIN_PARALLAX  = 0.20;
const MAX_PARALLAX = 2.05;
const SECTION_SPEED = 0.45;
const ALPHA_STEPS = 24;
const DOT_COLOR = "255, 255, 255";

function buildCircleData(width: number, height: number) {
  const cols = Math.floor(width  / DOT_SPACING);
  const rows = Math.floor(height / DOT_SPACING);

  const centerX = cols / 2 - 0.5;
  const centerY = 2;
  const maxDist = Math.sqrt(centerX ** 2 + rows ** 2);
  const sizeSpan = Math.max(1, MAX_SIZE - MIN_SIZE);

  const circles = new Float32Array(cols * rows * 5); // x, y, size, delay, parallax factor
  let i = 0;

  for (let y = 0; y < rows; y++) {
    for (let x = 0; x < cols; x++) {
      const nd = Math.sqrt((x - centerX) ** 2 + (y - centerY) ** 2) / maxDist;
      const size = MIN_SIZE + nd * sizeSpan;
      const sizeNorm = (size - MIN_SIZE) / sizeSpan;
      const upSpeed = MIN_PARALLAX + sizeNorm * (MAX_PARALLAX - MIN_PARALLAX);

      circles[i++] = x * DOT_SPACING; // px
      circles[i++] = y * DOT_SPACING; // py
      circles[i++] = MIN_SIZE + nd * (MAX_SIZE - MIN_SIZE); // size
      circles[i++] = (1 - nd) * MAX_DELAY; // delay
      circles[i++] = upSpeed + SECTION_SPEED; // parallax factor
    }
  }

  return { circles, count: cols * rows };
}

function initBG() {
  const heroSection = document.querySelector(".hero-section") as HTMLElement | null;
  const section = document.querySelector(".hero-section .circles") as HTMLElement | null;
  if (!section) return;
  if (!heroSection || !section) return;

  heroSection.style.willChange = "transform";

  const dpr = window.devicePixelRatio || 1;
  const W = window.outerWidth + 55;
  const H = section.clientHeight + 100;

  const canvas = document.createElement("canvas");
  canvas.style.cssText = `position:relative;top:0;left:0;width:${W}px;height:${H}px;pointer-events:none;display:block;will-change:transform`;
  canvas.width  = W * dpr;
  canvas.height = H * dpr;
  section.replaceChildren(canvas);

  const ctx = canvas.getContext("2d");
  if (!ctx) return;

  const { circles, count } = buildCircleData(W, H);
  console.log(count)
  const STRIDE = 5;
  const totalDuration = MAX_DELAY + FADE_DURATION;


  let start: number | null = null;
  let scrollY = window.scrollY || window.pageYOffset || 0;
  let rafId: number | null = null;

  const buckets: (Path2D | null)[] = new Array(ALPHA_STEPS + 1).fill(null);

  function getBucket(stepIdx: number): Path2D {
    let p = buckets[stepIdx];
    if (!p) {
      p = new Path2D();
      buckets[stepIdx] = p;
    }
    return p;
  }

  function resetBuckets() {
    for (let k = 0; k <= ALPHA_STEPS; k++) {
      buckets[k] = null;
    }
  }
  
  function renderFrame(elapsed: number, currentScrollY: number) {
    heroSection!.style.transform = `translate3d(0, ${(currentScrollY * SECTION_SPEED).toFixed(2)}px, 0)`;

    ctx!.setTransform(1, 0, 0, 1, 0, 0);
    ctx!.clearRect(0, 0, canvas.width, canvas.height);
    ctx!.setTransform(dpr, 0, 0, dpr, 0, 0);

    const isFinished = elapsed >= totalDuration;

    if (isFinished) {
      const fullPath = new Path2D();
      for (let i = 0; i < count; i++) {
        const base = i * STRIDE;
        const px = circles[base];
        const py = circles[base + 1];
        const maxRadius = circles[base + 2];
        const netParallax = circles[base + 4];

        const drawY = py - currentScrollY * netParallax;
        if (drawY + maxRadius < -200 || drawY - maxRadius > H + 200) continue;

        fullPath.moveTo(px + maxRadius, drawY);
        fullPath.arc(px, drawY, Math.max(0.25, maxRadius), 0, Math.PI * 2);
      }
      ctx!.globalAlpha = 1;
      ctx!.fillStyle = `rgb(${DOT_COLOR})`;
      ctx!.fill(fullPath);
      return;
    }

    resetBuckets();

    for (let i = 0; i < count; i++) {
      const base = i * STRIDE;
      const px = circles[base];
      const py = circles[base + 1];
      const size = circles[base + 2];
      const delay = circles[base + 3];
      const parallaxFactor = circles[base + 4];

      const rawProgress = (elapsed - delay) / FADE_DURATION;
      if (rawProgress <= 0) continue;

      const progress = rawProgress >= 1 ? 1 : rawProgress;
      const radius = Math.max(0.25, size * progress);
      const drawY = py - currentScrollY * parallaxFactor;

      if (drawY + radius < -200 || drawY - radius > H + 200) continue;

      const stepIdx = Math.min(ALPHA_STEPS, Math.round(progress * ALPHA_STEPS));
      const path = getBucket(stepIdx);
      path.moveTo(px + radius, drawY);
      path.arc(px, drawY, radius, 0, Math.PI * 2);
    }

    ctx!.fillStyle = `rgb(${DOT_COLOR})`;
    for (let k = 1; k <= ALPHA_STEPS; k++) {
      const path = buckets[k];
      if (!path) continue;
      ctx!.globalAlpha = k / ALPHA_STEPS;
      ctx!.fill(path);
    }
    ctx!.globalAlpha = 1;
  }

  function step(ts: number) {
    rafId = null
    if (start === null) start = ts;
    const elapsed = (ts - start) / 1000;
    renderFrame(elapsed, scrollY);

    if (elapsed < totalDuration) {
      rafId = requestAnimationFrame(step);
    }
  }

  function scheduleRender() {
    if (rafId === null) {
      rafId = requestAnimationFrame(step);
    }
  }
  
  window.addEventListener(
    "scroll",
    () => {
      scrollY = window.scrollY || window.pageYOffset || 0;
      scheduleRender();
    },
    { passive: true }
  );

  scheduleRender();
}

window.addEventListener("DOMContentLoaded", () => {
  requestAnimationFrame(() => setTimeout(initBG, 500));
});

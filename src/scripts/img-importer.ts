const BASE_COLS = 24;
const PROXIMITY_RATIO = 0.16;
const PULL_STRENGTH = 0.22;

type CanvasItem = {
  container: HTMLElement;
  canvas: HTMLCanvasElement;
  ctx: CanvasRenderingContext2D;
  img: HTMLImageElement;
  natWidth: number;
  natHeight: number;
  cols: number;
  rows: number;
  cssWidth: number;
  cssHeight: number;
  rect: DOMRect;
  needsDraw: boolean;
};

const items: CanvasItem[] = [];
let mouseX = -Infinity;
let mouseY = -Infinity;
let rafId: number | null = null;

function loadImage(url: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onerror = (err) => reject(err);
    img.src = url;
    img.onload = () => resolve(img);
  });
}

function getFixedGridCounts(natWidth: number, natHeight: number, baseCols = BASE_COLS) {
  const ratio = natWidth / natHeight;
  const cols = Math.max(1, baseCols);
  const rows = Math.max(1, Math.round(cols / ratio));
  return { cols, rows };
}

function setupCanvasSize(item: CanvasItem) {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const rect = item.container.getBoundingClientRect();
  const cssWidth = Math.max(1, rect.width);
  const cssHeight = Math.max(1, rect.height);

  const { cols, rows } = getFixedGridCounts(item.natWidth, item.natHeight);

  item.rect = rect;
  item.cssWidth = cssWidth;
  item.cssHeight = cssHeight;
  item.cols = cols;
  item.rows = rows;

  item.canvas.width = Math.round(cssWidth * dpr);
  item.canvas.height = Math.round(cssHeight * dpr);
  item.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  item.needsDraw = true;
}

function isCursorNearItem(item: CanvasItem, margin: number): boolean {
  if (!Number.isFinite(mouseX) || !Number.isFinite(mouseY)) return false;
  const r = item.rect;
  return (
    mouseX >= r.left - margin &&
    mouseX <= r.right + margin &&
    mouseY >= r.top - margin &&
    mouseY <= r.bottom + margin
  );
}

function drawGridLayer(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  natWidth: number,
  natHeight: number,
  cssWidth: number,
  cssHeight: number,
  cols: number,
  rows: number,
  localMouseX: number,
  localMouseY: number,
  radius: number,
  pullStrength: number,
  scaleAmount: number,
  radiusSpeedMultiplier: number,
  clearOrigin: boolean
) {
  const cellW = cssWidth / cols;
  const cellH = cssHeight / rows;
  const srcW = natWidth / cols;
  const srcH = natHeight / rows;

  for (let row = 0; row < rows; row++) {
    for (let col = 0; col < cols; col++) {
      const baseX = col * cellW;
      const baseY = row * cellH;
      const cx = baseX + cellW / 2;
      const cy = baseY + cellH / 2;

      const dx = localMouseX - cx;
      const dy = localMouseY - cy;

      let factor = 0;
      if (Math.abs(dx) < radius && Math.abs(dy) < radius) {
        const dist = Math.hypot(dx, dy);
        if (dist < radius) {
          const t = 1 - dist / radius;
          factor = t * t * (3 - 2 * t);
        }
      }

      if (factor <= 0.0001) {
        continue;
      }

      if (clearOrigin) {
        ctx.clearRect(baseX, baseY, cellW, cellH);
      }

      const scale = Math.max(0.15, 1 - factor * scaleAmount);
      const moveX = dx * (factor * 2) * pullStrength;
      const moveY = dy * (factor * 2) * pullStrength;

      const drawW = cellW * scale;
      const drawH = cellH * scale;
      const drawX = cx + moveX - drawW / 2;
      const drawY = cy + moveY - drawH / 2;

      const radiusPercent = Math.min(50, factor * radiusSpeedMultiplier * 50);
      const cornerRadius = (Math.min(drawW, drawH) * radiusPercent) / 100;

      ctx.save();
      ctx.beginPath();
      ctx.roundRect(drawX, drawY, drawW, drawH, Math.max(0, cornerRadius));
      ctx.clip();

      ctx.drawImage(
        img,
        col * srcW,
        row * srcH,
        srcW,
        srcH,
        drawX,
        drawY,
        drawW,
        drawH
      );
      ctx.restore();
    }
  }
}

function drawItem(item: CanvasItem) {
  const { ctx, img, natWidth, natHeight, cols, rows, cssWidth, cssHeight, rect } = item;

  ctx.clearRect(0, 0, cssWidth, cssHeight);

  ctx.drawImage(img, 0, 0, cssWidth, cssHeight);

  const localMouseX = mouseX - rect.left;
  const localMouseY = mouseY - rect.top;

  const effectiveRadius = item.cssWidth * PROXIMITY_RATIO;
  const underRadius = effectiveRadius * 1.8;
  const maxRadius = Math.max(effectiveRadius, underRadius);
  const margin = maxRadius + item.cssWidth * 0.05;

  const cursorOutside =
    localMouseX < -margin ||
    localMouseX > cssWidth + margin ||
    localMouseY < -margin ||
    localMouseY > cssHeight + margin;

  if (cursorOutside) {
    return;
  }

  const underGrid = getFixedGridCounts(natWidth, natHeight, BASE_COLS * 1.5);
  drawGridLayer(
    ctx,
    img,
    natWidth,
    natHeight,
    cssWidth,
    cssHeight,
    cols,
    rows,
    localMouseX,
    localMouseY,
    effectiveRadius,
    PULL_STRENGTH,
    0.8,
    3,
    true
  );

  drawGridLayer(
    ctx,
    img,
    natWidth,
    natHeight,
    cssWidth,
    cssHeight,
    underGrid.cols,
    underGrid.rows,
    localMouseX,
    localMouseY,
    underRadius,
    PULL_STRENGTH * 0.4,
    0.75,
    4.5,
    false
  );
}

function renderFrame() {
  rafId = null;

  for (const item of items) {
    const maxRadius = item.cssWidth * PROXIMITY_RATIO * 1.4;
    const margin = maxRadius + item.cssWidth * 0.05;
    const near = isCursorNearItem(item, margin);
    if (near || item.needsDraw) {
      drawItem(item);
      item.needsDraw = near;
    }
  }
}

function scheduleRender() {
  if (rafId === null) {
    rafId = requestAnimationFrame(renderFrame);
  }
}

function refreshRects() {
  for (const item of items) {
    item.rect = item.container.getBoundingClientRect();
  }
}

function bindEvents() {
  document.addEventListener("mousemove", (e) => {
    mouseX = e.clientX;
    mouseY = e.clientY;
    scheduleRender();
  });

  document.addEventListener("mouseleave", () => {
    mouseX = -Infinity;
    mouseY = -Infinity;
    for (const item of items) item.needsDraw = true;
    scheduleRender();
  });

  window.addEventListener("scroll", () => {
    refreshRects();
    scheduleRender();
  }, { passive: true });

  window.addEventListener("resize", () => {
    for (const item of items) setupCanvasSize(item);
    scheduleRender();
  });
}

async function initCanvasEffects() {
  items.length = 0;
  const elements = document.querySelectorAll<HTMLElement>("[src-with-effect]");

  for (const container of elements) {
    const url = container.getAttribute("src-with-effect")?.trim();
    if (!url) continue;

    try {
      const img = await loadImage(url);
      const natWidth = img.naturalWidth;
      const natHeight = img.naturalHeight;

      container.style.aspectRatio = `${natWidth} / ${natHeight}`;

      const canvas = document.createElement("canvas");
      canvas.style.display = "block";
      canvas.style.width = "100%";
      canvas.style.height = "100%";

      const ctx = canvas.getContext("2d");
      if (!ctx) continue;

      container.replaceChildren(canvas);

      const item: CanvasItem = {
        container,
        canvas,
        ctx,
        img,
        natWidth,
        natHeight,
        cols: 1,
        rows: 1,
        cssWidth: 1,
        cssHeight: 1,
        rect: container.getBoundingClientRect(),
        needsDraw: true,
      };

      setupCanvasSize(item);
      items.push(item);

      const computedPos = getComputedStyle(container).position;
      if (computedPos === "static") {
        container.style.position = "relative";
      }
      
      const bgImg = document.createElement("img");
      bgImg.src = url;
      bgImg.alt = container.getAttribute("alt") || "";
      bgImg.decoding = "async";
      bgImg.style.cssText =
        "display:block;width:100%;height:100%;object-fit:cover;pointer-events:none;user-select:none;";
      
      canvas.style.cssText =
        "position:absolute;inset:0;width:100%;height:100%;pointer-events:none;display:block;";
      
      container.replaceChildren(bgImg, canvas);
    } catch (err) {
      console.error(`Error cargando imagen en [src-with-effect="${url}"]`, err);
    }
  }

  scheduleRender();
}

bindEvents();
initCanvasEffects();

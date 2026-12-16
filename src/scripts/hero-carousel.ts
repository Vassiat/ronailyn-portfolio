function initHeroCarousel() {
  const container = document.getElementById("img-container");
  if (!container) return;

  const AUTO_INTERVAL_MS = 4000;
  let autoTimer: number | undefined;
  const hoveredTargets = new Set<HTMLElement>();
  
  function clearAutoTimer() {
    if (autoTimer !== undefined) {
      window.clearTimeout(autoTimer);
      autoTimer = undefined;
    }
  }
  
  function scheduleAutoAdvance() {
    clearAutoTimer();
    if (hoveredTargets.size > 0) return;
  
    autoTimer = window.setTimeout(() => {
      autoTimer = undefined;
      if (hoveredTargets.size > 0) return;
      if (isAnimating) {
        scheduleAutoAdvance();
        return;
      }
      goToSlide(currentIndex + 1, "next");
    }, AUTO_INTERVAL_MS);
  }
  
  function bindHoverReset(el: HTMLElement | null) {
    if (!el) return;
  
    el.addEventListener("pointerenter", () => {
      hoveredTargets.add(el);
      clearAutoTimer();
    });
  
    el.addEventListener("pointerleave", () => {
      hoveredTargets.delete(el);
      if (hoveredTargets.size === 0) {
        scheduleAutoAdvance();
      }
    });
  }

  const slides = Array.from(container.children) as HTMLElement[];
  if (slides.length <= 1) return;

  const prevBtn = document.getElementById("prev-slide") as HTMLButtonElement | null;
  const nextBtn = document.getElementById("next-slide") as HTMLButtonElement | null;

  let currentIndex = 0;
  let isAnimating = false;
  let exitTimer: number | undefined;
  let finishTimer: number | undefined;
  
  const DURATION_MS = 1000;
  const EXIT_DURATION_MS = Math.round(DURATION_MS * 0.65);
  const EASE = "cubic-bezier(0.22, 1, 0.36, 1)";
  
  const FULL_POLY = "polygon(0% 0%, 100% 0%, 100% 100%, 0% 100%)";
  const CORNER_TL = "polygon(0% 0%, 0% 0%, 0% 0%, 0% 0%)";
  const CORNER_TR = "polygon(100% 0%, 100% 0%, 100% 0%, 100% 0%)";
  const EXIT_BR = "polygon(100% 100%, 100% 100%, 100% 100%, 100% 100%)";
  const EXIT_BL = "polygon(0% 100%, 0% 100%, 0% 100%, 0% 100%)";
  
  function setButtonsDisabled(disabled: boolean) {
    if (typeof prevBtn !== "undefined" && prevBtn) prevBtn.disabled = disabled;
    if (typeof nextBtn !== "undefined" && nextBtn) nextBtn.disabled = disabled;
  }
  
  slides.forEach((slide, idx) => {
    slide.style.willChange = "clip-path";
    if (idx === 0) {
      slide.style.zIndex = "2";
      slide.style.clipPath = FULL_POLY;
      slide.style.pointerEvents = "auto";
    } else {
      slide.style.zIndex = "1";
      slide.style.clipPath = CORNER_TL;
      slide.style.pointerEvents = "none";
    }
  });
  
  function goToSlide(nextIndex: number, direction: "next" | "prev") {
    if (isAnimating) return;
    const targetIndex = (nextIndex + slides.length) % slides.length;
    if (targetIndex === currentIndex) return;
  
    window.clearTimeout(exitTimer);
    window.clearTimeout(finishTimer);
    isAnimating = true;
    setButtonsDisabled(true);
  
    const outgoing = slides[currentIndex];
    const incoming = slides[targetIndex];
    const startPoly = direction === "next" ? CORNER_TL : CORNER_TR;
    const exitPoly = direction === "next" ? EXIT_BR : EXIT_BL;
  
    outgoing.style.pointerEvents = "none";
    incoming.style.pointerEvents = "none";
  
    incoming.style.transition = "none";
    incoming.style.zIndex = "3";
    incoming.style.clipPath = startPoly;
  
    outgoing.style.zIndex = "2";
    outgoing.style.transition = `clip-path ${EXIT_DURATION_MS}ms ${EASE}`;
    outgoing.style.clipPath = exitPoly;
  
    void incoming.offsetWidth;
  
    incoming.style.transition = `clip-path ${DURATION_MS}ms ${EASE}`;
    incoming.style.clipPath = FULL_POLY;
  
    exitTimer = window.setTimeout(() => {
      outgoing.style.zIndex = "1";
    }, EXIT_DURATION_MS);
  
    finishTimer = window.setTimeout(() => {
      slides.forEach((slide, idx) => {
        const isActive = idx === targetIndex;
        slide.style.pointerEvents = isActive ? "auto" : "none";
        slide.style.zIndex = isActive ? "2" : "1";
  
        if (!isActive) {
          slide.style.transition = "none";
          slide.style.clipPath = direction === "next" ? CORNER_TL : CORNER_TR;
          void slide.offsetWidth;
          slide.style.transition = `clip-path ${DURATION_MS}ms ${EASE}`;
        }
      });
  
      if (typeof refreshRects === "function") {
        refreshRects();
      }

      currentIndex = targetIndex;
      isAnimating = false;
      setButtonsDisabled(false);
      scheduleAutoAdvance();
    }, DURATION_MS);
  }

  bindHoverReset(container);
  bindHoverReset(prevBtn);
  bindHoverReset(nextBtn);

  prevBtn?.addEventListener("click", () => {
    clearAutoTimer();
    goToSlide(currentIndex - 1, "prev");
  });

  nextBtn?.addEventListener("click", () => {
    clearAutoTimer();
    goToSlide(currentIndex + 1, "next");
  });
  scheduleAutoAdvance();
}

initHeroCarousel();

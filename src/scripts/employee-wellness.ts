document.addEventListener('DOMContentLoaded', (): void => {
  const section = document.querySelector<HTMLElement>('.employee-wellness');
  const splideEl = document.querySelector<HTMLElement>('.employee-wellness__splide');

  if (!section || !splideEl) return;

  const SPEED = 1000;
  section.style.setProperty('--overlay-duration', `${SPEED}ms`);

  const splide = new Splide(splideEl, {
    type: 'loop',
    perPage: 1,
    perMove: 1,
    arrows: true,
    pagination: true,
    speed: SPEED,
    easing: 'linear',
    drag: true,
    swipe: true,
    flickPower: 300,
    flickMaxPages: 1,
  });

  // -------------------------
  // COUNTER (RUN ON IS-ACTIVE)
  // -------------------------
  const DURATION = 1200;

  const animateCounters = (activeSlideEl: HTMLElement | null): void => {
    if (!activeSlideEl) return;

    const counters = activeSlideEl.querySelectorAll<HTMLElement>('.wellness-stats__value');

    counters.forEach((counter) => {
      const raw = (counter.textContent || '').trim();

      // Extract prefix + number + suffix from current text
      // e.g. "+45k" => prefix "+", num "45", suffix "k"
      // e.g. "78%"  => prefix "",  num "78", suffix "%"
      const m = raw.match(/^(.*?)(-?\d[\d,\.]*)(.*?)$/);
      const prefix = m ? m[1] : '';
      const suffix = m ? m[3] : '';

      const target = parseInt(counter.dataset.value || '', 10);
      if (!Number.isFinite(target) || target <= 0) return;

      // cancel previous animation (if any)
      const prevRaf = (counter as any)._raf as number | undefined;
      if (prevRaf) cancelAnimationFrame(prevRaf);

      const start = performance.now();
      counter.textContent = `${prefix}0${suffix}`;

      const tick = (now: number) => {
        const t = Math.min(1, (now - start) / DURATION);
        const current = Math.floor(target * t);

        counter.textContent = `${prefix}${current}${suffix}`;

        if (t < 1) {
          (counter as any)._raf = requestAnimationFrame(tick);
        } else {
          counter.textContent = `${prefix}${target}${suffix}`;
        }
      };

      (counter as any)._raf = requestAnimationFrame(tick);
    });
  };

  splide.mount();

  // run once for initial active slide
  animateCounters(splideEl.querySelector<HTMLElement>('.splide__slide.is-active'));

  // run every time slide becomes active (after move completes)
  splide.on('moved', () => {
    animateCounters(splideEl.querySelector<HTMLElement>('.splide__slide.is-active'));
  });

  // -------------------------
  // YOUR EXISTING OVERLAY CODE
  // -------------------------
  const getDirection = (prev: number, next: number): 'next' | 'prev' => {
    const total = splide.length;
    if (prev === total - 1 && next === 0) return 'next';
    if (prev === 0 && next === total - 1) return 'prev';
    return next > prev ? 'next' : 'prev';
  };

  splide.on('move', (newIndex: number, prevIndex: number): void => {
    const direction = getDirection(prevIndex, newIndex);

    section.className = section.className
      .replace(/\boverlay-(next|prev)\b/g, '')
      .replace(/\bis-overlay-moving\b/g, '')
      .replace(/\boverlay-reset\b/g, '');

    section.classList.add(`overlay-${direction}`, 'overlay-reset');

    requestAnimationFrame(() => {
      section.classList.add('is-overlay-moving');
      section.classList.remove('overlay-reset');
    });
  });

  splide.on('moved', (): void => {
    section.classList.remove('is-overlay-moving');
  });
});

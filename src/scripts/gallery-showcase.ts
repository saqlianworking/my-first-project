(function (): void {
  const SLIDER_SELECTOR = '[js-gallery-showcase-slider]';
  const SECTION_SELECTOR = '[data-gallery-showcase-section]';

  function setupSlide(slideEl: HTMLElement | null): void {
    if (!slideEl) return;

    slideEl.querySelectorAll<HTMLElement>('[data-animate]').forEach((el) => {
      const delay = parseFloat(el.dataset.delay || '0');
      const dur = parseFloat(el.dataset.duration || '0.8');

      el.style.setProperty('--delay', `${delay}s`);
      el.style.setProperty('--dur', `${dur}s`);
    });
  }

  function freezeOut(slideEl: HTMLElement | null): void {
    if (!slideEl) return;

    slideEl.querySelectorAll<HTMLElement>('[data-animate]').forEach((el) => {
      el.style.transitionDuration = '0s';
    });

    // force reflow
    void slideEl.offsetWidth;

    slideEl.querySelectorAll<HTMLElement>('[data-animate]').forEach((el) => {
      const dur = parseFloat(el.dataset.duration || '0.8');
      el.style.transitionDuration = `${dur}s`;
    });
  }

  // ✅ Small helper: section viewport me hai ya nahi
  function isInViewport(el: HTMLElement, thresholdPx = 80): boolean {
    const rect = el.getBoundingClientRect();
    const vh = window.innerHeight || document.documentElement.clientHeight;

    // Element ka top viewport ke neeche aate hi (with threshold) true
    return rect.top < vh - thresholdPx && rect.bottom > 0 + thresholdPx;
  }

  // ✅ Ensure Splide available (preview me kabhi kabhi late load hoti hai)
  function mountSplide(root: HTMLElement | Document): void {
    // If Splide isn't ready yet, silently skip (observer/fallback will retry)
    if (typeof (window as any).Splide === 'undefined') return;

    const sliders = root.querySelectorAll<HTMLElement>(SLIDER_SELECTOR);

    sliders.forEach((slider) => {
      const sliderWithInstance = slider as HTMLElement & {
        _splideInstance?: Splide;
      };

      if (sliderWithInstance._splideInstance) return;

      const splide = new Splide(slider, {
        type: 'fade',
        perPage: 1,
        speed: 2000,
        pagination: true,
        arrows: false,
        loop: true,
        rewind: true,
      });

      splide.on('mounted', () => {
        slider.querySelectorAll<HTMLElement>('.splide__slide').forEach(setupSlide);

        const active = slider.querySelector<HTMLElement>('.splide__slide.is-active');
        setupSlide(active);
      });

      splide.on('active', (Slide: any) => {
        setupSlide(Slide.slide as HTMLElement);
      });

      splide.on('inactive', (Slide: any) => {
        freezeOut(Slide.slide as HTMLElement);
      });

      splide.mount();
      sliderWithInstance._splideInstance = splide;
    });
  }

  /**
   * ✅ Reliable observe:
   * - Customizer: direct mount
   * - Preview: mount only when section enters viewport
   * - Fallback: manual in-view check (in case IO doesn't fire)
   * - Retry: if Splide not loaded yet
   */
  function observeSections(): void {
    const sections = document.querySelectorAll<HTMLElement>(SECTION_SELECTOR);

    sections.forEach((section) => {
      // ✅ prevent duplicate setup
      const sectionState = section as HTMLElement & {
        _galleryObserver?: IntersectionObserver;
        _galleryMounted?: boolean;
        _galleryRetryRaf?: number;
      };

      // Already mounted? do nothing
      if (sectionState._galleryMounted) return;

      // ✅ Shopify theme editor/customizer
      if ((window as any).Shopify?.designMode) {
        // try mount now, if Splide not ready then retry few frames
        const tryMount = (attemptsLeft: number) => {
          mountSplide(section);
          // if mounted, mark done
          const anySlider = section.querySelector<HTMLElement>(SLIDER_SELECTOR) as any;
          if (anySlider && anySlider._splideInstance) {
            sectionState._galleryMounted = true;
            return;
          }
          if (attemptsLeft <= 0) return;
          sectionState._galleryRetryRaf = requestAnimationFrame(() => tryMount(attemptsLeft - 1));
        };
        tryMount(30);
        return;
      }

      // ✅ Preview mode

      // If already in viewport on load, mount immediately (common preview fix)
      if (isInViewport(section)) {
        // retry if Splide not ready yet
        const tryMount = (attemptsLeft: number) => {
          // only mount when actually in viewport
          if (!isInViewport(section)) return;

          mountSplide(section);

          const anySlider = section.querySelector<HTMLElement>(SLIDER_SELECTOR) as any;
          if (anySlider && anySlider._splideInstance) {
            sectionState._galleryMounted = true;
            return;
          }

          if (attemptsLeft <= 0) return;
          sectionState._galleryRetryRaf = requestAnimationFrame(() => tryMount(attemptsLeft - 1));
        };
        tryMount(30);
        return;
      }

      // Prevent duplicate observers
      if (sectionState._galleryObserver) return;

      const observer = new IntersectionObserver(
        (entries) => {
          entries.forEach((entry) => {
            if (!entry.isIntersecting) return;
            if (sectionState._galleryMounted) return;

            // retry until Splide is ready (max few frames)
            const tryMount = (attemptsLeft: number) => {
              // still in view?
              if (!isInViewport(section, 10)) return;

              mountSplide(section);

              const anySlider = section.querySelector<HTMLElement>(SLIDER_SELECTOR) as any;
              if (anySlider && anySlider._splideInstance) {
                sectionState._galleryMounted = true;
                observer.disconnect();
                sectionState._galleryObserver = undefined;
                return;
              }

              if (attemptsLeft <= 0) return;
              sectionState._galleryRetryRaf = requestAnimationFrame(() => tryMount(attemptsLeft - 1));
            };

            tryMount(30);
          });
        },
        {
          // ✅ a bit easier to trigger than 0.3 (preview me reliable)
          threshold: 0.15,
        }
      );

      sectionState._galleryObserver = observer;
      observer.observe(section);
    });
  }

  document.addEventListener('DOMContentLoaded', () => {
    observeSections();
  });

  document.addEventListener('shopify:section:load', () => {
    observeSections();
  });

  document.addEventListener('shopify:section:unload', (e: Event) => {
    const target = e.target as HTMLElement;

    // cleanup observer if present
    const targetWithObserver = target as HTMLElement & {
      _galleryObserver?: IntersectionObserver;
      _galleryRetryRaf?: number;
      _galleryMounted?: boolean;
    };

    if (targetWithObserver._galleryObserver) {
      targetWithObserver._galleryObserver.disconnect();
      targetWithObserver._galleryObserver = undefined;
    }

    if (targetWithObserver._galleryRetryRaf) {
      cancelAnimationFrame(targetWithObserver._galleryRetryRaf);
      targetWithObserver._galleryRetryRaf = undefined;
    }

    targetWithObserver._galleryMounted = undefined;

    target.querySelectorAll<HTMLElement>(SLIDER_SELECTOR).forEach((slider) => {
      const sliderWithInstance = slider as HTMLElement & {
        _splideInstance?: Splide;
      };

      if (sliderWithInstance._splideInstance) {
        sliderWithInstance._splideInstance.destroy(true);
        sliderWithInstance._splideInstance = undefined;
      }
    });
  });
})();

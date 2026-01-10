(function (): void {
  /**
   * Initialize featured slider with Splide carousel and animation effects
   * Handles IntersectionObserver for animation triggers and slide transitions
   */

  function initFeaturedSliders(root: Document | HTMLElement): void {
    const featuredSections =
      document.querySelectorAll<HTMLElement>('.featured-slider');

    // IntersectionObserver for animation triggers
    if (featuredSections.length && 'IntersectionObserver' in window) {
      const win = window as Window & {
        __featuredSliderInViewObserver?: IntersectionObserver;
      };

      if (!win.__featuredSliderInViewObserver) {
        win.__featuredSliderInViewObserver = new IntersectionObserver(
          (entries: IntersectionObserverEntry[]) => {
            entries.forEach((entry) => {
              const target = entry.target as HTMLElement;

              if (entry.isIntersecting) {
                target.classList.add('is-inview');
              } else {
                target.classList.remove('is-inview');
              }
            });
          },
          { threshold: 0.25 } // Trigger when 25% visible
        );
      }

      featuredSections.forEach((sectionEl) => {
        if (sectionEl.dataset.inviewObserved === '1') return;

        sectionEl.dataset.inviewObserved = '1';
        win.__featuredSliderInViewObserver!.observe(sectionEl);
      });
    } else if (featuredSections.length) {
      // Fallback: immediately show animations if IntersectionObserver not supported
      featuredSections.forEach((sectionEl) =>
        sectionEl.classList.add('is-inview')
      );
    }

    // Initialize Splide carousel for each slider
    document
      .querySelectorAll<HTMLElement>('.featured-slider [js-featured-slider]')
      .forEach((sliderEl, sliderIndex) => {
        if (sliderEl.dataset.splideInit === '1') return;
        sliderEl.dataset.splideInit = '1';

        const splide = new Splide(sliderEl, {
          type: 'loop',
          perPage: 1,
          gap: 48,
          arrows: true,
          pagination: true,
          speed: 800,
          classes: {
            pagination: `splide__pagination custom-pagination pagination-${sliderIndex}`,
            page: 'splide__pagination__page custom-page featured-slider__section-text',
          },
          breakpoints: {
            1260: { gap: 32 },
            720: { gap: 12 },
          },
        });

        /**
         * Reset all animations on a slide
         */
        function resetAnimation(slideEl: HTMLElement | null): void {
          if (!slideEl || slideEl.classList.contains('is-clone')) return;

          slideEl
            .querySelectorAll<HTMLElement>('[data-animate]')
            .forEach((el) => {
              el.classList.remove('is-animated', 'animated');
              el.style.transitionDelay = '0s';
            });
        }

        /**
         * Trigger animations on a slide with staggered delays
         */
        function animateSlide(slideEl: HTMLElement | null): void {
          if (!slideEl || slideEl.classList.contains('is-clone')) return;

          slideEl
            .querySelectorAll<HTMLElement>('[data-animate]')
            .forEach((el) => {
              const delay: string = el.dataset.delay || '0';
              el.style.transitionDelay = `${delay}s`;
              el.classList.add('is-animated', 'animated');
            });
        }

        /**
         * Update pagination bullets with custom numbering format
         */
        function updatePaginationNumbers(): void {
          sliderEl
            .querySelectorAll<HTMLElement>('.custom-page')
            .forEach((bullet, i) => {
              bullet.innerHTML = `| | | | ${i + 1} | | | |`;
              bullet.setAttribute(
                'aria-label',
                `Go to slide ${i + 1}`
              );
            });
        }

        // Splide event handlers
        splide.on('mounted', () => {
          const active =
            sliderEl.querySelector<HTMLElement>(
              '.splide__slide.is-active:not(.is-clone)'
            );

          if (active) animateSlide(active);
          updatePaginationNumbers();
        });

        splide.on('move', (_: number, oldIndex: number) => {
          const oldSlide = splide.Components.Slides.getAt(oldIndex);
          if (oldSlide) resetAnimation(oldSlide.slide as HTMLElement);
        });

        splide.on('active', (slide: any) =>
          animateSlide(slide.slide as HTMLElement)
        );

        splide.on(
          'pagination:mounted resized updated',
          updatePaginationNumbers
        );

        splide.mount();
      });
  }

  // Initialize on DOM ready
  document.addEventListener('DOMContentLoaded', () => {
    initFeaturedSliders(document);
  });

  // Re-initialize when section is loaded in theme editor
  document.addEventListener('shopify:section:load', (e: Event) => {
    initFeaturedSliders(e.target as HTMLElement);
  });
})();

(() => {
  type SplideInstance = any; // Splide types usually global hoti hain theme me

  function initCollectionListSliders(): void {

    /* =======================
       DESKTOP SLIDER
    ======================= */
    const desktopSlider = document.querySelector<HTMLElement>(
      '[js-collection-list-slider-desktop]'
    );

    if (desktopSlider) {
      const desktopEnabled =
        desktopSlider.dataset.desktopEnabled === 'true';

      const grid = desktopSlider.querySelector<HTMLElement>(
        '.collection-list__grid'
      );

      if (desktopEnabled && grid && typeof (window as any).Splide !== 'undefined') {

        const desktopCols =
          parseInt(
            getComputedStyle(grid).getPropertyValue(
              '--collection-list-columns-on-desktop'
            )
          ) || 5;

        /* Destroy previous instance */
        const sliderWithInstance = desktopSlider as HTMLElement & {
          __splideInstance?: SplideInstance;
        };

        if (sliderWithInstance.__splideInstance) {
          sliderWithInstance.__splideInstance.destroy(true);
          sliderWithInstance.__splideInstance = undefined;
        }

        const splideDesktop = new (window as any).Splide(desktopSlider, {
          gap: '18px',
          perPage: desktopCols,
          arrows: false,
          pagination: false,
          breakpoints: {
            767: { perPage: 1 },
          },
        });

        splideDesktop.mount();
        splideDesktop.refresh();
        splideDesktop.go(0);

        sliderWithInstance.__splideInstance = splideDesktop;

        /* =======================
           CUSTOM ARROWS
        ======================= */
        const arrowContainer =
          desktopSlider
            .closest('.collection-list__wrapper')
            ?.querySelector<HTMLElement>('.collection-list__slider-arrow');

        if (
          arrowContainer &&
          !arrowContainer.classList.contains('arrows-added')
        ) {
          arrowContainer.classList.add('arrows-added');

          const createArrow = (dir: 'prev' | 'next'): HTMLButtonElement => {
            const btn = document.createElement('button');
            btn.className = `splide__arrow splide__arrow--${dir}`;
            btn.setAttribute(
              'aria-label',
              dir === 'prev' ? 'Previous slide' : 'Next slide'
            );

            btn.innerHTML = `
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor">
                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2"
                  d="${dir === 'prev'
                    ? 'M14 6L8 12L14 18'
                    : 'M10 6L16 12L10 18'}"/>
              </svg>
            `;
            return btn;
          };

          const prevBtn = createArrow('prev');
          const nextBtn = createArrow('next');

          arrowContainer.append(prevBtn, nextBtn);

          prevBtn.addEventListener('click', () => splideDesktop.go('<'));
          nextBtn.addEventListener('click', () => splideDesktop.go('>'));

          const updateArrows = (): void => {
            const isStart = splideDesktop.index === 0;
            const isEnd =
              splideDesktop.index >=
              splideDesktop.length - splideDesktop.options.perPage;

            prevBtn.disabled = isStart;
            nextBtn.disabled = isEnd;

            prevBtn.classList.toggle('disabled', isStart);
            nextBtn.classList.toggle('disabled', isEnd);

            prevBtn.setAttribute('aria-disabled', String(isStart));
            nextBtn.setAttribute('aria-disabled', String(isEnd));
          };

          splideDesktop.on('mounted move', updateArrows);
          updateArrows();
        }
      }
    }

    /* =======================
       MOBILE SLIDER
    ======================= */
    const mobileSlider = document.querySelector<HTMLElement>(
      '[js-collection-list-slider-mobile]'
    );

    if (mobileSlider) {
      const grid = mobileSlider.querySelector<HTMLElement>(
        '.collection-list__grid'
      );

      if (grid && typeof (window as any).Splide !== 'undefined') {

        const mobileCols = grid.classList.contains('mobile-column-2') ? 2 : 1;

        const sliderWithInstance = mobileSlider as HTMLElement & {
          __splideInstance?: SplideInstance;
        };

        if (sliderWithInstance.__splideInstance) {
          sliderWithInstance.__splideInstance.destroy(true);
          sliderWithInstance.__splideInstance = undefined;
        }

        const splideMobile = new (window as any).Splide(mobileSlider, {
          gap: '12px',
          perPage: mobileCols,
          arrows: false,
          pagination: false,
        });

        splideMobile.mount();
        splideMobile.refresh();
        splideMobile.go(0);

        sliderWithInstance.__splideInstance = splideMobile;
      }
    }
  }

  /* =======================
     EVENTS
  ======================= */
  document.addEventListener('DOMContentLoaded', initCollectionListSliders);
  document.addEventListener('shopify:section:load', initCollectionListSliders);
  document.addEventListener('shopify:section:select', initCollectionListSliders);

})();

// ============================================================================
// Testimonial Carousel - Splide Initialization
// ============================================================================

export {}; // prevent empty default export

// ============================================================================
// Type Definitions
// ============================================================================

declare global {
  interface Window {
    Splide: any;
    TestimonialCarouselConfig?: {
      autoplay: boolean;
      pagination: boolean;
      arrows: boolean;
      autoplayMobile: boolean;
      paginationMobile: boolean;
      arrowsMobile: boolean;
    };
  }
}

interface SplideElement extends HTMLElement {
  splide?: {
    destroy: (completely?: boolean) => void;
  };
}

// ============================================================================
// Constants
// ============================================================================

const SELECTORS = {
  carousel: '[js-testimonial-splide]',
  pagination: '.splide__pagination',
} as const;

// ============================================================================
// Carousel Initialization
// ============================================================================

function initializeTestimonialCarousel(): void {
  const splideElement = document.querySelector<SplideElement>(SELECTORS.carousel);
  const config = window.TestimonialCarouselConfig;

  if (!splideElement || !config || typeof window.Splide === 'undefined') {
    return;
  }

  // Destroy existing instance
  if (splideElement.splide) {
    splideElement.splide.destroy(true);
  }

  // Remove old pagination
  const oldPagination = splideElement.querySelector(SELECTORS.pagination);
  if (oldPagination) {
    oldPagination.remove();
  }

  const splide = new window.Splide(splideElement, {
    type: 'loop',
    perPage: 1,
    speed: 800,
    easing: 'cubic-bezier(0.33, 1, 0.68, 1)',
    rewind: true,
    rewindSpeed: 1000,
    focus: 'center',
    interval: 8000,
    padding: '10%',
    autoplay: config.autoplay,
    pagination: config.pagination,
    arrows: config.arrows,
    breakpoints: {
      1920: {
        perPage: 1,
        padding: '20%',
      },
      1440: {
        perPage: 1,
        padding: '10%',
      },
      768: {
        perPage: 1,
        padding: '10%',
        autoplay: config.autoplayMobile,
        pagination: config.paginationMobile,
        arrows: config.arrowsMobile,
      },
    },
  });

  splide.on('mounted', () => {
    splideElement.style.visibility = 'visible';
  });

  splide.mount();
}

// ============================================================================
// Initialization
// ============================================================================

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', initializeTestimonialCarousel);
} else {
  initializeTestimonialCarousel();
}

document.addEventListener('shopify:section:load', initializeTestimonialCarousel);
document.addEventListener('shopify:section:select', initializeTestimonialCarousel);

// ============================================================================
// Testimonial Scroll Animation - Intersection Observer
// ============================================================================

interface AnimatedSection extends HTMLElement {}

// ============================================================================
// Constants
// ============================================================================

const ANIMATION_SELECTORS = {
  section: '.testimonial--animate',
  visibleClass: 'is-visible',
} as const;

// ============================================================================
// Animation Initialization
// ============================================================================

function initializeTestimonialScrollAnimation(): void {
  const sections: NodeListOf<AnimatedSection> =
    document.querySelectorAll(ANIMATION_SELECTORS.section);

  if (!sections.length) return;

  const observer: IntersectionObserver = new IntersectionObserver(
    (entries: IntersectionObserverEntry[]): void => {
      entries.forEach((entry: IntersectionObserverEntry): void => {
        if (entry.isIntersecting) {
          const target = entry.target as AnimatedSection;

          target.classList.add(ANIMATION_SELECTORS.visibleClass);
          observer.unobserve(target);
        }
      });
    },
    {
      threshold: 0.3,
    }
  );

  sections.forEach((section: AnimatedSection): void => {
    observer.observe(section);
  });
}

// ============================================================================
// Initialization (Shopify Safe)
// ============================================================================

if (document.readyState === 'loading') {
  document.addEventListener(
    'DOMContentLoaded',
    initializeTestimonialScrollAnimation
  );
} else {
  initializeTestimonialScrollAnimation();
}

document.addEventListener(
  'shopify:section:load',
  initializeTestimonialScrollAnimation
);

document.addEventListener(
  'shopify:section:select',
  initializeTestimonialScrollAnimation
);
// ============================================================================
// Grid Gallery - Splide Carousel Initialization
// ============================================================================

/**
 * Initializes Splide carousel for mobile gallery slideshow
 *
 * Features:
 * - Responsive slides per page (2 on tablet, 1 on mobile)
 * - Dynamic gap configuration
 * - Touch/drag support
 * - No arrows or pagination (swipe-only interface)
 */

// ============================================================================
// Type Definitions
// ============================================================================

declare global {
  interface Window {
    Splide: typeof Splide;
  }
}

// ============================================================================
// Constants
// ============================================================================

const SELECTORS = {
  carousel: '.grid-gallery__splide',
  gapAttribute: 'data-gap',
} as const;

const DEFAULT_CONFIG = {
  type: 'slide',
  speed: 1000,
  perPage: 2,
  perMove: 1,
  arrows: false,
  pagination: false,
  loop: false,
  drag: true,
  autoplay: false,
} as const;

// ============================================================================
// Carousel Initialization
// ============================================================================

/**
 * Initialize Splide carousel for mobile gallery
 */
function initializeGridGalleryCarousel(): void {
  const carouselElement = document.querySelector<HTMLElement>(SELECTORS.carousel);

  if (!carouselElement || typeof window.Splide === 'undefined') {
    return;
  }

  try {
    // Get gap from data attribute (set by Liquid template)
    const gap = carouselElement.getAttribute(SELECTORS.gapAttribute) || '16';

    const splide = new window.Splide(SELECTORS.carousel, {
      ...DEFAULT_CONFIG,
      gap: `${gap}px`,
      breakpoints: {
        768: {
          perPage: 2,
          perMove: 1,
          gap: `${gap}px`,
        },
        560: {
          perPage: 1,
          perMove: 1,
          gap: `${gap}px`,
        },
      },
    });

    splide.mount();
  } catch (error) {
    console.error('Failed to initialize grid gallery carousel:', error);
  }
}

// ============================================================================
// Initialization
// ============================================================================

// Run on DOM ready
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', initializeGridGalleryCarousel);
} else {
  initializeGridGalleryCarousel();
}

// ============================================================================
// Shop The Look - Splide Carousel Initialization
// ============================================================================

/**
 * Initializes Splide carousel for Shop The Look product slider
 *
 * Features:
 * - Single product display per slide
 * - Custom gap configuration
 * - No pagination dots
 * - Touch/drag support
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
  carousel: '.shop-the-look .splide',
} as const;

const DEFAULT_CONFIG = {
  pagination: false,
  gap: 36,
  perPage: 1,
  perMove: 1,
  arrows: true,
  drag: true,
  type: 'slide',
} as const;

// ============================================================================
// Carousel Initialization
// ============================================================================

/**
 * Initialize Splide carousel for Shop The Look section
 */
function initializeShopTheLookCarousel(): void {
  const carouselElement = document.querySelector<HTMLElement>(SELECTORS.carousel);

  if (!carouselElement || typeof window.Splide === 'undefined') {
    return;
  }

  try {
    const splide = new window.Splide(SELECTORS.carousel, DEFAULT_CONFIG);
    splide.mount();
  } catch (error) {
    console.error('Failed to initialize Shop The Look carousel:', error);
  }
}

// ============================================================================
// Initialization
// ============================================================================

// Run on DOM ready
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', initializeShopTheLookCarousel);
} else {
  initializeShopTheLookCarousel();
}

// ============================================================================
// Carousel Collection List - Splide Carousel Initialization
// ============================================================================

/**
 * Initializes Splide carousel for collection list with responsive breakpoints
 *
 * Features:
 * - Loop carousel mode
 * - Responsive slides per page
 * - Navigation arrows and pagination
 * - Customizable gap between slides
 * - Breakpoint-specific configurations
 */

// ============================================================================
// Type Definitions
// ============================================================================

interface CarouselOptions {
  perPage: number;
  perPageMobile: number;
}

declare global {
  interface Window {
    Splide: typeof Splide;
  }
}

// ============================================================================
// Constants
// ============================================================================

const DEFAULT_CONFIG = {
  type: 'loop',
  perMove: 1,
  gap: '24px',
  autoplay: false,
  pagination: true,
  arrows: true,
} as const;

// ============================================================================
// Carousel Initialization
// ============================================================================

/**
 * Initialize carousel collection list Splide slider
 */
function initializeCarouselCollectionList(
  elementId: string,
  options: CarouselOptions
): void {
  const carouselElement = document.getElementById(elementId);

  if (!carouselElement || typeof window.Splide === 'undefined') {
    console.warn(
      `Carousel element "${elementId}" not found or Splide not loaded`
    );
    return;
  }

  try {
    const splide = new window.Splide(`#${elementId}`, {
      ...DEFAULT_CONFIG,
      perPage: options.perPage,
      breakpoints: {
        1279: {
          perPage: options.perPage,
        },
        1024: {
          perPage: 4,
        },
        768: {
          perPage: options.perPageMobile,
        },
        350: {
          perPage: 1,
        },
      },
    });

    splide.mount();
  } catch (error) {
    console.error('Failed to initialize carousel collection list:', error);
  }
}

// ============================================================================
// Auto-initialization
// ============================================================================

// Export for manual initialization
export { initializeCarouselCollectionList };

// Auto-initialize on DOM ready if element exists
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', () => {
    // Will be initialized inline with section-specific options
  });
}

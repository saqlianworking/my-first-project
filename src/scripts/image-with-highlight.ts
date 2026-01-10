// ============================================================================
// Image with Highlight - Interactive Effects
// ============================================================================

/**
 * Implements scroll-based rotation, parallax effects, and Splide carousel
 * for the image-with-highlight section
 *
 * Features:
 * - Scroll-triggered rotation animation for stickers
 * - Parallax movement effect for decorative elements
 * - Splide carousel for mobile highlight blocks
 */

// ============================================================================
// Type Definitions
// ============================================================================

interface ParallaxElement extends HTMLElement {
  style: CSSStyleDeclaration;
}

declare global {
  interface Window {
    Splide: typeof Splide;
  }
}

// ============================================================================
// Constants
// ============================================================================

const SELECTORS = {
  scrollRotate: '.scrol_rotate',
  parallaxEffect: '.parallax-effect',
  splideCarousel: '[js-image-highlight-splide]',
} as const;

const PARALLAX_CONFIG = {
  baseTranslateY: -60,
  baseSpeed: 0.2,
  speedIncrement: 0.1,
  transitionDuration: '0.2s',
  transitionEasing: 'ease-out',
} as const;

const SCROLL_ROTATION_CONFIG = {
  speed: 0.5,
  transitionDuration: '2s',
  transitionEasing: 'linear',
} as const;

const CLASSES_TO_REMOVE = ['scroll_rotate', 'animate-spin', 'animate-move-xy'];

// ============================================================================
// Scroll Rotation Effect
// ============================================================================

/**
 * Initialize scroll-triggered rotation effect
 * Rotates elements based on scroll position
 */
function initializeScrollRotation(): void {
  const element = document.querySelector<HTMLElement>(SELECTORS.scrollRotate);

  if (!element) {
    return;
  }

  window.addEventListener('scroll', () => {
    const scrollY = window.scrollY;
    const rotation = scrollY * SCROLL_ROTATION_CONFIG.speed;

    element.style.transform = `rotate(${rotation}deg)`;
    element.style.transition = `transform ${SCROLL_ROTATION_CONFIG.transitionDuration} ${SCROLL_ROTATION_CONFIG.transitionEasing}`;
  });
}

// ============================================================================
// Parallax Effect
// ============================================================================

/**
 * Initialize parallax scroll effect
 * Creates depth illusion by moving elements at different speeds
 */
function initializeParallaxEffect(): void {
  const parallaxElements = document.querySelectorAll<ParallaxElement>(
    SELECTORS.parallaxEffect
  );

  if (parallaxElements.length === 0) {
    return;
  }

  // Prepare elements - remove conflicting animations and set initial position
  parallaxElements.forEach((element) => {
    element.classList.remove(...CLASSES_TO_REMOVE);
    element.style.transform = `translateY(${PARALLAX_CONFIG.baseTranslateY}px)`;
    element.style.transition = `transform ${PARALLAX_CONFIG.transitionDuration} ${PARALLAX_CONFIG.transitionEasing}`;
  });

  // Apply parallax effect on scroll
  window.addEventListener('scroll', () => {
    const scrollY = window.scrollY;

    parallaxElements.forEach((element, index) => {
      const speed = PARALLAX_CONFIG.baseSpeed + index * PARALLAX_CONFIG.speedIncrement;
      const translateY = PARALLAX_CONFIG.baseTranslateY + scrollY * speed;

      element.style.transform = `translateY(${translateY}px)`;
    });
  });
}

// ============================================================================
// Splide Carousel Initialization
// ============================================================================

/**
 * Initialize Splide carousel for mobile slideshow
 */
function initializeSplideCarousel(): void {
  const splideElement = document.querySelector(SELECTORS.splideCarousel);

  if (!splideElement || typeof window.Splide === 'undefined') {
    return;
  }

  try {
        const splide = new window.Splide(SELECTORS.splideCarousel, {
      type: "slide",
      perPage: 2, 
      gap: "1rem",
      pagination: true,
      arrows: true,
      drag: true,
      swipe: true,
      wheel: true,
      direction: 'ltr',
      dragMinThreshold: {
        mouse: 10,
        touch: 30,
      },

      breakpoints: {
        767: {
          perPage: 1, 
        },
      },
    });
    splide.mount();
  } catch (error) {
    console.error('Failed to initialize Splide carousel:', error);
  }
}

// ============================================================================
// Initialization
// ============================================================================

/**
 * Initialize all interactive effects
 */
function initializeImageHighlight(): void {
  initializeScrollRotation();
  initializeParallaxEffect();
  initializeSplideCarousel();
}

// Run on DOM ready
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', initializeImageHighlight);
} else {
  initializeImageHighlight();
}

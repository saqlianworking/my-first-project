// ============================================================================
// Collection Showcase - Interactive Tab Navigation
// ============================================================================

/**
 * Manages interactive collection showcase with hover-based tab navigation
 * and synchronized video playback
 *
 * Features:
 * - Hover/focus-triggered panel switching
 * - Automatic video playback control for active panels
 * - Mobile click prevention on trigger links
 * - ARIA state management for accessibility
 */

// ============================================================================
// Type Definitions
// ============================================================================

interface CollectionShowcaseElements {
  root: HTMLElement | null;
  triggers: NodeListOf<HTMLElement>;
  panels: NodeListOf<HTMLElement>;
  videos: NodeListOf<HTMLVideoElement>;
}

// ============================================================================
// Constants
// ============================================================================

const SELECTORS = {
  root: '[data-collection-showcase-id]',
  trigger: '[data-collection-showcase-trigger]',
  target: '[data-collection-showcase-target]',
  activePanel: '.collection-showcase__panel.is-active',
  video: '[data-collection-showcase-target] video',
} as const;

const CSS_CLASSES = {
  active: 'is-active',
} as const;

const ATTRIBUTES = {
  showcaseId: 'data-collection-showcase-id',
  trigger: 'data-collection-showcase-trigger',
  target: 'data-collection-showcase-target',
  ariaHidden: 'aria-hidden',
} as const;

const BREAKPOINTS = {
  mobile: '(max-width: 767px)',
} as const;

// ============================================================================
// Video Playback Management
// ============================================================================

/**
 * Handle video playback based on active panel
 * Plays video in active panel, pauses and resets others
 */
function handleVideoPlayback(
  videos: NodeListOf<HTMLVideoElement>,
  activeId: string
): void {
  if (!videos.length) return;

  videos.forEach((video) => {
    const parentPanel = video.closest<HTMLElement>(SELECTORS.target);
    if (!parentPanel) return;

    const panelId = parentPanel.getAttribute(ATTRIBUTES.target);

    if (panelId === activeId) {
      // Play video in active panel
      if (video.paused) {
        video.play().catch(() => {
          // Silently handle autoplay restrictions
        });
      }
    } else {
      // Pause and reset inactive videos
      video.pause();
      video.currentTime = 0;
    }
  });
}

// ============================================================================
// Panel State Management
// ============================================================================

/**
 * Set active state for panel and trigger by ID
 * Updates CSS classes and ARIA attributes
 */
function setActivePanel(
  elements: CollectionShowcaseElements,
  id: string
): void {
  const { triggers, panels, videos } = elements;

  // Update trigger active states
  triggers.forEach((trigger) => {
    const isActive =
      trigger.getAttribute(ATTRIBUTES.trigger) === id;

    trigger.classList.toggle(CSS_CLASSES.active, isActive);
  });

  // Update panel active states
  panels.forEach((panel) => {
    const isActive = panel.getAttribute(ATTRIBUTES.target) === id;

    panel.classList.toggle(CSS_CLASSES.active, isActive);
    panel.setAttribute(ATTRIBUTES.ariaHidden, isActive ? 'false' : 'true');
  });

  // Sync video playback with active panel
  handleVideoPlayback(videos, id);
}

// ============================================================================
// Event Handlers
// ============================================================================

/**
 * Initialize hover and focus event listeners for triggers
 */
function initializeTriggers(elements: CollectionShowcaseElements): void {
  const { triggers } = elements;

  triggers.forEach((trigger) => {
    const id = trigger.getAttribute(ATTRIBUTES.trigger);
    if (!id) return;

    const activatePanel = (): void => {
      setActivePanel(elements, id);
    };

    // Activate on hover or focus
    trigger.addEventListener('mouseenter', activatePanel);
    trigger.addEventListener('focusin', activatePanel);
  });
}

/**
 * Handle mobile-specific click behavior
 * Prevents navigation on mobile to allow panel switching
 */
function initializeMobileClickBehavior(
  elements: CollectionShowcaseElements
): void {
  const { triggers } = elements;
  const isMobile = window.matchMedia(BREAKPOINTS.mobile);

  function updateClickBehavior(): void {
    triggers.forEach((trigger) => {
      if (isMobile.matches) {
        // Prevent navigation on mobile
        trigger.addEventListener('click', (event) => {
          event.preventDefault();
        });
      } else {
        // Allow navigation on desktop
        (trigger as HTMLAnchorElement).onclick = null;
      }
    });
  }

  updateClickBehavior();
  isMobile.addEventListener('change', updateClickBehavior);
}

// ============================================================================
// Initialization
// ============================================================================

/**
 * Initialize collection showcase for a specific section
 */
function initializeCollectionShowcase(sectionId: string): void {
  const root = document.querySelector<HTMLElement>(
    `[${ATTRIBUTES.showcaseId}="${sectionId}"]`
  );

  if (!root) {
    console.warn(
      `Collection showcase section not found: ${sectionId}`
    );
    return;
  }

  const elements: CollectionShowcaseElements = {
    root,
    triggers: root.querySelectorAll<HTMLElement>(SELECTORS.trigger),
    panels: root.querySelectorAll<HTMLElement>(SELECTORS.target),
    videos: root.querySelectorAll<HTMLVideoElement>(SELECTORS.video),
  };

  // Initialize event listeners
  initializeTriggers(elements);
  initializeMobileClickBehavior(elements);

  // Start video playback for initial active panel
  const initialPanel = root.querySelector<HTMLElement>(
    SELECTORS.activePanel
  );

  if (initialPanel) {
    const initialId = initialPanel.getAttribute(ATTRIBUTES.target);
    if (initialId) {
      handleVideoPlayback(elements.videos, initialId);
    }
  }
}

// ============================================================================
// Auto-initialization
// ============================================================================

// Export for manual initialization if needed
// export { initializeCollectionShowcase };
(window as any).initializeCollectionShowcase = initializeCollectionShowcase;

// Auto-initialize on DOM ready if section ID is available
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', () => {
    // Will be initialized inline with section ID
  });
}

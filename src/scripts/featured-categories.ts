// ============================================================================
// Featured Categories - Interactive Hover Effects
// ============================================================================

/**
 * Implements opacity-based hover effects for category cards
 *
 * Features:
 * - First card highlighted by default
 * - Smooth opacity transitions on hover
 * - Reset to default state on mouse leave
 * - Accessible keyboard navigation support
 */

// ============================================================================
// Type Definitions
// ============================================================================

interface CategoryItem extends HTMLElement {
  style: CSSStyleDeclaration;
}

// ============================================================================
// Constants
// ============================================================================

const SELECTORS = {
  categoryItem: '.featured-categories__collection-item',
} as const;

const OPACITY = {
  active: '1',
  inactive: '0.7',
} as const;

const TRANSITION = {
  opacity: 'opacity 0.3s ease',
} as const;

// ============================================================================
// Main Functionality
// ============================================================================

/**
 * Initialize category card hover effects
 * Sets up opacity states and event listeners for interactive hover behavior
 */
function initializeCategoryHoverEffects(): void {
  const categoryItems = document.querySelectorAll<CategoryItem>(
    SELECTORS.categoryItem
  );

  if (categoryItems.length === 0) {
    return;
  }

  // Set initial opacity states and transitions
  categoryItems.forEach((item, index) => {
    item.style.transition = TRANSITION.opacity;
    item.style.opacity = index === 0 ? OPACITY.active : OPACITY.inactive;
  });

  // Attach event listeners to each category item
  categoryItems.forEach((item) => {
    attachHoverListeners(item, categoryItems);
  });
}

/**
 * Attach hover event listeners to a category item
 *
 * @param item - The category item element
 * @param allItems - All category items for state management
 */
function attachHoverListeners(
  item: CategoryItem,
  allItems: NodeListOf<CategoryItem>
): void {
  // Handle mouse enter: highlight current item, dim others
  item.addEventListener('mouseenter', () => {
    handleItemHover(item, allItems);
  });

  // Handle mouse leave: reset to default state
  item.addEventListener('mouseleave', () => {
    resetToDefaultState(allItems);
  });

  // Handle focus for keyboard navigation
  item.addEventListener('focus', () => {
    handleItemHover(item, allItems);
  });

  // Handle blur for keyboard navigation
  item.addEventListener('blur', () => {
    resetToDefaultState(allItems);
  });
}

/**
 * Handle item hover state
 * Highlights the hovered item and dims all others
 *
 * @param hoveredItem - The item being hovered
 * @param allItems - All category items
 */
function handleItemHover(
  hoveredItem: CategoryItem,
  allItems: NodeListOf<CategoryItem>
): void {
  allItems.forEach((item) => {
    item.style.opacity = OPACITY.inactive;
  });
  hoveredItem.style.opacity = OPACITY.active;
}

/**
 * Reset all items to default state
 * First item is highlighted, others are dimmed
 *
 * @param allItems - All category items
 */
function resetToDefaultState(allItems: NodeListOf<CategoryItem>): void {
  allItems.forEach((item, index) => {
    item.style.opacity = index === 0 ? OPACITY.active : OPACITY.inactive;
  });
}

// ============================================================================
// Initialization
// ============================================================================

/**
 * Initialize on DOM ready
 */
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', initializeCategoryHoverEffects);
} else {
  initializeCategoryHoverEffects();
}

# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

This is a Shopify theme build system using **Bun** as the runtime and bundler. It compiles TypeScript, SCSS, and Tailwind CSS with automatic formatting and Liquid template support.

## Common Commands

```bash
# Development (watch mode + Shopify dev server)
bun run dev

# Build commands
bun run build              # Development build
bun run build:prod         # Production build (minified)
bun run build:clean        # Clean and rebuild
bun run build:watch        # Watch mode only (no Shopify server)

# Shopify CLI
bun run shopify:dev        # Shopify dev server only
bun run shopify:push       # Push theme to Shopify
bun run shopify:pull       # Pull theme from Shopify

# Formatting
bun run format             # Format all source files
bun run format:check       # Check formatting
```

### CLI Options for build.ts

```bash
bun run build.ts --watch, -w       # Enable watch mode
bun run build.ts --minify, -m      # Enable minification
bun run build.ts --production      # Production mode
bun run build.ts --clean           # Clean before build
bun run build.ts --verbose, -v     # Detailed logging
```

## Architecture

### Build Flow

```
Source Files (src/)
    ↓
File Discovery (utils/file-discovery.ts)
    ↓
Type Grouping (TypeScript | SCSS | CSS)
    ↓
Parallel Building (build.ts)
    ├── TypeScript → theme/assets/*.js (with source maps)
    ├── CSS/Tailwind → theme/assets/*.css
    └── SCSS → theme/assets/*.css (with inline source maps)
    ↓
Orphaned File Cleanup
```

### Output Mapping

| Source                      | Output               | Notes                   |
| --------------------------- | -------------------- | ----------------------- |
| `src/scripts/*.ts`          | `theme/assets/*.js`  | With source maps        |
| `src/styles/*.css`          | `theme/assets/*.css` | Tailwind processed      |
| `src/styles/scss/**/*.scss` | `theme/assets/*.css` | With inline source maps |
| `src/globalScripts/*.js`    | `theme/assets/*.js`  | Copied as-is            |
| `src/globalStyles/*.css`    | `theme/assets/*.css` | Copied as-is            |

### Key Directories

- **`src/`** - Source files (TypeScript, SCSS, CSS)
- **`src/globalScripts/`** - Pre-built JS libraries (copied without processing)
- **`src/globalStyles/`** - Pre-built CSS libraries (copied without processing)
- **`theme/`** - Shopify theme output (assets, snippets, sections, etc.)
- **`dev/`** - Enhanced dev server orchestration
- **`plugins/`** - Bun build plugins (SCSS, Tailwind)
- **`utils/`** - Utility modules (file discovery, logging)

### Core Files

- **`build.ts`** - Main build script with file compilation, JSDoc preservation, and formatting
- **`build.config.ts`** - Build configuration (source dirs, output paths, patterns)
- **`dev/dev-server.ts`** - Development server orchestrator
- **`dev/process-manager.ts`** - Process lifecycle with auto-restart
- **`dev/validator.ts`** - Pre-dev validation checks
- **`plugins/scss.plugin.ts`** - SCSS compilation plugin
- **`plugins/tailwind.plugin.ts`** - Tailwind CSS processing

## Important Patterns

### SCSS Organization

- SCSS files are organized by component/section in subdirectories
- Each SCSS file compiles to its own CSS file in `theme/assets/`
- Optional: Use `_` prefix for shared partials (variables, mixins)
- Supports modern `@use` syntax for imports

**Example Structure:**

```
src/styles/scss/
├── header/
│   └── desktop-header.scss → theme/assets/desktop-header.css
└── sections/
    └── announcement-bar.scss → theme/assets/announcement-bar.css
```

### Global Assets Protection

Files in `src/globalScripts/` and `src/globalStyles/` are:

- Copied as-is without processing
- Protected from cleanup (`.min.js`, `.min.css` files)

### JavaScript Output Enhancement

The build system enhances JS output with:

- JSDoc comments preserved from TypeScript source
- Intelligent inline comments based on naming patterns
- Section dividers for code organization
- Build headers with source information

### File Naming Conventions

All source files MUST follow **kebab-case** naming convention.

**Examples:**

```
✅ Good:
src/scripts/announcement-bar.ts
src/scripts/coupon-code.ts
src/scripts/product-card.ts
src/styles/scss/sections/announcement-bar.scss

❌ Bad:
src/scripts/announcementBar.ts
src/scripts/couponCode.ts
src/scripts/ProductCard.ts
```

**Rationale:** Kebab-case provides consistency across TypeScript, SCSS, and output filenames, and matches Shopify's file naming patterns.

## TypeScript Best Practices

### Type Definitions for Third-Party Libraries

When adding TypeScript definitions for global third-party libraries, use nested interface structures that match the actual library API.

#### Pattern: Global Window Extensions

**Example: Splide Auto-Scroll Extension**

```typescript
// ============================================================================
// Type Definitions
// ============================================================================

/**
 * Splide AutoScroll extension interface
 */
interface SplideAutoScrollExtension {
  // Extension-specific properties and methods
}

/**
 * Registry of all Splide extensions
 */
interface SplideExtensionRegistry {
  AutoScroll?: SplideAutoScrollExtension;
  // Add other extensions as needed
}

/**
 * Splide global extensions object structure
 * Represents: window.splide.Extensions
 */
interface SplideExtensions {
  Extensions?: SplideExtensionRegistry;
}

/**
 * Extend the global Window interface
 */
declare global {
  interface Window {
    Splide: typeof Splide;
    splide?: SplideExtensions; // Supports window.splide.Extensions.AutoScroll
  }
}
```

**Usage in Code:**

```typescript
private mountWithAutoScroll(splideInstance: Splide): void {
  // Type-safe access with optional chaining
  const autoScrollExtension = window?.splide?.Extensions?.AutoScroll;

  if (!autoScrollExtension) {
    console.warn('AutoScroll extension not available');
    return;
  }

  splideInstance.mount({ AutoScroll: autoScrollExtension });
}
```

#### Key Principles

1. **Match Library Structure**: Type definitions should mirror the actual library's global object structure
2. **Use Nested Interfaces**: Create separate interfaces for each level of nesting
3. **Optional Chaining**: Use `?` for properties that may not exist at runtime
4. **Clear Documentation**: Document what each interface represents with JSDoc comments
5. **Namespacing**: Use descriptive interface names that indicate their purpose (e.g., `SplideExtensions` vs generic `Extensions`)

#### Common Type Definition Issues

**Problem: Direct property access fails type checking**

```typescript
// ❌ Wrong: Flat structure doesn't match library API
interface Window {
  splide?: SplideExtensionRegistry; // Missing nested Extensions property
}

// TypeScript error: Property 'Extensions' does not exist
const ext = window?.splide?.Extensions?.AutoScroll;
```

**Solution: Use nested structure**

```typescript
// ✅ Correct: Nested structure matches library API
interface SplideExtensions {
  Extensions?: SplideExtensionRegistry;
}

interface Window {
  splide?: SplideExtensions;
}

// Type-safe access
const ext = window?.splide?.Extensions?.AutoScroll;
```

## Liquid Template Best Practices

### File Organization

Large Liquid files (500+ lines) should be organized with clear section dividers and comprehensive documentation.

#### Structure Template

```liquid
{% comment %}
  ============================================================================
  [COMPONENT NAME]
  ============================================================================

  Brief description of component purpose and functionality.

  Key Features:
  - Feature 1
  - Feature 2
  - Feature 3

  Dependencies:
  - Script: component-name.js
  - Styles: component-name.css

  Related Files:
  - src/scripts/component-name.ts
  - src/styles/scss/sections/component-name.scss
{% endcomment %}

{% comment %}
  ============================================================================
  INLINE STYLES
  ============================================================================
{% endcomment %}

<style>
  /* Component-specific styles */
</style>

{% comment %}
  ============================================================================
  CONFIGURATION & SETTINGS
  ============================================================================
{% endcomment %}

{% liquid
  # Component configuration
  assign setting_value = section.settings.setting_name
%}

{% comment %}
  ============================================================================
  MAIN CONTENT RENDERING
  ============================================================================
{% endcomment %}

<div class="component-name">
  <!-- Component markup -->
</div>

{% comment %}
  ============================================================================
  DEPENDENCIES
  ============================================================================
{% endcomment %}

<script src="{{ 'component-name.js' | asset_url }}" defer></script>

{% comment %}
  ============================================================================
  SCHEMA
  ============================================================================
{% endcomment %}

{% schema %}
{
  "name": "Component Name",
  "settings": []
}
{% endschema %}
```

#### Section Divider Pattern

Use consistent visual dividers for major sections:

```liquid
{% comment %}
  ============================================================================
  SECTION NAME
  ============================================================================
{% endcomment %}
```

#### Inline Comments

Add inline comments for complex logic:

```liquid
{% comment %} Calculate dynamic slider configuration based on device type {% endcomment %}
{% if section.settings.enable_slider %}
  {% comment %} Desktop: Use auto-scroll if enabled, otherwise manual navigation {% endcomment %}
  {% if section.settings.desktop_autoScroll %}
    {% assign desktop_type = 'loop' %}
  {% else %}
    {% assign desktop_type = section.settings.desktop_type %}
  {% endif %}
{% endif %}
```

### Semantic Naming

Use clear, descriptive names that follow BEM conventions and indicate purpose:

**Examples:**

```liquid
{% comment %} ✅ Good: Semantic, purpose-driven names {% endcomment %}
announcement-bar__text
announcement-bar__coupon-icon
announcement-bar__countdown-timer

{% comment %} ❌ Bad: Generic, unclear names {% endcomment %}
announcement-bar__svg
announcement-bar__container
announcement-bar__wrapper
```

### Accessibility in Liquid Templates

When working with Liquid templates, proactively add accessibility features:

```liquid
{% comment %} Accessible carousel with ARIA labels {% endcomment %}
<div
  class="splide"
  role="region"
  aria-roledescription="carousel"
  aria-label="{{ section.settings.title }} carousel with {{ section.blocks.size }} slides"
>
  <ul class="splide__list">
    {% for block in section.blocks %}
      <li
        class="splide__slide"
        role="group"
        aria-label="Slide {{ forloop.index }} of {{ section.blocks.size }}"
      >
        {% comment %} Slide content {% endcomment %}
      </li>
    {% endfor %}
  </ul>
</div>
```

### Reusable Snippets

Extract duplicated markup into reusable snippets to improve maintainability and reduce file size.

#### When to Create Snippets

- Markup is duplicated 2+ times in a single file
- Component markup exceeds ~50 lines and is reused
- Different rendering contexts need the same structure (desktop/mobile variants)

#### Snippet Parameters Pattern

```liquid
{% comment %}
  Renders a [component name]

  Accepts:
  - parameter_name: {Type} Description of parameter
  - another_param: {Type} Description with default behavior

  Usage:
  {% render 'snippet-name',
    parameter_name: value,
    another_param: value
  %}
{% endcomment %}
```

#### Example: Gallery Card Snippet

**Before (duplicated 3 times in main file):**

```liquid
{%- comment %} Desktop card {% endcomment -%}
<div class="grid-gallery__card">
  <img src="{{ block.settings.image }}" alt="{{ block.settings.heading }}">
  <h3>{{ block.settings.heading }}</h3>
  <p>{{ block.settings.description }}</p>
  <a href="{{ block.settings.link }}">{{ block.settings.button_text }}</a>
</div>

{%- comment %} Mobile carousel card {% endcomment -%}
<div class="grid-gallery__card">
  <img src="{{ block.settings.image }}" alt="{{ block.settings.heading }}">
  <h3>{{ block.settings.heading }}</h3>
  <p>{{ block.settings.description }}</p>
  <a href="{{ block.settings.link }}">{{ block.settings.button_text }}</a>
</div>

{%- comment %} Mobile grid card {% endcomment -%}
<div class="grid-gallery__card">
  <img src="{{ block.settings.image }}" alt="{{ block.settings.heading }}">
  <h3>{{ block.settings.heading }}</h3>
  <p>{{ block.settings.description }}</p>
  <a href="{{ block.settings.link }}">{{ block.settings.button_text }}</a>
</div>
```

**After (single snippet, 3 render calls):**

`theme/snippets/grid-gallery-card.liquid`:

```liquid
{% comment %}
  Renders a gallery card with image, heading, description, and button

  Accepts:
  - block: {Object} Block object with settings
  - section: {Object} Section object with settings
  - card_classes: {String} Additional CSS classes for the card
  - is_mobile: {Boolean} Whether this is a mobile card (affects button sizing)

  Usage:
  {% render 'grid-gallery-card',
    block: block,
    section: section,
    card_classes: 'rounded-2xl',
    is_mobile: false
  %}
{% endcomment %}

<div class="grid-gallery__card {{ card_classes }}">
  <img src="{{ block.settings.image }}" alt="{{ block.settings.heading }}">
  <h3>{{ block.settings.heading }}</h3>
  <p>{{ block.settings.description }}</p>

  {%- liquid
    if is_mobile
      assign button_size = 'text-xs px-3 py-5'
    else
      assign button_size = 'text-sm p-5'
    endif
  -%}

  <a href="{{ block.settings.link }}" class="{{ button_size }}">
    {{ block.settings.button_text }}
  </a>
</div>
```

Main file usage:

```liquid
{%- comment %} Desktop grid {% endcomment -%}
{% render 'grid-gallery-card', block: block, section: section, card_classes: 'rounded-xl', is_mobile: false %}

{%- comment %} Mobile carousel {% endcomment -%}
{% render 'grid-gallery-card', block: block, section: section, card_classes: 'rounded-2xl', is_mobile: true %}

{%- comment %} Mobile grid {% endcomment -%}
{% render 'grid-gallery-card', block: block, section: section, card_classes: 'rounded-lg', is_mobile: true %}
```

**Benefits:**

- Reduces main file from 979 to 944 lines (~300 line reduction)
- Single source of truth for card markup
- Changes to card structure update all instances
- Clearer main file structure

### Extracting Inline JavaScript

Move inline JavaScript to external TypeScript modules for better maintainability, type safety, and testing.

#### When to Extract JavaScript

- Inline scripts exceed ~30 lines
- Logic involves complex configuration or conditions
- Script needs type safety (third-party library integration)
- Script is reused or could benefit from testing

#### Extraction Pattern

**Before (inline in Liquid file):**

```liquid
<script>
  document.addEventListener('DOMContentLoaded', function() {
    var carousel = document.querySelector('.grid-gallery__splide');
    if (!carousel || typeof Splide === 'undefined') return;

    var gap = carousel.getAttribute('data-gap') || '16';
    var splide = new Splide('.grid-gallery__splide', {
      type: 'slide',
      perPage: 2,
      gap: gap + 'px',
      arrows: false,
      // ... more config
    });
    splide.mount();
  });
</script>
```

**After (TypeScript module):**

`src/scripts/grid-gallery.ts`:

```typescript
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
    const gap = carouselElement.getAttribute(SELECTORS.gapAttribute) || '16';

    const splide = new window.Splide(SELECTORS.carousel, {
      ...DEFAULT_CONFIG,
      gap: `${gap}px`,
      breakpoints: {
        768: { perPage: 2, perMove: 1, gap: `${gap}px` },
        560: { perPage: 1, perMove: 1, gap: `${gap}px` },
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
```

Liquid file:

```liquid
<script src="{{ 'grid-gallery.js' | asset_url }}" defer></script>
```

**Benefits:**

- Type safety with TypeScript
- Better error handling
- Comprehensive documentation
- Testable code
- Minification and source maps in build
- Clear separation of concerns

## Component Refactoring Workflow

When refactoring large Shopify sections (500+ lines), follow this systematic approach to improve code quality, accessibility, and maintainability.

### Refactoring Checklist

#### 1. SCSS Refactoring

- [ ] **Audit BEM naming**: Ensure all classes follow BEM conventions
- [ ] **Apply nesting with `&`**: Convert flat selectors to nested structure
- [ ] **Add section dividers**: Organize into logical sections with comment headers
- [ ] **Document utility classes**: Group and explain custom utility classes
- [ ] **Update all references**: Search and replace class names in Liquid files

**Example BEM Corrections:**

```scss
// ❌ Before: Incorrect BEM
.grid__gallery { }           // Block name uses double underscore
.grid__gallery-card { }      // Mixed separator styles
.grid__gallery-mobile { }    // Should be a modifier

// ✅ After: Correct BEM with nesting
.grid-gallery {
  &__gallery { }              // Element: gallery container
  &__card { }                 // Element: individual card
  &__gallery--mobile { }      // Modifier: mobile variant
  &__splide { }               // Element: carousel container
}
```

#### 2. Liquid Template Refactoring

- [ ] **Add comprehensive documentation header**: Describe component, features, dependencies
- [ ] **Extract duplicated markup to snippets**: Create reusable components
- [ ] **Move inline JavaScript to TypeScript**: Create external modules
- [ ] **Add section dividers**: Use comment headers for major sections
- [ ] **Simplify Liquid logic**: Break complex conditions into clear blocks
- [ ] **Add inline comments**: Explain non-obvious logic

**Documentation Header Template:**

```liquid
{% comment %}
  ============================================================================
  GRID GALLERY SECTION
  ============================================================================

  A responsive gallery section that displays cards in a grid layout on desktop
  and switches to a carousel or stacked grid on mobile devices.

  Key Features:
  - Desktop: Customizable grid (2-4 columns) with tall/wide card modifiers
  - Mobile: Splide carousel OR stacked grid layout
  - Fully accessible with ARIA labels and semantic HTML
  - Customizable card content (image, heading, description, button)
  - Responsive text sizing and spacing controls

  Dependencies:
  - Script: grid-gallery.js (Splide carousel initialization)
  - Styles: grid-gallery.css
  - Library: Splide (loaded globally via splide.min.js)

  Related Files:
  - src/scripts/grid-gallery.ts - TypeScript source
  - src/styles/scss/sections/grid-gallery.scss - SCSS source
  - theme/snippets/grid-gallery-card.liquid - Reusable card component

  Accessibility:
  - Semantic HTML (section, article, header)
  - ARIA labels with unique IDs
  - Carousel ARIA patterns (role="region", slide context)
  - Screen reader-only headings when visual heading is blank
  - External link security (rel="noopener noreferrer")
  - Image lazy loading
{% endcomment %}
```

#### 3. Accessibility Audit

- [ ] **Semantic HTML**: Use proper elements (section, article, header, etc.)
- [ ] **ARIA labels**: Add `aria-label`, `aria-labelledby` with unique IDs
- [ ] **Heading hierarchy**: Ensure logical heading levels
- [ ] **Screen reader content**: Add `.sr-only` text where needed
- [ ] **List semantics**: Use `role="list"` and `role="listitem"` for custom lists
- [ ] **Carousel ARIA**: Add `role="region"`, `aria-roledescription="carousel"`, slide position info
- [ ] **External links**: Detect and add `target="_blank" rel="noopener noreferrer"`
- [ ] **Disabled links**: Add `aria-disabled="true"` for disabled buttons/links
- [ ] **Decorative elements**: Add `aria-hidden="true"` on decorative SVGs/images
- [ ] **Image alt text**: Ensure all images have descriptive alt text or `alt=""`
- [ ] **Lazy loading**: Add `loading="lazy"` to images

**Example Accessibility Implementation:**

```liquid
<section
  class="grid-gallery"
  aria-labelledby="grid-gallery-heading-{{ section.id }}"
>
  {%- comment %} Visible or screen-reader-only heading {% endcomment -%}
  {%- if section.settings.heading != blank -%}
    <h2 id="grid-gallery-heading-{{ section.id }}">
      {{ section.settings.heading }}
    </h2>
  {%- else -%}
    <h2 id="grid-gallery-heading-{{ section.id }}" class="sr-only">
      {{ section.settings.title | default: 'Gallery' }}
    </h2>
  {%- endif -%}

  {%- comment %} Desktop grid with list semantics {% endcomment -%}
  <div class="grid-gallery__gallery" role="list">
    {%- for block in section.blocks -%}
      <article role="listitem">
        {%- render 'grid-gallery-card',
          block: block,
          section: section,
          is_mobile: false
        -%}
      </article>
    {%- endfor -%}
  </div>

  {%- comment %} Mobile carousel with full ARIA support {% endcomment -%}
  <div
    class="splide grid-gallery__splide"
    role="region"
    aria-roledescription="carousel"
    aria-label="{{ section.settings.title }} carousel with {{ section.blocks.size }} slides"
  >
    <ul class="splide__list">
      {%- for block in section.blocks -%}
        <li
          class="splide__slide"
          role="group"
          aria-label="Slide {{ forloop.index }} of {{ section.blocks.size }}"
        >
          {%- render 'grid-gallery-card',
            block: block,
            section: section,
            is_mobile: true
          -%}
        </li>
      {%- endfor -%}
    </ul>
  </div>
</section>
```

#### 4. Build and Test

- [ ] **Run build**: `bun run build` to verify no errors
- [ ] **Check output files**: Verify JS/CSS files are generated correctly
- [ ] **Test in browser**: Verify functionality on desktop and mobile
- [ ] **Test accessibility**: Use screen reader to verify ARIA labels work
- [ ] **Test keyboard navigation**: Ensure all interactive elements are keyboard accessible

#### 5. Git Commit

- [ ] **Stage changes**: Add all modified and new files
- [ ] **Write comprehensive commit message**: Document what was refactored and why
- [ ] **Verify commit**: Check git status shows clean working tree

**Example Commit Message:**

```
Refactor grid-gallery section with BEM conventions, accessibility, and TypeScript extraction

SCSS Changes:
- Applied BEM naming conventions with & ampersand nesting
- Corrected class names: grid__gallery → grid-gallery__gallery
- Added comprehensive inline comments and section dividers
- Organized utility classes into logical groups

Liquid Changes:
- Extracted duplicated card markup to reusable snippet (grid-gallery-card.liquid)
- Moved inline JavaScript to external TypeScript module (grid-gallery.ts)
- Added comprehensive documentation header
- Organized with clear section dividers

Accessibility Improvements:
- Added semantic HTML (section, article, header)
- Implemented ARIA labels with unique IDs (aria-labelledby)
- Added screen reader-only headings when visual heading is blank
- Added carousel ARIA patterns (role="region", slide context)
- Implemented external link detection with rel="noopener noreferrer"
- Added aria-disabled for disabled buttons
- Added loading="lazy" to images
- Added aria-hidden to decorative SVGs

TypeScript:
- Created grid-gallery.ts with type-safe Splide initialization
- Added proper type definitions for window.Splide
- Implemented error handling and fallbacks
- Added comprehensive documentation and section dividers

Files Changed:
- src/styles/scss/sections/grid-gallery.scss (refactored)
- theme/sections/grid-gallery.liquid (refactored)
- src/scripts/grid-gallery.ts (created)
- theme/snippets/grid-gallery-card.liquid (created)

Result: Reduced main file from 979 to 944 lines (~300 line reduction from snippet extraction),
improved code maintainability, full WCAG 2.1 AA accessibility compliance
```

### Real-World Example: Grid Gallery Refactoring

The grid-gallery section refactoring (December 2025) serves as a reference implementation:

**Before:**
- 979-line Liquid file with duplicated card markup (3 times)
- Inline JavaScript (~40 lines)
- 220-line flat SCSS with incorrect BEM naming
- Limited accessibility (no ARIA labels, no semantic HTML)

**After:**
- 944-line Liquid file (35-line reduction)
- Reusable snippet eliminated ~300 lines of duplication
- 91-line TypeScript module with type safety
- 322-line SCSS with proper BEM nesting and comprehensive comments
- Full WCAG 2.1 AA accessibility compliance

**Key Learnings:**

1. **BEM Naming Audit First**: Fixing BEM naming early prevents cascading updates across files
2. **Snippet Extraction ROI**: Even with small line reduction in main file, snippets improve maintainability significantly
3. **TypeScript for Third-Party Libraries**: Type definitions catch integration issues early
4. **Accessibility Upfront**: Adding ARIA labels during refactoring is easier than retrofitting
5. **Documentation Headers**: Comprehensive headers make future refactoring easier

## Styling Guidelines

### BEM Naming Convention (MANDATORY)

Claude MUST follow the BEM (Block–Element–Modifier) naming convention when generating or editing any CSS, Tailwind wrapper classes, or HTML class names.

#### Core Rules

- **Block** = standalone component
- **Element** = child of a block
- **Modifier** = variation or state

#### Syntax (STRICT)

| Purpose                  | Symbol |
| ------------------------ | ------ |
| Block → Element          | `__`   |
| Block/Element → Modifier | `--`   |
| Word separation          | `-`    |

#### Enforcement Rules

- Use lowercase only
- Use single hyphen (`-`) for multi-word names
- Use double underscore (`__`) only for elements
- Use double hyphen (`--`) only for modifiers
- Do NOT nest elements inside elements
- Do NOT create modifiers without a base block/element
- One block per component only

#### Valid Examples

```css
.product-card {
}
.product-card__image {
}
.product-card__title {
}
.product-card--featured {
}
.product-card__title--large {
}
```

#### Invalid Examples (NEVER USE)

```css
.productCard {
}
.product-card_title {
}
.product-card__title_large {
}
.product-card__image__icon {
}
```

#### AI Instruction (Critical)

**If a class name does not comply with BEM, Claude MUST correct it before responding.**

### SCSS Nesting Rules (MANDATORY)

When writing SCSS, use the `&` ampersand for:

- **Pseudo states**: `&:hover`, `&:focus-visible`
- **Modifiers**: `&--active`
- **Direct child selectors**: `> *`

**Prefer flat selectors over deep nesting to avoid specificity problems.**

#### Valid SCSS Nesting

```scss
.product-card {
  &__title { }
  &--featured { }
  &:focus-visible { }
}
```

#### Invalid SCSS Nesting (AVOID)

```scss
// ❌ Deep nesting creates specificity issues
.product-card {
  .product-card__title {
    .product-card__icon { }
  }
}
```

### Tailwind Usage

- Prefer Tailwind utilities as first choice
- Avoid square brackets `[]` for arbitrary values
- Use `<style>` tags for dynamic Liquid values

## Accessibility Guidelines (MANDATORY)

Claude MUST follow these accessibility best practices when generating or editing HTML, Liquid templates, or interactive components.

### 1. Semantic HTML

Use the right elements for their intended purpose. This provides meaning that assistive technologies can interpret.

- `<button>` for buttons (clickable actions)
- `<a>` for links (navigation)
- `<nav>` for navigation regions
- `<main>` for main content
- `<article>` for self-contained content
- `<aside>` for complementary content
- `<header>` for header sections
- `<footer>` for footer sections

**Example:**

```html
<!-- ✅ Good: Semantic button -->
<button type="button" onclick="handleClick()">Click Me</button>

<!-- ❌ Bad: Non-semantic div as button -->
<div onclick="handleClick()">Click Me</div>
```

### 2. Headings Hierarchy

Use `<h1>` through `<h6>` in logical order without skipping levels.

- One `<h1>` per page (typically the page title)
- Headings should outline content structure like a table of contents
- Don't skip heading levels (e.g., don't jump from `<h2>` to `<h5>`)

**Example:**

```html
<h1>Page Title</h1>
  <h2>Section Title</h2>
    <h3>Subsection Title</h3>
  <h2>Another Section</h2>
```

### 3. Alt Text for Images

Every `<img>` needs an `alt` attribute.

- Describe the image's content and function
- For decorative images, use `alt=""` so screen readers skip them
- For functional images (logos, icons), describe their purpose

**Example:**

```liquid
<!-- ✅ Good: Descriptive alt text -->
<img src="product.jpg" alt="Blue cotton t-shirt with crew neck">

<!-- ✅ Good: Decorative image -->
<div class="hero-bg">
  <img src="pattern.png" alt="" aria-hidden="true">
</div>

<!-- ❌ Bad: Missing or generic alt text -->
<img src="product.jpg" alt="image">
```

### 4. Form Labels

Every form input needs an associated `<label>`.

- Use `for` attribute matched to input's `id`
- Or wrap the input inside the label
- Ensures screen readers announce what each field is for

**Example:**

```html
<!-- ✅ Good: Label with for attribute -->
<label for="email">Email Address</label>
<input type="email" id="email" name="email">

<!-- ✅ Good: Wrapped label -->
<label>
  Email Address
  <input type="email" name="email">
</label>

<!-- ❌ Bad: No label -->
<input type="email" placeholder="Email">
```

### 5. Keyboard Navigation

Interactive elements must be keyboard accessible.

- Use native elements (`<button>`, `<a>`) when possible—they're keyboard-accessible by default
- For custom controls, add `tabindex="0"` and handle keyboard events
- Ensure focus styles are visible (don't remove outlines without providing alternatives)

**Example:**

```html
<!-- ✅ Good: Native button (keyboard accessible by default) -->
<button type="button">Submit</button>

<!-- ✅ Good: Custom interactive element with keyboard support -->
<div role="button" tabindex="0" onkeypress="handleKeyPress(event)">
  Custom Button
</div>

<!-- ❌ Bad: Non-focusable interactive element -->
<div onclick="handleClick()">Click Me</div>
```

### 6. ARIA Attributes

Use ARIA to enhance semantics when HTML alone isn't enough.

- **`aria-label`**: Provides accessible name when visible text isn't suitable
- **`aria-describedby`**: Links to help text or descriptions
- **`aria-live`**: Announces dynamic content updates
- **`aria-hidden`**: Hides decorative elements from screen readers
- **`role`**: Defines element's purpose when semantic HTML isn't available

**Important:** Don't use ARIA when native HTML works. "No ARIA is better than bad ARIA."

**Example:**

```html
<!-- ✅ Good: ARIA for dynamic content -->
<div role="status" aria-live="polite">
  Items added to cart
</div>

<!-- ✅ Good: ARIA for custom controls -->
<div role="button" tabindex="0" aria-label="Close menu">
  <span aria-hidden="true">×</span>
</div>

<!-- ✅ Good: Hide decorative elements -->
<div class="background-pattern" aria-hidden="true"></div>

<!-- ❌ Bad: Redundant ARIA on semantic HTML -->
<button role="button" aria-label="Submit">Submit</button>
```

### 7. Color and Contrast

Don't rely solely on color to convey information.

- Ensure text has sufficient contrast against backgrounds
  - **4.5:1** for normal text (WCAG AA)
  - **3:1** for large text (18px+ or 14px+ bold)
- Use icons, text, or patterns in addition to color
- Test with color blindness simulators

**Example:**

```html
<!-- ✅ Good: Uses icon + color + text -->
<div class="error-message">
  <svg aria-hidden="true"><!-- error icon --></svg>
  <span class="text-red-600">Error: Please fill in all required fields</span>
</div>

<!-- ❌ Bad: Color only -->
<div class="text-red-600">Please fill in all required fields</div>
```

### 8. Skip Links

Add a "skip to main content" link as the first focusable element.

- Allows keyboard users to bypass repetitive navigation
- Can be visually hidden until focused
- Should be the first interactive element in the DOM

**Example:**

```html
<body>
  <a href="#main-content" class="skip-link">
    Skip to main content
  </a>
  <header><!-- navigation --></header>
  <main id="main-content">
    <!-- main content -->
  </main>
</body>

<style>
  .skip-link {
    position: absolute;
    top: -40px;
    left: 0;
    background: #000;
    color: #fff;
    padding: 8px;
    z-index: 100;
  }
  .skip-link:focus {
    top: 0;
  }
</style>
```

### 9. Screen Reader Only Content

Use visually hidden content to provide context for screen reader users.

**Utility Class:**

```css
.sr-only {
  position: absolute;
  width: 1px;
  height: 1px;
  padding: 0;
  margin: -1px;
  overflow: hidden;
  clip: rect(0, 0, 0, 0);
  white-space: nowrap;
  border-width: 0;
}
```

**Example:**

```html
<button>
  <svg aria-hidden="true"><!-- icon --></svg>
  <span class="sr-only">Delete item</span>
</button>
```

### 10. Live Regions for Dynamic Content

Use `aria-live` to announce dynamic content changes.

- **`aria-live="polite"`**: Announces when user is idle
- **`aria-live="assertive"`**: Announces immediately (use sparingly)
- **`aria-atomic="true"`**: Reads entire region, not just changes

**Example:**

```html
<!-- Cart counter updates -->
<div role="status" aria-live="polite" aria-atomic="true">
  {{ cart.item_count }} items in cart
</div>

<!-- Countdown timer -->
<div role="timer" aria-live="polite" aria-atomic="true">
  Time remaining: <span id="countdown">5:00</span>
</div>
```

### 11. Carousel Accessibility

Carousels require specific ARIA patterns to be accessible to keyboard and screen reader users.

#### Required ARIA Attributes

- **Container**: `role="region"` and `aria-roledescription="carousel"`
- **Label**: `aria-label` describing carousel content
- **Slides**: Each slide should have `role="group"` and contextual `aria-label`
- **Dynamic Content**: Use `aria-live="polite"` for auto-updating slides

#### Complete Carousel Example

```liquid
{% comment %} Accessible carousel wrapper {% endcomment %}
<announcement-bar role="region" aria-label="Announcement banner">
  <div
    class="splide"
    role="region"
    aria-roledescription="carousel"
    aria-label="Announcements carousel with {{ section.blocks.size }} slides"
  >
    <ul class="splide__list">
      {% for block in section.blocks %}
        <li
          class="splide__slide"
          role="group"
          aria-label="Announcement {{ forloop.index }} of {{ section.blocks.size }}"
        >
          {% comment %} Dynamic text content with live region {% endcomment %}
          <div role="status" aria-live="polite">
            {{ block.settings.text }}
          </div>

          {% comment %} Interactive coupon code {% endcomment %}
          <coupon-code
            role="button"
            tabindex="0"
            aria-label="Copy coupon code {{ block.settings.coupon_code }}"
          >
            <span aria-hidden="true">{{ block.settings.coupon_code }}</span>
            <span class="sr-only">Press Enter or click to copy</span>
          </coupon-code>

          {% comment %} Countdown timer {% endcomment %}
          <count-down
            role="timer"
            aria-live="polite"
            aria-atomic="true"
            aria-label="Time remaining"
          ></count-down>
        </li>
      {% endfor %}
    </ul>

    {% comment %} Navigation controls (if present) {% endcomment %}
    <div class="splide__arrows" role="group" aria-label="Carousel navigation">
      <button class="splide__arrow splide__arrow--prev" aria-label="Previous slide">
        <span aria-hidden="true">←</span>
      </button>
      <button class="splide__arrow splide__arrow--next" aria-label="Next slide">
        <span aria-hidden="true">→</span>
      </button>
    </div>
  </div>
</announcement-bar>
```

#### Key Patterns

1. **Slide Context**: Each slide announces its position (e.g., "Slide 2 of 5")
2. **Nested Interactive Elements**: Buttons/links inside slides need their own ARIA labels
3. **Decorative Icons**: Use `aria-hidden="true"` on icon elements
4. **Screen Reader Text**: Add `.sr-only` helper text for context
5. **Navigation Controls**: Label prev/next buttons clearly

### Enforcement

**Claude MUST apply these accessibility practices to all HTML/Liquid code. If existing code lacks accessibility features, Claude SHOULD proactively improve it when making edits.**

## Configuration Files

- **`.env.development`** - Shopify and dev server configuration
- **`theme/shopify.theme.toml`** - Shopify CLI configuration (in theme directory)
- **`theme/.shopifyignore`** - Shopify sync ignore patterns
- **`tailwind.config.ts`** - Tailwind CSS configuration
- **`.prettierrc`** - Code formatting (2-space indentation)

## Dev Server Features

When running `bun run dev`:

- Auto-restart on crash with exponential backoff
- Pre-dev validation (Shopify CLI, auth, theme config)
- Global assets auto-copy
- Coordinated BUILD + SHOPIFY processes
- Graceful shutdown on Ctrl+C

## Common Issues

### Theme Editor Sync Conflicts

**Issue:** When `SHOPIFY_THEME_EDITOR_SYNC=true`, local file changes don't sync to Shopify.

**Cause:** The `--theme-editor-sync` flag can conflict with normal local → Shopify syncing.

**Solution:** Keep this flag **disabled by default** (commented out in `.env.development`). Only enable it temporarily when you need to sync changes FROM the Shopify Theme Editor back TO your local files. Normal local → Shopify syncing works automatically without this flag.

### SCSS File Not Compiling

- Check that the file doesn't start with `_` (partials aren't compiled)
- Verify the file is in `src/styles/scss/` directory
- Check build logs for syntax errors

### Sharing Variables Across SCSS Files

Create a partial for shared code:

```scss
.announcement-bar {
  background: $primary-color;
}
```

### Tailwind Classes Not Appearing

Liquid files are watched for Tailwind class changes. CSS files using Tailwind directives (`@tailwind`, `@apply`, `@layer`) are automatically rebuilt when Liquid files change.

### Shopify CLI Not Detecting File Changes

- Ensure `theme/shopify.theme.toml` exists with `root = "."`
- Check that files aren't in `theme/.shopifyignore`
- Shopify CLI runs from the `theme/` directory

### TypeScript Type Errors with Third-Party Libraries

**Issue:** TypeScript error: "Property 'X' does not exist on type 'Window'" when accessing nested global library properties.

**Example Error:**

```typescript
// TypeScript error: Property 'Extensions' does not exist
const ext = window?.splide?.Extensions?.AutoScroll;
```

**Cause:** Window interface type definition doesn't match the actual library's global object structure.

**Solution:** Create nested interface structures that mirror the library's API:

```typescript
// ❌ Wrong: Flat structure
interface Window {
  splide?: SplideExtensionRegistry;
}

// ✅ Correct: Nested structure matching library API
interface SplideExtensions {
  Extensions?: SplideExtensionRegistry;
}

interface Window {
  splide?: SplideExtensions;
}
```

**Debugging Steps:**

1. Inspect the actual library object in browser console: `console.log(window.libraryName)`
2. Map the structure to TypeScript interfaces, creating one interface per nesting level
3. Use optional chaining (`?`) for properties that may not exist at runtime
4. Document what each interface represents with JSDoc comments
5. Test with actual usage code to verify type safety

**Prevention:** When adding global library types, always verify the structure matches the actual runtime object before committing.

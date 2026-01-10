# Shopify Rich Theme Build System

A fast, modern build system for Shopify themes using **Bun**. Compiles TypeScript, SCSS, and Tailwind CSS with automatic formatting and Liquid template support.

## Features

- 🚀 **Lightning Fast** - Powered by Bun's native bundler
- 🎨 **SCSS → CSS** - Compiles SCSS to standard CSS files with source maps
- 🌊 **Tailwind CSS** - Full PostCSS + Tailwind support
- 📝 **TypeScript** - Compile TS/JS to theme assets with enhanced readability
- 📦 **Global Assets** - Auto-copy pre-built libraries without processing
- 🔄 **Enhanced Dev Server** - Auto-restart, validation, and coordinated process management
- 👀 **Watch Mode** - Auto-rebuild and cleanup on changes
- 🧹 **Auto Cleanup** - Removes orphaned output files automatically
- ✨ **Auto Format** - Prettier integration with format-on-save
- 🗺️ **Source Maps** - For TypeScript, CSS, and SCSS
- 💬 **Smart Comments** - Automatic comment generation for better code readability

## Quick Start

```bash
# Install dependencies
bun install

# Authenticate with Shopify (first time only)
shopify auth login

# Development mode with watch + Shopify dev server (recommended)
bun run dev

# Production build
bun run build:prod
```

## Project Structure

```
├── src/
│   ├── scripts/                   # TypeScript modules
│   │   ├── announcementBar.ts
│   │   ├── countdown.ts
│   │   └── couponCode.ts
│   ├── globalScripts/             # Pre-built JS (copied as-is)
│   │   └── splide.min.js          # Example: Third-party library
│   ├── globalStyles/              # Pre-built CSS (copied as-is)
│   │   └── splide.min.css         # Example: Third-party styles
│   └── styles/
│       ├── global.css             # Tailwind CSS entry point
│       └── scss/                  # SCSS modules
│           ├── header/
│           │   └── desktop-header.scss
│           └── sections/
│               └── announcement-bar.scss
│
├── theme/                         # Shopify theme output
│   ├── assets/                    # JS and CSS files
│   │   ├── announcementBar.js
│   │   ├── announcementBar.js.map
│   │   ├── announcement-bar.css   # Compiled from SCSS
│   │   ├── countdown.js
│   │   ├── countdown.js.map
│   │   ├── couponCode.js
│   │   ├── couponCode.js.map
│   │   ├── desktop-header.css     # Compiled from SCSS
│   │   ├── global.css
│   │   ├── splide.min.js          # Copied from globalScripts/
│   │   └── splide.min.css         # Copied from globalStyles/
│   ├── snippets/                  # Liquid templates
│   ├── sections/                  # Shopify sections
│   ├── layout/                    # Theme layouts
│   ├── templates/                 # Page templates
│   ├── config/                    # Theme configuration
│   └── locales/                   # Translation files
│
├── dev/                           # Development server
│   ├── dev-server.ts              # Main orchestrator
│   ├── process-manager.ts         # Process lifecycle management
│   ├── logger.ts                  # Enhanced logging
│   ├── validator.ts               # Pre-dev validation
│   ├── config.ts                  # Environment configuration loader
│   ├── copy-global-assets.ts      # Global assets utility
│   └── types.ts                   # TypeScript interfaces
│
├── plugins/
│   ├── scss.plugin.ts             # SCSS compilation plugin
│   └── tailwind.plugin.ts         # Tailwind processing plugin
│
├── utils/
│   ├── file-discovery.ts          # File scanning utility
│   └── logger.ts                  # Console logging utility
│
├── build.ts                       # Build system
├── build.config.ts                # Build configuration
├── tailwind.config.ts             # Tailwind configuration
├── tsconfig.json                  # TypeScript configuration
├── shopify.theme.toml             # Shopify theme configuration
└── package.json                   # Dependencies and scripts
```

## Output Structure

| Source File                    | Output Location                    | Description                                |
| ------------------------------ | ---------------------------------- | ------------------------------------------ |
| `src/scripts/*.ts`             | `theme/assets/*.js`                | TypeScript → JavaScript (with source maps)  |
| `src/styles/*.css`             | `theme/assets/*.css`               | CSS (including Tailwind)                   |
| `src/styles/scss/**/*.scss`    | `theme/assets/*.css`               | SCSS → CSS (with inline source maps)       |
| `src/globalScripts/*.js`       | `theme/assets/*.js`                | Pre-built JS (copied as-is)                |
| `src/globalStyles/*.css`       | `theme/assets/*.css`               | Pre-built CSS (copied as-is)               |

**Examples:**

- `src/scripts/announcementBar.ts` → `theme/assets/announcementBar.js` + `.map`
- `src/styles/global.css` → `theme/assets/global.css`
- `src/styles/scss/sections/announcement-bar.scss` → `theme/assets/announcement-bar.css`
- `src/styles/scss/header/desktop-header.scss` → `theme/assets/desktop-header.css`
- `src/globalScripts/splide.min.js` → `theme/assets/splide.min.js` (copied as-is)
- `src/globalStyles/splide.min.css` → `theme/assets/splide.min.css` (copied as-is)

**Notes:**

- SCSS files compile to standard CSS with inline source maps
- Files in `globalScripts/` and `globalStyles/` are copied without any processing
- `.min.js` and `.min.css` files are protected from cleanup

## Scripts

```bash
# Development
bun run dev           # Enhanced dev server (watch + Shopify) - recommended
bun run build         # Development build
bun run build:watch   # Watch mode only
bun run build:splide  # Build splide from source (optional)

# Production
bun run build:prod    # Production build (minified)
bun run build:clean   # Clean and build

# Shopify
bun run shopify:dev   # Shopify dev server only
bun run shopify:push  # Push theme to Shopify
bun run shopify:pull  # Pull theme from Shopify

# Formatting
bun run format        # Format all source files
bun run format:check  # Check formatting
```

## CLI Options

```bash
bun run build.ts [options]

Options:
  --watch, -w       Enable watch mode
  --minify, -m      Enable minification
  --production      Production mode (minified)
  --clean           Clean output before build
  --verbose, -v     Detailed logging
  --outdir, -o      Custom output directory
  --target, -t      Target: browser | bun | node
```

## Configuration

### Build Config (`build.config.ts`)

```typescript
export const defaultConfig = {
  srcDirs: ["./src"],
  outDir: "./theme/assets", // JS/CSS output
  patterns: {
    typescript: ["**/*.ts", "**/*.tsx"],
    scss: ["**/*.scss"],
    css: ["**/*.css"],
  },
  sourcemap: true,
  minify: false,
  target: "browser",
  tailwindConfig: "./tailwind.config.ts",
};
```

### Formatting (`.prettierrc`)

All files auto-format with **2-space indentation** on save:

- TypeScript/JavaScript
- SCSS/CSS
- Liquid templates
- JSON

## SCSS Structure

SCSS files are organized by category and compile to individual CSS files:

```
src/styles/scss/
├── header/
│   └── desktop-header.scss    → theme/assets/desktop-header.css
└── sections/
    └── announcement-bar.scss  → theme/assets/announcement-bar.css
```

Each SCSS file compiles independently to a corresponding CSS file in `theme/assets/`. You can use modern `@use` syntax to share variables and mixins across files.

**Example with shared variables:**

```scss
// src/styles/scss/_variables.scss (partial, not compiled)
$primary-color: #007bff;
$spacing: 1rem;

// src/styles/scss/sections/announcement-bar.scss
@use '../variables' as *;

.announcement-bar {
  background: $primary-color;
  padding: $spacing;
}
```

## Styling Guidelines

### BEM Naming System

We strictly follow the **BEM (Block Element Modifier) Naming System** for clarity and scalability.

- **Block** – Represents a standalone component
- **Element** – Child of the block
- **Modifier** – A different version/state of a block or element

**Syntax Rules:**

| Part                     | Symbol | Usage             |
| ------------------------ | ------ | ----------------- |
| Block → Element          | `__`   | Double underscore |
| Block/Element → Modifier | `--`   | Double hyphen     |
| Word joining             | `-`    | Single hyphen     |

**Examples:**

```css
.section-banner {
}
.section-banner__title {
}
.section-banner__title--large {
}
```

### Tailwind Usage Guidelines

We use **Tailwind CSS** as the primary styling method.

- ✅ **Use Tailwind utilities wherever possible** - Tailwind should be the default styling approach
- ❌ **Avoid using square brackets `[]`** - Use them only for cases where Tailwind cannot handle dynamic values

**❌ Avoid:**

```html
<div class="w-[37px] h-[22px]"></div>
```

**✅ Instead:** Use custom CSS variables or inline `<style>` if required.

### Dynamic or Custom CSS Rules

**✅ If you need dynamic logic:**

Use `<style></style>` inside the section.

```liquid
<style>
  .hero-banner {
    padding-bottom: {{ section.settings.padding }}%;
  }
</style>
```

### Best Practices Summary

- ✅ Use Tailwind utilities as the first choice
- ✅ Use BEM for naming consistency
- ✅ Use CSS variables for theme-level styling
- ✅ Use `<style>` for dynamic values
- ✅ Use SCSS for static component-level CSS (compiles to `theme/assets/*.css`)
- ❌ Avoid Tailwind square brackets unless absolutely necessary
- ❌ Do not mix random naming conventions—BEM only

## Enhanced Dev Server

Run `bun run dev` to start the enhanced development server:

### Features

- ✅ **Auto-restart** - Processes restart on crash with exponential backoff
- ✅ **Pre-dev validation** - Checks Shopify CLI, auth, theme config, and environment
- ✅ **Global assets copy** - Auto-copies files from `globalScripts/` and `globalStyles/`
- ✅ **Coordinated processes** - BUILD watcher + Shopify dev server
- ✅ **Enhanced logging** - Color-coded, timestamped, filterable output
- ✅ **Graceful shutdown** - Clean process termination on Ctrl+C

### Configuration

Configure via `.env.development`:

```bash
# Shopify
SHOPIFY_STORE_HANDLE=your-store.myshopify.com
SHOPIFY_LIVE_RELOAD=hot-reload
SHOPIFY_OPEN=true
# SHOPIFY_ADDITIONAL_FLAGS=--nodelete  # Uncomment to prevent file deletion

# Logging
LOG_LEVEL=INFO
LOG_TIMESTAMPS=true

# Processes
AUTO_RESTART=true
MAX_RESTARTS=5
```

See `DEVELOPMENT.md` for complete configuration options.

## Global Assets

Place pre-built libraries in `src/globalScripts/` or `src/globalStyles/` and they'll be automatically copied to `theme/assets/` without any processing:

```bash
# Add a pre-built library
cp splide.min.js src/globalScripts/

# Start dev (automatically copies the file)
bun run dev

# Result: theme/assets/splide.min.js ✓
```

**Benefits:**

- No compilation overhead for pre-built files
- Preserves original minification
- Protected from cleanup (`.min.js` and `.min.css` files)

## Watch Mode Features

- **Auto-rebuild** on file changes
- **Auto-cleanup** of orphaned files
- **Auto-copy** of global assets on startup
- **Instant feedback** via colored logs

When you delete a source file, the corresponding output file is automatically removed.

## Auto-Formatting

Files are automatically formatted on save (VS Code):

- 2-space indentation
- Consistent code style
- Trailing whitespace removed
- Final newline added

**Manual formatting:**

```bash
bun run format
```

## JavaScript Output Readability

The build system automatically enhances JavaScript output files with **comprehensive documentation and formatting**:

### Features

- ✅ **JSDoc Preservation**: All JSDoc comments from TypeScript source are preserved in JavaScript output
- ✅ **Intelligent Comments**: Property-specific comments based on naming patterns
- ✅ **Section Dividers**: Automatic organization with clear section markers
- ✅ **Build Headers**: Comprehensive file headers with source information and browser compatibility
- ✅ **Access Modifier Support**: Handles private, public, and protected methods
- ✅ **Duplicate Prevention**: Smart comment deduplication for cleaner output
- ✅ **Professional Formatting**: Prettier-formatted with consistent indentation

### Example Output

```javascript
/**
 * JavaScript Output - Built from TypeScript
 *
 * Source File: scripts/couponCode.ts
 * Target Environment: Modern browsers (ES2020+)
 * Build Date: 2025-12-12T09:25:13.985Z
 *
 * IMPORTANT: This file can be edited directly if needed.
 * However, changes will be overwritten when rebuilding from TypeScript.
 * For permanent changes, edit the source TypeScript file
 *
 * Browser Compatibility: ES2020+ (Chrome 80+, Firefox 75+, Safari 13.1+, Edge 80+)
 */

class CouponCode extends HTMLElement {
  // Component name identifier
  static COMPONENT_NAME = "coupon-code";

  /**
   * Initializes the coupon code component
   * Locates the button element, extracts the coupon code, and sets up event listeners
   *
   * @private
   */
  initialize() {
    // ... well-formatted, readable code with preserved JSDoc
  }

  /**
   * Finds the button element within this component
   * Searches for the first <button> element in the component's children
   *
   * @returns The button element or null if not found
   * @private
   */
  findButtonElement() {
    // ... implementation
  }
}
```

**Benefits:**

- JavaScript files are **fully editable** and documented for quick changes
- **Team-friendly** - developers can understand code without accessing TypeScript
- **Debug-ready** - clear structure and comments make debugging easier
- **Production-ready** - minified builds still include minimal headers

See `DEVELOPMENT.md` for complete documentation on JavaScript output enhancement.

## Requirements

- **Bun** >= 1.0.0

## Dependencies

```json
{
  "devDependencies": {
    "@shopify/prettier-plugin-liquid": "^1.10.0",
    "@tailwindcss/postcss": "^4.1.18",
    "@types/bun": "latest",
    "autoprefixer": "^10.4.19",
    "concurrently": "^9.2.1",
    "cssnano": "^7.0.1",
    "postcss": "^8.4.38",
    "prettier": "^3.7.4",
    "sass": "^1.77.0",
    "tailwindcss": "^4.1.18"
  },
  "peerDependencies": {
    "typescript": "^5.0.0"
  }
}
```

## License

MIT

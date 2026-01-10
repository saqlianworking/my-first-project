/**
 * Build Configuration
 * Professional Bun Build System for Shopify Themes
 *
 * Handles SCSS, Tailwind CSS, and TypeScript bundling
 * - TypeScript/CSS → theme/assets
 * - SCSS → theme/snippets/*.css.liquid
 */

export interface CustomBuildConfig {
  /** Source directories to scan for files */
  srcDirs: string[];
  
  /** Output base directory */
  outDir: string;
  
  /** File patterns to include */
  patterns: {
    typescript: string[];
    scss: string[];
    css: string[];
  };
  
  /** Enable source maps */
  sourcemap: boolean;
  
  /** Enable minification */
  minify: boolean;
  
  /** Enable watch mode */
  watch: boolean;
  
  /** Target environment */
  target: "browser" | "bun" | "node";
  
  /** Tailwind config path (optional) */
  tailwindConfig?: string;
}

export const defaultConfig: CustomBuildConfig = {
  srcDirs: ["./src"],
  outDir: "./theme/assets",
  patterns: {
    typescript: ["**/*.ts", "**/*.tsx"],
    scss: ["**/*.scss"],
    css: ["**/*.css"],
  },
  sourcemap: true,
  minify: process.env.NODE_ENV === "production",
  watch: false,
  target: "browser", // Targets modern browsers (ES2020+)
  tailwindConfig: "./tailwind.config.ts",
};

export function defineConfig(config: Partial<CustomBuildConfig>): CustomBuildConfig {
  return { ...defaultConfig, ...config };
}

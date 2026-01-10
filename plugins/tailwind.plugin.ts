/**
 * Tailwind CSS Plugin for Bun Bundler
 * 
 * Features:
 * - PostCSS + Tailwind processing
 * - Autoprefixer support
 * - Config file detection
 * - Content path scanning
 */

import type { BunPlugin } from "bun";
import { resolve, dirname } from "path";

interface TailwindPluginOptions {
  /** Path to tailwind config file */
  configPath?: string;
  
  /** Content paths for purging */
  content?: string[];
  
  /** Enable autoprefixer */
  autoprefixer?: boolean;
  
  /** Enable minification */
  minify?: boolean;
}

export function tailwindPlugin(options: TailwindPluginOptions = {}): BunPlugin {
  const {
    configPath = "./tailwind.config.ts",
    content = ["./src/**/*.{ts,tsx,html,js,jsx}"],
    autoprefixer = true,
    minify = process.env.NODE_ENV === "production",
  } = options;

  return {
    name: "bun-tailwind-plugin",
    
    setup(build) {
      // Handle CSS files that may contain Tailwind directives
      build.onLoad({ filter: /\.css$/ }, async ({ path }) => {
        const fileContent = await Bun.file(path).text();
        
        // Check if file contains Tailwind directives (v3 or v4)
        const hasTailwindDirectives = 
          fileContent.includes("@tailwind") ||
          fileContent.includes("@import") && fileContent.includes("tailwindcss") ||
          fileContent.includes("@apply") ||
          fileContent.includes("@layer");
        
        if (!hasTailwindDirectives) {
          // Return as-is if no Tailwind directives
          return {
            contents: fileContent,
            loader: "css",
          };
        }

        try {
          // Process with PostCSS + Tailwind v4
          const postcss = (await import("postcss")).default;
          const tailwindcss = (await import("@tailwindcss/postcss")).default;
          
          // Resolve config path
          const resolvedConfigPath = resolve(configPath);
          
          // Tailwind v4: Try to load config file, or let it auto-detect
          const tailwindOptions: any = {};
          try {
            // Try to import the config file
            const configModule = await import(resolvedConfigPath + "?t=" + Date.now());
            if (configModule.default) {
              tailwindOptions.config = configModule.default;
            } else {
              // Fallback: pass the path and let Tailwind load it
              tailwindOptions.config = resolvedConfigPath;
            }
          } catch {
            // Config file doesn't exist or can't be imported, let Tailwind auto-detect
            // Tailwind v4 will look for tailwind.config.* files automatically
          }
          
          const plugins: any[] = [tailwindcss(tailwindOptions)];
          
          if (autoprefixer) {
            const autoprefixerPlugin = (await import("autoprefixer")).default;
            plugins.push(autoprefixerPlugin());
          }
          
          if (minify) {
            const cssnano = (await import("cssnano")).default;
            plugins.push(cssnano({ preset: "default" }));
          }

          const result = await postcss(plugins).process(fileContent, {
            from: path,
            to: path.replace(/\.css$/, ".out.css"),
          });

          return {
            contents: result.css,
            loader: "css",
          };
        } catch (error) {
          const err = error as Error;
          throw new Error(`[Tailwind Processing Error] ${err.message}\n  File: ${path}`);
        }
      });
    },
  };
}

export default tailwindPlugin;

/**
 * SCSS Plugin for Bun Bundler
 * 
 * Features:
 * - Compiles SCSS to CSS
 * - Source map support
 * - Import resolution
 * - Error handling with detailed messages
 */

import type { BunPlugin } from "bun";
import { dirname, resolve, basename } from "path";

interface ScssPluginOptions {
  /** Enable source maps */
  sourceMap?: boolean;
  
  /** Output style: expanded or compressed */
  style?: "expanded" | "compressed";
  
  /** Additional load paths for @import resolution */
  loadPaths?: string[];
  
  /** Silence deprecation warnings */
  silenceDeprecations?: string[];
}

export function scssPlugin(options: ScssPluginOptions = {}): BunPlugin {
  const {
    sourceMap = true,
    style = "expanded",
    loadPaths = [],
    silenceDeprecations = ["legacy-js-api"],
  } = options;

  return {
    name: "bun-scss-plugin",
    
    setup(build) {
      build.onLoad({ filter: /\.scss$/ }, async ({ path }) => {
        try {
          // Dynamically import sass to handle cases where it's not installed
          const sass = await import("sass");
          
          const result = sass.compile(path, {
            sourceMap,
            style,
            loadPaths: [dirname(path), ...loadPaths, "node_modules"],
            silenceDeprecations: silenceDeprecations as any,
          });

          let contents = result.css;
          
          // Append source map as inline comment if enabled
          if (sourceMap && result.sourceMap) {
            const sourceMapBase64 = Buffer.from(
              JSON.stringify(result.sourceMap)
            ).toString("base64");
            contents += `\n/*# sourceMappingURL=data:application/json;base64,${sourceMapBase64} */`;
          }

          return {
            contents,
            loader: "css",
          };
        } catch (error) {
          const sassError = error as Error & { 
            span?: { start?: { line: number; column: number } };
            file?: string;
          };
          
          const location = sassError.span?.start 
            ? `\n  at ${path}:${sassError.span.start.line}:${sassError.span.start.column}`
            : "";
          
          throw new Error(
            `[SCSS Compilation Error] ${sassError.message}${location}`
          );
        }
      });
    },
  };
}

export default scssPlugin;

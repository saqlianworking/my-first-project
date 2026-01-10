#!/usr/bin/env bun
/**
 * Professional Bun Build System for Shopify Themes
 *
 * Handles SCSS, Tailwind CSS, and TypeScript bundling
 * - TypeScript/CSS → theme/assets
 * - SCSS → theme/snippets/*.css.liquid
 *
 * Usage:
 *   bun run build.ts [options]
 *
 * Options:
 *   --watch, -w     Enable watch mode
 *   --minify, -m    Enable minification
 *   --production    Set NODE_ENV to production
 *   --clean         Clean output directory before build
 *   --verbose, -v   Enable verbose logging
 */

import { resolve, dirname, extname, join, basename } from "path";
import { mkdir, rm, access, readdir, stat } from "fs/promises";
import { constants } from "fs";
import type { BunPlugin } from "bun";

import { defaultConfig, type CustomBuildConfig } from "./build.config";
import { scssPlugin } from "./plugins/scss.plugin";
import { tailwindPlugin } from "./plugins/tailwind.plugin";
import { discoverFiles, groupFilesByType, type DiscoveredFile } from "./utils/file-discovery";
import { logger } from "./utils/logger";

// ============================================================================
// Types
// ============================================================================

interface BuildResult {
  file: DiscoveredFile;
  success: boolean;
  outputPath: string;
  error?: Error;
  duration: number;
}

interface BuildStats {
  total: number;
  successful: number;
  failed: number;
  duration: number;
}

// ============================================================================
// CLI Argument Parsing
// ============================================================================

function parseArgs(): Partial<CustomBuildConfig> & { clean?: boolean; verbose?: boolean } {
  const args = process.argv.slice(2);
  const config: Partial<CustomBuildConfig> & { clean?: boolean; verbose?: boolean } = {};

  for (let i = 0; i < args.length; i++) {
    const arg = args[i];

    switch (arg) {
      case "--watch":
      case "-w":
        config.watch = true;
        break;
      case "--minify":
      case "-m":
        config.minify = true;
        break;
      case "--production":
        process.env.NODE_ENV = "production";
        config.minify = true;
        break;
      case "--clean":
        config.clean = true;
        break;
      case "--verbose":
      case "-v":
        process.env.DEBUG = "true";
        config.verbose = true;
        break;
      case "--outdir":
      case "-o":
        config.outDir = args[++i];
        break;
      case "--target":
      case "-t":
        config.target = args[++i] as "browser" | "bun" | "node";
        break;
    }
  }

  return config;
}

// ============================================================================
// Build Functions
// ============================================================================

/**
 * Ensures the output directory exists
 */
async function ensureOutputDir(filePath: string): Promise<void> {
  const dir = dirname(filePath);
  await mkdir(dir, { recursive: true });
}

/**
 * Gets the output path for a source file
 */
function getOutputPath(sourcePath: string, config: CustomBuildConfig): string | null {
  const ext = extname(sourcePath).toLowerCase();
  const nameWithoutExt = sourcePath.split('/').pop()?.replace(ext, '') || '';

  // Skip SCSS partials
  if (nameWithoutExt.startsWith('_')) {
    return null;
  }

  if (ext === '.scss') {
    const outputDir = resolve(dirname(config.outDir), "snippets");
    return resolve(outputDir, `${nameWithoutExt}.css.liquid`);
  } else if (ext === '.css' || ext === '.ts' || ext === '.tsx') {
    const outputDir = resolve(config.outDir);
    const outputExt = (ext === '.ts' || ext === '.tsx') ? '.js' : '.css';
    return resolve(outputDir, `${nameWithoutExt}${outputExt}`);
  }

  return null;
}

/**
 * Removes the output file for a deleted source file
 */
async function removeOutputFile(sourcePath: string, config: CustomBuildConfig): Promise<void> {
  const outputPath = getOutputPath(sourcePath, config);

  if (!outputPath) return;

  try {
    await rm(outputPath, { force: true });

    // Also remove source map if it exists
    const sourceMapPath = `${outputPath}.map`;
    await rm(sourceMapPath, { force: true });

    logger.info(`Removed: ${outputPath}`);
  } catch (error) {
    // Ignore errors if file doesn't exist
  }
}

/**
 * Cleans up orphaned output files (files without corresponding source files)
 */
async function cleanOrphanedFiles(builtFiles: Set<string>, config: CustomBuildConfig): Promise<void> {
  const outputDirs = [
    { dir: resolve(config.outDir), extensions: ['.js', '.css'] },
    { dir: resolve(dirname(config.outDir), 'snippets'), extensions: ['.css.liquid'] },
  ];

  for (const { dir, extensions } of outputDirs) {
    try {
      const files = await readdir(dir);

      for (const file of files) {
        // Skip source map files for now
        if (file.endsWith('.map')) continue;

        // Skip pre-built minified files (from globalScripts/globalStyles)
        if (file.endsWith('.min.js') || file.endsWith('.min.css')) continue;

        // Check if this output file was built in this run
        const fullPath = resolve(dir, file);
        const hasExtension = extensions.some(ext => file.endsWith(ext));

        if (hasExtension && !builtFiles.has(fullPath)) {
          await rm(fullPath, { force: true });
          // Also remove source map
          await rm(`${fullPath}.map`, { force: true });
          logger.debug(`Removed orphaned file: ${file}`);
        }
      }
    } catch (error) {
      // Directory might not exist, ignore
    }
  }
}

/**
 * Formats JavaScript code with Prettier
 */
async function formatJavaScript(code: string, filePath: string): Promise<string> {
  try {
    const prettier = await import("prettier");
    const formatted = await prettier.format(code, {
      parser: "babel",
      semi: true,
      singleQuote: false,
      tabWidth: 2,
      useTabs: false,
      trailingComma: "es5",
      printWidth: 100,
      arrowParens: "avoid",
      endOfLine: "lf",
    });
    
    // Add blank lines before methods after Prettier formatting
    return addBlankLinesBeforeMethods(formatted);
  } catch (error) {
    // If Prettier fails, return original code
    logger.debug(`Prettier formatting failed for ${filePath}, using original output`);
    return code;
  }
}

/**
 * Adds blank lines before methods/functions for better readability
 */
function addBlankLinesBeforeMethods(code: string): string {
  const lines = code.split("\n");
  const result: string[] = [];
  
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const trimmed = line.trim();
    
    // Detect method patterns: methodName(), static methodName(), async methodName()
    // Match methods with or without leading whitespace
    const isMethod = 
      (trimmed.match(/^\w+\([^)]*\)\s*{/) && 
       !trimmed.startsWith("if") && 
       !trimmed.startsWith("for") && 
       !trimmed.startsWith("while") && 
       !trimmed.startsWith("switch") && 
       !trimmed.startsWith("catch") && 
       !trimmed.startsWith("else") &&
       !trimmed.startsWith("try")) ||
      trimmed.match(/^static\s+\w+\([^)]*\)\s*{/) ||
      trimmed.match(/^async\s+\w+\([^)]*\)\s*{/) ||
      trimmed.match(/^static\s+async\s+\w+\([^)]*\)\s*{/);
    
    if (isMethod && i > 0) {
      const prevLine = result.length > 0 ? result[result.length - 1]?.trim() : "";
      // Add blank line if previous line is not already blank and not a comment
      if (prevLine && !prevLine.startsWith("//") && prevLine !== "") {
        result.push("");
      }
    }
    
    result.push(line);
  }
  
  return result.join("\n");
}

/**
 * Extracts JSDoc comments and their associated code elements from TypeScript source
 */
async function extractJSDocComments(sourcePath: string): Promise<Map<string, string>> {
  const jsdocMap = new Map<string, string>();

  try {
    const sourceContent = await Bun.file(sourcePath).text();
    const lines = sourceContent.split("\n");

    let currentJsdoc: string[] = [];
    let inJsdoc = false;

    for (let i = 0; i < lines.length; i++) {
      const line = lines[i];
      const trimmed = line.trim();

      // Start of JSDoc comment
      if (trimmed.startsWith("/**")) {
        inJsdoc = true;
        currentJsdoc = [line];
      }
      // Inside JSDoc comment
      else if (inJsdoc) {
        currentJsdoc.push(line);

        // End of JSDoc comment
        if (trimmed.endsWith("*/")) {
          inJsdoc = false;

          // Find the next non-empty, non-comment line (the code element this JSDoc describes)
          for (let j = i + 1; j < lines.length; j++) {
            const nextLine = lines[j];
            const nextTrimmed = nextLine.trim();

            // Skip empty lines and decorator lines
            if (!nextTrimmed || nextTrimmed.startsWith("@") || nextTrimmed.startsWith("//")) {
              continue;
            }

            // Extract the signature/identifier from the line
            // Handle various patterns: methods, properties, classes, etc.
            let identifier = "";

            // Class definition
            if (nextTrimmed.match(/^(export\s+)?(class|interface|type)\s+(\w+)/)) {
              const match = nextTrimmed.match(/(?:class|interface|type)\s+(\w+)/);
              identifier = match ? match[1] : "";
            }
            // Method/function definition (including access modifiers, static, async, etc.)
            else if (nextTrimmed.match(/^(private\s+|public\s+|protected\s+)?(static\s+)?(async\s+)?(\w+)\s*\(/)) {
              const match = nextTrimmed.match(/(?:private\s+|public\s+|protected\s+)?(?:static\s+)?(?:async\s+)?(\w+)\s*\(/);
              identifier = match ? match[1] : "";
            }
            // Property definition (including access modifiers)
            else if (nextTrimmed.match(/^(private\s+|public\s+|protected\s+)?(static\s+)?(readonly\s+)?(\w+)\s*[:=]/)) {
              const match = nextTrimmed.match(/(?:private\s+|public\s+|protected\s+)?(?:static\s+)?(?:readonly\s+)?(\w+)\s*[:=]/);
              identifier = match ? match[1] : "";
            }
            // Constructor
            else if (nextTrimmed.startsWith("constructor")) {
              identifier = "constructor";
            }
            // Lifecycle methods
            else if (nextTrimmed.match(/^(connectedCallback|disconnectedCallback|adoptedCallback|attributeChangedCallback)\s*\(/)) {
              const match = nextTrimmed.match(/^(\w+)\s*\(/);
              identifier = match ? match[1] : "";
            }

            // Store the JSDoc with its identifier
            if (identifier) {
              const jsdocText = currentJsdoc.join("\n");
              jsdocMap.set(identifier, jsdocText);
            }

            break;
          }

          currentJsdoc = [];
        }
      }
    }
  } catch (error) {
    logger.debug(`Failed to extract JSDoc comments from ${sourcePath}: ${error}`);
  }

  return jsdocMap;
}

/**
 * Adds JSDoc comments, inline comments, and section dividers to JavaScript code for better readability
 */
function enhanceCodeWithComments(
  code: string,
  sourcePath: string,
  jsdocComments?: Map<string, string>
): string {
  let enhanced = code;
  const lines = enhanced.split("\n");
  const enhancedLines: string[] = [];
  let lastSection = "";
  let lastStaticCommentType = "";
  let staticPropertyGroupStarted = false;
  let hasSeenStaticProperties = false;

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const trimmed = line.trim();
    const indent = line.match(/^(\s*)/)?.[1] || "";

    // Add section divider before class definition
    if (trimmed.startsWith("class ") && trimmed.includes("extends")) {
      if (lastSection !== "class") {
        enhancedLines.push("");
        enhancedLines.push("// ============================================================================");
        enhancedLines.push("// Web Component Class Definition");
        enhancedLines.push("// ============================================================================");
        enhancedLines.push("");
        lastSection = "class";
        staticPropertyGroupStarted = false;
        lastStaticCommentType = "";
      }
    }

    // Inject JSDoc comment before constructor
    if (trimmed === "constructor() {" && i > 0) {
      const prevLine = enhancedLines[enhancedLines.length - 1]?.trim();
      if (prevLine && !prevLine.startsWith("//") && !prevLine.startsWith("*")) {
        // Check if we have JSDoc for constructor
        if (jsdocComments?.has("constructor")) {
          const jsdoc = jsdocComments.get("constructor")!;
          enhancedLines.push("");
          enhancedLines.push(jsdoc);
        } else {
          // Fallback to generic comment
          enhancedLines.push("");
          enhancedLines.push(`${indent}// Constructor - Initializes component instance`);
          enhancedLines.push("");
        }
        staticPropertyGroupStarted = false;
        lastStaticCommentType = "";
      }
    }

    // Add section divider before customElements.define
    if (trimmed.includes("customElements.define")) {
      if (lastSection !== "registration") {
        enhancedLines.push("");
        enhancedLines.push("// ============================================================================");
        enhancedLines.push("// Component Registration");
        enhancedLines.push("// ============================================================================");
        enhancedLines.push("");
        lastSection = "registration";
        staticPropertyGroupStarted = false;
        lastStaticCommentType = "";
      }
    }

    // Add helpful comments for static properties (grouped)
    if (trimmed.startsWith("static ") && trimmed.includes("=")) {
      const propName = trimmed.match(/static\s+(\w+)/)?.[1];
      if (propName && !trimmed.includes("//")) {
        const prevLine = enhancedLines[enhancedLines.length - 1]?.trim();
        const prevLineIsComment = prevLine?.startsWith("//") || prevLine?.startsWith("*");
        
        // Determine comment type based on property name
        // Order matters: more specific patterns should be checked first
        let commentType = "";
        let commentText = "";
        
        if (propName.includes("COMPONENT_NAME")) {
          commentType = "identifier";
          commentText = "Component name identifier";
        } else if (propName.includes("SELECTOR")) {
          commentType = "selector";
          commentText = "CSS selector for component elements";
        } else if (propName.includes("BREAKPOINT")) {
          commentType = "breakpoint";
          commentText = "Responsive breakpoint configuration";
        } else if (propName.includes("DATA_ATTRIBUTES") || propName.includes("ATTRIBUTES")) {
          commentType = "attributes";
          commentText = "Data attribute mappings";
        } else if (propName.includes("DEFAULT_SLIDER_OPTIONS") || propName.includes("DEFAULT_OPTIONS")) {
          commentType = "default-options";
          commentText = "Default slider configuration options";
        } else if (propName.includes("PER_MOVE") || propName.includes("PER_PAGE")) {
          commentType = "behavior";
          commentText = "Slider behavior configuration";
        } else if (propName.includes("SPEED")) {
          commentType = "behavior";
          commentText = "Slider behavior configuration";
        } else if (propName.includes("DURATION") || propName.includes("TIMEOUT") || propName.includes("INTERVAL")) {
          commentType = "timing";
          commentText = "Timing/duration configuration (milliseconds)";
        } else if (propName.includes("FIXED_WIDTH") || propName.includes("WIDTH") || propName.includes("HEIGHT")) {
          commentType = "dimension";
          commentText = "Dimension/style configuration";
        } else if (propName.includes("DEFAULT_")) {
          commentType = "default";
          commentText = "Default configuration value";
        } else if (propName.includes("OPTIONS")) {
          commentType = "options";
          commentText = "Configuration options";
        } else {
          commentType = "property";
          commentText = "Static property";
        }
        
        // Check if a comment of this type was recently added (within last 5 lines, skipping braces)
        let recentCommentOfSameType = false;
        let linesChecked = 0;
        for (let j = enhancedLines.length - 1; j >= 0 && linesChecked < 5; j--) {
          const recentLine = enhancedLines[j]?.trim();
          // Skip empty lines and closing braces
          if (recentLine && recentLine !== "}" && recentLine !== "{") {
            linesChecked++;
            if (recentLine.startsWith("//") && recentLine.includes(commentText)) {
              recentCommentOfSameType = true;
              break;
            }
            // If we hit a static property that's not commented, stop looking
            if (recentLine.match(/^\s+static\s+\w+/) && !recentLine.startsWith("//")) {
              break;
            }
          }
        }
        
        // Add comment only if:
        // 1. Previous line is not already a comment
        // 2. This is a different comment type than the last one (to avoid duplicates for same type)
        // 3. Or this is the first static property in a group
        // 4. And we haven't recently added a comment of the same type
        const shouldAddComment = !prevLineIsComment && 
          !recentCommentOfSameType &&
          (commentType !== lastStaticCommentType || !staticPropertyGroupStarted);
        
        if (shouldAddComment) {
          enhancedLines.push(`${indent}// ${commentText}`);
          lastStaticCommentType = commentType;
          staticPropertyGroupStarted = true;
          hasSeenStaticProperties = true;
        }
      } else {
        // Reset tracking when we encounter a commented static property
        staticPropertyGroupStarted = false;
        lastStaticCommentType = "";
      }
    } else if (trimmed && !trimmed.startsWith("static ") && !trimmed.startsWith("//")) {
      // Detect instance properties (non-static class properties)
      const isInstanceProperty = trimmed.match(/^\s+\w+\s*=\s*/) && 
                                 !trimmed.includes("(") && 
                                 !trimmed.includes("constructor") &&
                                 !trimmed.includes("function") &&
                                 !trimmed.includes("static");
      
      if (isInstanceProperty) {
        // Check if we've already added the Instance Properties divider
        let alreadyHasInstanceDivider = false;
        for (let j = enhancedLines.length - 1; j >= Math.max(0, enhancedLines.length - 5); j--) {
          if (enhancedLines[j]?.includes("Instance Properties")) {
            alreadyHasInstanceDivider = true;
            break;
          }
        }
        
        // Look back through all lines to see if we had any static properties
        let foundStaticProperty = false;
        for (let j = enhancedLines.length - 1; j >= 0; j--) {
          const recentLine = enhancedLines[j];
          const recentLineTrimmed = recentLine?.trim();
          // Check if line contains "static" and is not a comment
          if (recentLine && 
              recentLine.includes("static") && 
              !recentLineTrimmed?.startsWith("//") &&
              recentLineTrimmed?.startsWith("static")) {
            foundStaticProperty = true;
            break;
          }
          // Stop looking if we hit the class definition
          if (recentLine?.includes("class ") || recentLine?.includes("extends")) {
            break;
          }
        }
        
        if (!alreadyHasInstanceDivider && foundStaticProperty) {
          // Add section divider before instance properties (after static properties)
          enhancedLines.push("");
          enhancedLines.push(`${indent}// Instance Properties`);
          enhancedLines.push("");
        }
        staticPropertyGroupStarted = false;
        lastStaticCommentType = "";
        hasSeenStaticProperties = false; // Reset after adding divider
      } else if (staticPropertyGroupStarted && !trimmed.match(/^\s+\w+\s*=/)) {
        // Reset static property tracking when we move to non-property code
        // But keep hasSeenStaticProperties true so we can detect instance properties later
        staticPropertyGroupStarted = false;
        lastStaticCommentType = "";
        // Don't reset hasSeenStaticProperties here - we need it for instance property detection
      }
    }

    // Add blank line and JSDoc before methods/functions for readability
    // Match patterns: methodName(), static methodName(), async methodName(), static async methodName()
    // Check against trimmed line (whitespace removed), and filter out control flow statements
    const isMethod =
      (trimmed.match(/^\w+\([^)]*\)\s*{/) &&
       !trimmed.startsWith("if") &&
       !trimmed.startsWith("for") &&
       !trimmed.startsWith("while") &&
       !trimmed.startsWith("switch") &&
       !trimmed.startsWith("catch") &&
       !trimmed.startsWith("else") &&
       !trimmed.startsWith("try")) ||
      trimmed.match(/^static\s+\w+\([^)]*\)\s*{/) ||
      trimmed.match(/^async\s+\w+\([^)]*\)\s*{/) ||
      trimmed.match(/^static\s+async\s+\w+\([^)]*\)\s*{/);

    if (isMethod) {
      // Extract method name for JSDoc lookup
      let methodName = "";
      const methodMatch = trimmed.match(/(?:static\s+)?(?:async\s+)?(\w+)\s*\(/);
      if (methodMatch) {
        methodName = methodMatch[1];
      }

      // Check the last line that was added (before we add the current method line)
      const lastAddedLine = enhancedLines.length > 0 ? enhancedLines[enhancedLines.length - 1]?.trim() : "";

      // Add JSDoc if available, otherwise add blank line
      if (lastAddedLine &&
          !lastAddedLine.startsWith("//") &&
          !lastAddedLine.startsWith("*") &&
          lastAddedLine !== "") {

        // Try to inject JSDoc comment
        if (jsdocComments && methodName && jsdocComments.has(methodName)) {
          const jsdoc = jsdocComments.get(methodName)!;
          enhancedLines.push("");
          enhancedLines.push(jsdoc);
        } else {
          // Just add blank line for readability
          enhancedLines.push("");
        }
      }
    }

    // Add comments for method groups
    if (trimmed.match(/^\w+\([^)]*\)\s*{/) && !trimmed.includes("constructor")) {
      const methodName = trimmed.match(/(\w+)\s*\(/)?.[1];
      if (methodName) {
        const prevLine = enhancedLines[enhancedLines.length - 1]?.trim();
        // Add comment if method name suggests a group change
        if (
          prevLine &&
          !prevLine.startsWith("//") &&
          (methodName.startsWith("initialize") ||
            methodName.startsWith("build") ||
            methodName.startsWith("get") ||
            methodName.startsWith("add") ||
            methodName.startsWith("log"))
        ) {
          // Check if we need a section divider
          if (methodName.startsWith("initialize") && lastSection !== "initialization") {
            enhancedLines.push("");
            enhancedLines.push(`${indent}// ============================================================================`);
            enhancedLines.push(`${indent}// Initialization Methods`);
            enhancedLines.push(`${indent}// ============================================================================`);
            enhancedLines.push("");
            lastSection = "initialization";
          } else if (methodName.startsWith("build") && lastSection !== "build") {
            enhancedLines.push("");
            enhancedLines.push(`${indent}// ============================================================================`);
            enhancedLines.push(`${indent}// Configuration Building Methods`);
            enhancedLines.push(`${indent}// ============================================================================`);
            enhancedLines.push("");
            lastSection = "build";
          } else if (methodName.startsWith("get") && lastSection !== "getters") {
            enhancedLines.push("");
            enhancedLines.push(`${indent}// ============================================================================`);
            enhancedLines.push(`${indent}// Getter Methods`);
            enhancedLines.push(`${indent}// ============================================================================`);
            enhancedLines.push("");
            lastSection = "getters";
          } else if (methodName.startsWith("log") && lastSection !== "logging") {
            enhancedLines.push("");
            enhancedLines.push(`${indent}// ============================================================================`);
            enhancedLines.push(`${indent}// Logging Utilities`);
            enhancedLines.push(`${indent}// ============================================================================`);
            enhancedLines.push("");
            lastSection = "logging";
          }
        }
      }
    }

    enhancedLines.push(line);
  }

  return enhancedLines.join("\n");
}

/**
 * Adds a header comment to JavaScript output with build information
 */
function addBuildHeader(
  code: string,
  sourcePath: string,
  config: CustomBuildConfig
): string {
  const buildDate = new Date().toISOString();
  const targetInfo =
    config.target === "browser"
      ? "Modern browsers (ES2020+)"
      : config.target === "node"
      ? "Node.js"
      : "Bun runtime";

  const header = `/**
 * JavaScript Output - Built from TypeScript
 * 
 * Source File: ${sourcePath}
 * Target Environment: ${targetInfo}
 * Build Date: ${buildDate}
 * 
 * IMPORTANT: This file can be edited directly if needed.
 * However, changes will be overwritten when rebuilding from TypeScript.
 * For permanent changes, edit the source TypeScript file: ${sourcePath}
 * 
 * Browser Compatibility: ES2020+ (Chrome 80+, Firefox 75+, Safari 13.1+, Edge 80+)
 */

`;

  // Remove existing source comment if present
  const cleanedCode = code.replace(/^\/\/ src\/.*$/m, "").trim();

  return header + cleanedCode;
}

/**
 * Builds a single TypeScript file
 */
async function buildTypeScriptFile(
  file: DiscoveredFile,
  config: CustomBuildConfig,
  plugins: BunPlugin[]
): Promise<BuildResult> {
  const startTime = performance.now();
  const outputDir = resolve(config.outDir);

  try {
    await ensureOutputDir(join(outputDir, "placeholder"));

    const result = await Bun.build({
      entrypoints: [file.absolutePath],
      outdir: outputDir,
      target: config.target,
      minify: config.minify,
      sourcemap: config.sourcemap ? "linked" : "none",
      splitting: false,
      plugins,
      naming: "[name].[ext]",
      external: ["bun:*"], // Externalize bun built-ins
      // Preserve comments when not minifying
      ...(config.minify ? {} : { format: "esm" }),
    });

    if (!result.success) {
      const errorMessages = result.logs
        .filter(log => log.level === "error")
        .map(log => log.message)
        .join("\n");

      throw new Error(errorMessages || "Build failed with unknown error");
    }

    const outputPath = resolve(outputDir, `${file.name}.js`);

    // Post-process: Format and ensure proper indentation and comments
    if (!config.minify) {
      try {
        // Extract JSDoc comments from the TypeScript source
        const jsdocComments = await extractJSDocComments(file.absolutePath);

        const outputContent = await Bun.file(outputPath).text();

        // Enhance code with inline comments and JSDoc for better readability
        const enhancedCode = enhanceCodeWithComments(
          outputContent,
          file.relativePath,
          jsdocComments
        );

        // Add build header with source information
        const contentWithHeader = addBuildHeader(
          enhancedCode,
          file.relativePath,
          config
        );

        // Format with Prettier for consistent indentation
        const formattedContent = await formatJavaScript(
          contentWithHeader,
          outputPath
        );

        await Bun.write(outputPath, formattedContent);
      } catch (formatError) {
        // Log but don't fail the build if formatting fails
        logger.debug(`Failed to format ${outputPath}: ${formatError}`);
      }
    } else {
      // Even when minified, add a minimal header
      try {
        const outputContent = await Bun.file(outputPath).text();
        const minifiedHeader = `/* Built from ${file.relativePath} - ${new Date().toISOString()} */\n`;
        await Bun.write(outputPath, minifiedHeader + outputContent);
      } catch (error) {
        // Ignore errors for minified builds
      }
    }

    return {
      file,
      success: true,
      outputPath,
      duration: performance.now() - startTime,
    };
  } catch (error) {
    return {
      file,
      success: false,
      outputPath: "",
      error: error as Error,
      duration: performance.now() - startTime,
    };
  }
}

/**
 * Builds a single SCSS file
 */
async function buildScssFile(
  file: DiscoveredFile,
  config: CustomBuildConfig
): Promise<BuildResult> {
  const startTime = performance.now();
  const outputDir = resolve(config.outDir);
  const outputPath = resolve(outputDir, `${file.name}.css`);

  try {
    await ensureOutputDir(outputPath);

    const sass = await import("sass");

    const result = sass.compile(file.absolutePath, {
      style: config.minify ? "compressed" : "expanded",
      sourceMap: config.sourcemap,
      loadPaths: [dirname(file.absolutePath), "node_modules"],
    });

    // Write plain CSS without Liquid tags
    let cssContent = result.css;

    // Append source map as inline comment if enabled
    if (config.sourcemap && result.sourceMap) {
      const sourceMapBase64 = Buffer.from(
        JSON.stringify(result.sourceMap)
      ).toString("base64");
      cssContent += `\n/*# sourceMappingURL=data:application/json;base64,${sourceMapBase64} */`;
    }

    await Bun.write(outputPath, cssContent);

    return {
      file,
      success: true,
      outputPath,
      duration: performance.now() - startTime,
    };
  } catch (error) {
    return {
      file,
      success: false,
      outputPath: "",
      error: error as Error,
      duration: performance.now() - startTime,
    };
  }
}

/**
 * Builds a single CSS file (with Tailwind support)
 */
async function buildCssFile(
  file: DiscoveredFile,
  config: CustomBuildConfig,
  plugins: BunPlugin[]
): Promise<BuildResult> {
  const startTime = performance.now();
  const outputDir = resolve(config.outDir);
  const outputPath = resolve(outputDir, `${file.name}.css`);

  try {
    await ensureOutputDir(outputPath);

    const content = await Bun.file(file.absolutePath).text();

    // Check if it needs Tailwind processing (v3 or v4)
    const needsTailwind =
      content.includes("@tailwind") ||
      (content.includes("@import") && content.includes("tailwindcss")) ||
      content.includes("@apply") ||
      content.includes("@layer");

    let processedCss: string;

    if (needsTailwind) {
      // Process with PostCSS + Tailwind v4
      const postcss = (await import("postcss")).default;
      const tailwindcss = (await import("@tailwindcss/postcss")).default;

      // Resolve config path
      const tailwindConfigPath = config.tailwindConfig 
        ? resolve(config.tailwindConfig)
        : resolve("./tailwind.config.ts");

      // Tailwind v4: Try to load config file with cache busting
      const tailwindOptions: any = {};
      try {
        // Clear module cache to force fresh config load
        try {
          const moduleId = Bun.resolveSync(tailwindConfigPath, process.cwd());
          if (typeof require !== 'undefined' && require.cache && require.cache[moduleId]) {
            delete require.cache[moduleId];
          }
        } catch {
          // Ignore cache clearing errors
        }
        
        // Use timestamp query param to bust cache and force reload
        const cacheBuster = `?t=${Date.now()}&v=${Math.random()}`;
        const configUrl = tailwindConfigPath + cacheBuster;
        
        // Import fresh config
        const configModule = await import(configUrl);
        if (configModule.default) {
          tailwindOptions.config = configModule.default;
          logger.debug(`Loaded Tailwind config from ${tailwindConfigPath}`);
        } else {
          // Fallback: pass the path and let Tailwind load it
          tailwindOptions.config = tailwindConfigPath;
          logger.debug(`Passing Tailwind config path: ${tailwindConfigPath}`);
        }
      } catch (error) {
        // Config file doesn't exist or can't be imported, let Tailwind auto-detect
        // Tailwind v4 will look for tailwind.config.* files automatically
        logger.debug(`Could not load Tailwind config, using auto-detect: ${error}`);
      }

      const postcssPlugins: any[] = [tailwindcss(tailwindOptions)];

      // Add autoprefixer if available
      try {
        const autoprefixer = (await import("autoprefixer")).default;
        postcssPlugins.push(autoprefixer());
      } catch {
        // Autoprefixer not available, skip
      }

      // Add minification if enabled
      if (config.minify) {
        try {
          const cssnano = (await import("cssnano")).default;
          postcssPlugins.push(cssnano({ preset: "default" }));
        } catch {
          // cssnano not available, skip minification
        }
      }

      const result = await postcss(postcssPlugins).process(content, {
        from: file.absolutePath,
        to: outputPath,
      });

      processedCss = result.css;
    } else {
      // Just copy/minify the CSS without Tailwind
      processedCss = content;

      if (config.minify) {
        // Basic CSS minification
        processedCss = processedCss
          .replace(/\/\*[\s\S]*?\*\//g, "") // Remove comments
          .replace(/\s+/g, " ") // Collapse whitespace
          .replace(/\s*([{}:;,])\s*/g, "$1") // Remove space around punctuation
          .trim();
      }
    }

    await Bun.write(outputPath, processedCss);

    return {
      file,
      success: true,
      outputPath,
      duration: performance.now() - startTime,
    };
  } catch (error) {
    return {
      file,
      success: false,
      outputPath: "",
      error: error as Error,
      duration: performance.now() - startTime,
    };
  }
}

/**
 * Finds SCSS files that import a given partial file
 */
async function findScssDependents(
  partialPath: string,
  allScssFiles: DiscoveredFile[]
): Promise<DiscoveredFile[]> {
  const dependents: DiscoveredFile[] = [];
  const partialName = basename(partialPath, ".scss");
  const partialNameWithoutUnderscore = partialName.replace(/^_/, "");
  const partialDir = dirname(partialPath);
  const normalizedPartial = resolve(partialPath);

  for (const scssFile of allScssFiles) {
    // Skip the partial itself
    if (scssFile.absolutePath === partialPath) continue;

    try {
      const content = await Bun.file(scssFile.absolutePath).text();
      
      // Check for @import or @use statements that reference this partial
      // SCSS allows imports without .scss extension and without _ prefix
      const importPatterns = [
        // @import "path/to/file" or @import 'path/to/file'
        new RegExp(`@import\\s+["']([^"']*)["']`, "g"),
        // @use "path/to/file" or @use 'path/to/file'
        new RegExp(`@use\\s+["']([^"']*)["']`, "g"),
      ];

      for (const pattern of importPatterns) {
        const matches = content.matchAll(pattern);
        for (const match of matches) {
          const importPath = match[1];
          
          // Skip node_modules imports
          if (importPath.includes("node_modules") || importPath.startsWith("~")) {
            continue;
          }

          // Extract the filename from the import path
          const importFileName = basename(importPath, ".scss");
          const importFileNameWithoutUnderscore = importFileName.replace(/^_/, "");
          
          // Check if the import matches our partial (with or without _ prefix, with or without .scss)
          if (
            importFileName === partialName ||
            importFileName === `_${partialNameWithoutUnderscore}` ||
            importFileNameWithoutUnderscore === partialNameWithoutUnderscore
          ) {
            // Try to resolve the import path to see if it matches
            try {
              const scssFileDir = dirname(scssFile.absolutePath);
              const resolvedImport = resolve(scssFileDir, importPath);
              
              // Try various possible paths
              const possiblePaths = [
                resolvedImport,
                resolve(scssFileDir, `${importPath}.scss`),
                resolve(scssFileDir, `_${importPath}.scss`),
                resolve(partialDir, `${importFileName}.scss`),
                resolve(partialDir, `_${importFileName}.scss`),
              ];

              if (possiblePaths.some(path => resolve(path) === normalizedPartial)) {
                dependents.push(scssFile);
                break;
              }
            } catch {
              // If resolution fails, check by name match
              if (importFileNameWithoutUnderscore === partialNameWithoutUnderscore) {
                dependents.push(scssFile);
                break;
              }
            }
          }
        }
      }
    } catch (error) {
      // Skip files that can't be read
      logger.debug(`Could not check dependencies for ${scssFile.absolutePath}: ${error}`);
    }
  }

  return dependents;
}

/**
 * Checks if a file needs to be rebuilt by comparing modification times
 */
async function needsRebuild(sourcePath: string, outputPath: string): Promise<boolean> {
  try {
    const sourceStat = await stat(sourcePath);
    const outputStat = await stat(outputPath);
    
    // Rebuild if source is newer than output
    return sourceStat.mtimeMs > outputStat.mtimeMs;
  } catch {
    // If output doesn't exist, rebuild is needed
    return true;
  }
}

/**
 * Main build function
 * @param config Build configuration
 * @param filesToBuild Optional: specific files to build. If not provided, builds all files.
 * @param forceRebuild Optional: force rebuild even if output is newer than source (for Tailwind CSS when Liquid files change)
 */
async function build(
  config: CustomBuildConfig,
  filesToBuild?: DiscoveredFile[],
  forceRebuild: boolean = false
): Promise<BuildStats> {
  const buildStartTime = performance.now();
  const results: BuildResult[] = [];
  const builtFiles = new Set<string>();

  logger.section("Bun Build System");
  logger.info(`Target: ${config.target}`);
  logger.info(`Minify: ${config.minify}`);
  logger.info(`Source Maps: ${config.sourcemap}`);
  logger.info(`Output: ${resolve(config.outDir)}`);

  // Discover files
  logger.section("Discovering Files");
  const allFiles = await discoverFiles({
    srcDirs: config.srcDirs,
    typescriptPatterns: config.patterns.typescript,
    scssPatterns: config.patterns.scss,
    cssPatterns: config.patterns.css,
  });

  // Filter to only build specified files, or build all if none specified
  let files: DiscoveredFile[];
  if (filesToBuild && filesToBuild.length > 0) {
    // Build only the specified files
    const filesToBuildPaths = new Set(filesToBuild.map(f => f.absolutePath));
    files = allFiles.filter(f => filesToBuildPaths.has(f.absolutePath));
    logger.info(`Building ${files.length} file(s) (incremental build)`);
  } else {
    // Build all files
    files = allFiles;
    logger.info(`Building all ${files.length} file(s)`);
  }

  const groupedFiles = groupFilesByType(files);
  const allGroupedFiles = groupFilesByType(allFiles);

  logger.info(`Found ${files.length} files to process`);
  logger.debug(`  TypeScript: ${groupedFiles.typescript?.length || 0}`);
  logger.debug(`  SCSS: ${groupedFiles.scss?.length || 0}`);
  logger.debug(`  CSS: ${groupedFiles.css?.length || 0}`);

  // Initialize plugins
  const plugins: BunPlugin[] = [
    scssPlugin({ 
      sourceMap: config.sourcemap,
      style: config.minify ? "compressed" : "expanded",
    }),
    tailwindPlugin({
      configPath: config.tailwindConfig,
      minify: config.minify,
    }),
  ];

  // Build TypeScript files
  if (groupedFiles.typescript?.length) {
    logger.section("Building TypeScript");

    for (const file of groupedFiles.typescript) {
      const outputPath = getOutputPath(file.absolutePath, config);
      
      // Check if rebuild is needed (only for incremental builds)
      if (filesToBuild && outputPath) {
        const needsBuild = await needsRebuild(file.absolutePath, outputPath);
        if (!needsBuild) {
          logger.debug(`Skipping ${file.relativePath} (up to date)`);
          continue;
        }
      }

      const result = await buildTypeScriptFile(file, config, plugins);
      results.push(result);

      if (result.success) {
        logger.file("compile", result.outputPath);
        builtFiles.add(result.outputPath);
      } else {
        logger.error(`Failed: ${file.relativePath}`, result.error);
      }
    }
  }

  // Build SCSS files
  if (groupedFiles.scss?.length) {
    logger.section("Building SCSS");

    for (const file of groupedFiles.scss) {
      const outputPath = getOutputPath(file.absolutePath, config);
      
      // Check if rebuild is needed (only for incremental builds)
      if (filesToBuild && outputPath) {
        const needsBuild = await needsRebuild(file.absolutePath, outputPath);
        if (!needsBuild) {
          logger.debug(`Skipping ${file.relativePath} (up to date)`);
          continue;
        }
      }

      const result = await buildScssFile(file, config);
      results.push(result);

      if (result.success) {
        logger.file("compile", result.outputPath);
        builtFiles.add(result.outputPath);
      } else {
        logger.error(`Failed: ${file.relativePath}`, result.error);
      }
    }
  }

  // Build CSS files
  if (groupedFiles.css?.length) {
    logger.section("Building CSS");

    for (const file of groupedFiles.css) {
      const outputPath = getOutputPath(file.absolutePath, config);
      
      // Check if rebuild is needed (only for incremental builds)
      // Skip check if forceRebuild is true (e.g., when Liquid files change)
      if (filesToBuild && outputPath && !forceRebuild) {
        const needsBuild = await needsRebuild(file.absolutePath, outputPath);
        if (!needsBuild) {
          logger.debug(`Skipping ${file.relativePath} (up to date)`);
          continue;
        }
      }

      const result = await buildCssFile(file, config, plugins);
      results.push(result);

      if (result.success) {
        logger.file("compile", result.outputPath);
        builtFiles.add(result.outputPath);
      } else {
        logger.error(`Failed: ${file.relativePath}`, result.error);
      }
    }
  }

  // Clean up orphaned output files (only during full builds, not incremental)
  if (!filesToBuild || filesToBuild.length === 0) {
    await cleanOrphanedFiles(builtFiles, config);
  }

  // Calculate stats
  const stats: BuildStats = {
    total: results.length,
    successful: results.filter(r => r.success).length,
    failed: results.filter(r => !r.success).length,
    duration: performance.now() - buildStartTime,
  };

  // Print summary
  logger.summary({
    files: stats.total,
    errors: stats.failed,
    warnings: 0,
    duration: stats.duration,
  });

  return stats;
}

/**
 * Finds CSS files that use Tailwind (need to be rebuilt when Liquid files change)
 */
async function findTailwindCssFiles(allDiscoveredFiles: DiscoveredFile[]): Promise<DiscoveredFile[]> {
  const tailwindCssFiles: DiscoveredFile[] = [];
  
  for (const file of allDiscoveredFiles) {
    if (file.type === "css") {
      try {
        const content = await Bun.file(file.absolutePath).text();
        // Check if file contains Tailwind directives
        const hasTailwindDirectives = 
          content.includes("@tailwind") ||
          (content.includes("@import") && content.includes("tailwindcss")) ||
          content.includes("@apply") ||
          content.includes("@layer");
        
        if (hasTailwindDirectives) {
          tailwindCssFiles.push(file);
        }
      } catch {
        // Skip files that can't be read
      }
    }
  }
  
  return tailwindCssFiles;
}

/**
 * Watch mode implementation
 */
async function watch(config: CustomBuildConfig): Promise<void> {
  logger.info("Starting watch mode...");
  
  const { watch } = await import("fs");
  const watchedDirs = new Set<string>();

  // Initial build
  await build(config);

  // Cache all discovered files for dependency resolution
  let allDiscoveredFiles: DiscoveredFile[] = [];

  // Setup watchers for each source directory
  for (const srcDir of config.srcDirs) {
    const resolvedDir = resolve(srcDir);
    
    if (watchedDirs.has(resolvedDir)) continue;
    watchedDirs.add(resolvedDir);

    logger.info(`Watching: ${resolvedDir}`);

    watch(resolvedDir, { recursive: true }, async (eventType, filename) => {
      if (!filename) return;

      const ext = extname(filename).toLowerCase();
      const validExtensions = [".ts", ".tsx", ".scss", ".css"];

      if (!validExtensions.includes(ext)) return;

      const fullPath = resolve(resolvedDir, filename);

      // Check if file was deleted
      let fileExists = true;
      try {
        await access(fullPath, constants.F_OK);
      } catch {
        fileExists = false;
      }

      if (!fileExists) {
        logger.info(`File deleted: ${filename}`);
        await removeOutputFile(fullPath, config);
        // Refresh discovered files cache
        allDiscoveredFiles = await discoverFiles({
          srcDirs: config.srcDirs,
          typescriptPatterns: config.patterns.typescript,
          scssPatterns: config.patterns.scss,
          cssPatterns: config.patterns.css,
        });
        return;
      }

      logger.info(`Change detected: ${filename}`);

      try {
        // Refresh discovered files cache
        allDiscoveredFiles = await discoverFiles({
          srcDirs: config.srcDirs,
          typescriptPatterns: config.patterns.typescript,
          scssPatterns: config.patterns.scss,
          cssPatterns: config.patterns.css,
        });

        // Find the changed file
        const changedFile = allDiscoveredFiles.find(f => f.absolutePath === fullPath);
        
        if (!changedFile) {
          // Check if it's an SCSS partial (starts with _)
          const fileName = basename(filename);
          if (fileName.startsWith("_") && ext === ".scss") {
            // Find all SCSS files that depend on this partial
            const dependents = await findScssDependents(fullPath, allDiscoveredFiles.filter(f => f.type === "scss"));
            
            if (dependents.length > 0) {
              logger.info(`SCSS partial changed: ${filename}`);
              logger.info(`Rebuilding ${dependents.length} dependent file(s)`);
              await build(config, dependents);
            } else {
              logger.debug(`SCSS partial ${filename} changed but no dependents found`);
            }
            return;
          }
          
          // File not in discovery patterns, skip
          logger.debug(`File ${filename} not in build patterns, skipping`);
          return;
        }

        // Build only the changed file (and its dependencies for SCSS)
        const filesToBuild: DiscoveredFile[] = [changedFile];
        
        // If it's an SCSS partial, also rebuild dependents
        if (changedFile.type === "scss" && basename(changedFile.absolutePath).startsWith("_")) {
          const dependents = await findScssDependents(fullPath, allDiscoveredFiles.filter(f => f.type === "scss"));
          filesToBuild.push(...dependents);
          if (dependents.length > 0) {
            logger.info(`Rebuilding ${dependents.length} dependent SCSS file(s)`);
          }
        }

        await build(config, filesToBuild);
      } catch (error) {
        logger.error("Build failed", error as Error);
      }
    });
  }

  // Also watch theme directory for Liquid file changes (affects Tailwind CSS generation)
  const themeDir = resolve("./theme");
  if (!watchedDirs.has(themeDir)) {
    watchedDirs.add(themeDir);
    logger.info(`Watching: ${themeDir} (for Tailwind class changes)`);

    watch(themeDir, { recursive: true }, async (eventType, filename) => {
      if (!filename) return;

      const ext = extname(filename).toLowerCase();
      
      // Only watch for .liquid files
      if (ext !== ".liquid") return;

      const fullPath = resolve(themeDir, filename);

      // Check if file was deleted
      let fileExists = true;
      try {
        await access(fullPath, constants.F_OK);
      } catch {
        fileExists = false;
      }

      if (!fileExists) {
        logger.debug(`Liquid file deleted: ${filename}`);
        // Still rebuild Tailwind CSS to remove unused classes
        try {
          allDiscoveredFiles = await discoverFiles({
            srcDirs: config.srcDirs,
            typescriptPatterns: config.patterns.typescript,
            scssPatterns: config.patterns.scss,
            cssPatterns: config.patterns.css,
          });
          const tailwindCssFiles = await findTailwindCssFiles(allDiscoveredFiles);
          if (tailwindCssFiles.length > 0) {
            logger.info(`Rebuilding Tailwind CSS after Liquid file deletion`);
            // Force rebuild even if CSS source hasn't changed
            await build(config, tailwindCssFiles, true);
          }
        } catch (error) {
          logger.error("Build failed", error as Error);
        }
        return;
      }

      logger.info(`Liquid file changed: ${filename}`);
      logger.info("Rebuilding Tailwind CSS to include new classes...");

      try {
        // Small delay to ensure file system has finished writing
        await new Promise(resolve => setTimeout(resolve, 100));

        // Refresh discovered files cache
        allDiscoveredFiles = await discoverFiles({
          srcDirs: config.srcDirs,
          typescriptPatterns: config.patterns.typescript,
          scssPatterns: config.patterns.scss,
          cssPatterns: config.patterns.css,
        });

        // Find all CSS files that use Tailwind and rebuild them
        const tailwindCssFiles = await findTailwindCssFiles(allDiscoveredFiles);
        
        if (tailwindCssFiles.length > 0) {
          logger.info(`Found ${tailwindCssFiles.length} Tailwind CSS file(s) to rebuild`);
          for (const cssFile of tailwindCssFiles) {
            logger.debug(`  - ${cssFile.relativePath}`);
          }
          
          // Force rebuild by clearing any caches
          // Clear the config module cache to force Tailwind to reload config
          const configPath = config.tailwindConfig || "./tailwind.config.ts";
          const resolvedConfigPath = resolve(configPath);
          
          // Try to clear module cache if available
          try {
            const moduleId = Bun.resolveSync(resolvedConfigPath, process.cwd());
            if (typeof require !== 'undefined' && require.cache && require.cache[moduleId]) {
              delete require.cache[moduleId];
            }
          } catch {
            // Ignore cache clearing errors
          }
          
          // Force rebuild even if CSS source hasn't changed (Liquid files changed)
          await build(config, tailwindCssFiles, true);
          logger.success(`Tailwind CSS rebuilt successfully`);
        } else {
          logger.debug("No Tailwind CSS files found to rebuild");
        }
      } catch (error) {
        logger.error("Build failed", error as Error);
      }
    });
  }

  // Keep process alive
  logger.info("Press Ctrl+C to stop watching");
  await new Promise(() => {}); // Run forever
}

/**
 * Clean output directory
 */
async function clean(outDir: string): Promise<void> {
  logger.info(`Cleaning: ${resolve(outDir)}`);
  
  try {
    await rm(outDir, { recursive: true, force: true });
    await mkdir(outDir, { recursive: true });
    logger.success("Output directory cleaned");
  } catch (error) {
    logger.error("Failed to clean output directory", error as Error);
  }
}

// ============================================================================
// Main Entry Point
// ============================================================================

async function main(): Promise<void> {
  const cliArgs = parseArgs();
  const config: CustomBuildConfig = { ...defaultConfig, ...cliArgs };

  try {
    // Clean if requested
    if (cliArgs.clean) {
      await clean(config.outDir);
    }

    // Run build or watch
    if (config.watch) {
      await watch(config);
    } else {
      const stats = await build(config);
      
      // Exit with error code if any builds failed
      if (stats.failed > 0) {
        process.exit(1);
      }
    }
  } catch (error) {
    logger.error("Build system error", error as Error);
    process.exit(1);
  }
}

// Run if executed directly
main();

export { build, watch, clean };
export type { BuildResult, BuildStats };

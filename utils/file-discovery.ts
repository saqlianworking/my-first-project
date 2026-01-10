/**
 * File Discovery Utility
 * 
 * Scans directories for files matching specified patterns
 * using Bun's native glob support.
 */

import { Glob } from "bun";
import { resolve, relative, basename, dirname, extname } from "path";

export interface DiscoveredFile {
  /** Absolute path to the file */
  absolutePath: string;
  
  /** Path relative to source directory */
  relativePath: string;
  
  /** File name without extension */
  name: string;
  
  /** File extension (e.g., ".ts", ".scss") */
  extension: string;
  
  /** Parent directory name */
  directory: string;
  
  /** File type category */
  type: "typescript" | "scss" | "css" | "unknown";
}

export interface DiscoveryOptions {
  /** Base directories to scan */
  srcDirs: string[];
  
  /** Glob patterns for TypeScript files */
  typescriptPatterns?: string[];
  
  /** Glob patterns for SCSS files */
  scssPatterns?: string[];
  
  /** Glob patterns for CSS files */
  cssPatterns?: string[];
  
  /** Patterns to exclude */
  exclude?: string[];
}

/**
 * Determines the file type based on extension
 */
function getFileType(ext: string): DiscoveredFile["type"] {
  const normalizedExt = ext.toLowerCase();
  
  if ([".ts", ".tsx", ".mts", ".cts"].includes(normalizedExt)) {
    return "typescript";
  }
  if (normalizedExt === ".scss") {
    return "scss";
  }
  if (normalizedExt === ".css") {
    return "css";
  }
  return "unknown";
}

/**
 * Scans directories and returns discovered files with metadata
 */
export async function discoverFiles(options: DiscoveryOptions): Promise<DiscoveredFile[]> {
  const {
    srcDirs,
    typescriptPatterns = ["**/*.ts", "**/*.tsx"],
    scssPatterns = ["**/*.scss"],
    cssPatterns = ["**/*.css"],
    exclude = ["**/node_modules/**", "**/*.d.ts", "**/*.test.ts", "**/*.spec.ts"],
  } = options;

  const allPatterns = [...typescriptPatterns, ...scssPatterns, ...cssPatterns];
  const discoveredFiles: DiscoveredFile[] = [];
  const seenPaths = new Set<string>();

  for (const srcDir of srcDirs) {
    const resolvedSrcDir = resolve(srcDir);
    
    for (const pattern of allPatterns) {
      const glob = new Glob(pattern);
      
      for await (const file of glob.scan({
        cwd: resolvedSrcDir,
        absolute: true,
        onlyFiles: true,
      })) {
        // Skip if already processed or matches exclude pattern
        if (seenPaths.has(file)) continue;

        // Skip SCSS partial files (files starting with _)
        const fileName = basename(file);
        if (fileName.startsWith("_") && file.endsWith(".scss")) {
          continue;
        }

        const shouldExclude = exclude.some(excludePattern => {
          const excludeGlob = new Glob(excludePattern);
          return excludeGlob.match(file);
        });

        if (shouldExclude) continue;
        
        seenPaths.add(file);
        
        const ext = extname(file);
        const nameWithoutExt = basename(file, ext);
        const relPath = relative(resolvedSrcDir, file);
        
        discoveredFiles.push({
          absolutePath: file,
          relativePath: relPath,
          name: nameWithoutExt,
          extension: ext,
          directory: dirname(relPath),
          type: getFileType(ext),
        });
      }
    }
  }

  return discoveredFiles;
}

/**
 * Groups discovered files by type
 */
export function groupFilesByType(files: DiscoveredFile[]): Record<DiscoveredFile["type"], DiscoveredFile[]> {
  return files.reduce((acc, file) => {
    if (!acc[file.type]) {
      acc[file.type] = [];
    }
    acc[file.type].push(file);
    return acc;
  }, {} as Record<DiscoveredFile["type"], DiscoveredFile[]>);
}


/**
 * Copy global assets utility
 * Copies files from globalScripts and globalStyles to theme/assets
 */

import { readdir, copyFile, mkdir } from "fs/promises";
import { resolve, join } from "path";

interface CopyResult {
  success: boolean;
  copied: string[];
  errors: Array<{ file: string; error: string }>;
}

/**
 * Copy all files from a source directory to destination
 */
async function copyDirectoryFiles(
  sourceDir: string,
  destDir: string
): Promise<{ files: string[]; errors: Array<{ file: string; error: string }> }> {
  const files: string[] = [];
  const errors: Array<{ file: string; error: string }> = [];

  try {
    // Check if source directory exists
    const entries = await readdir(sourceDir, { withFileTypes: true });

    // Filter only files (not directories)
    const fileEntries = entries.filter((entry) => entry.isFile());

    // Copy each file
    for (const entry of fileEntries) {
      const sourcePath = join(sourceDir, entry.name);
      const destPath = join(destDir, entry.name);

      try {
        await copyFile(sourcePath, destPath);
        files.push(entry.name);
      } catch (error) {
        errors.push({
          file: entry.name,
          error: error instanceof Error ? error.message : String(error),
        });
      }
    }
  } catch (error) {
    // Source directory doesn't exist or can't be read - not an error, just skip
  }

  return { files, errors };
}

/**
 * Copy global assets from src to theme/assets
 */
export async function copyGlobalAssets(): Promise<CopyResult> {
  const srcRoot = resolve("src");
  const destDir = resolve("theme/assets");

  // Ensure destination directory exists
  await mkdir(destDir, { recursive: true });

  const globalScriptsDir = join(srcRoot, "globalScripts");
  const globalStylesDir = join(srcRoot, "globalStyles");

  // Copy from both directories
  const [scriptsResult, stylesResult] = await Promise.all([
    copyDirectoryFiles(globalScriptsDir, destDir),
    copyDirectoryFiles(globalStylesDir, destDir),
  ]);

  const copied = [...scriptsResult.files, ...stylesResult.files];
  const errors = [...scriptsResult.errors, ...stylesResult.errors];

  return {
    success: errors.length === 0,
    copied,
    errors,
  };
}

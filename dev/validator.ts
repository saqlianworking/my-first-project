/**
 * Pre-Dev Validator
 * Checks prerequisites before starting development servers
 */

import type { CheckResult, ValidationResult, DevConfig } from "./types";

export class DevValidator {
  constructor(private config: DevConfig) {}

  /**
   * Run all validation checks
   */
  async validateAll(): Promise<ValidationResult> {
    const checks: CheckResult[] = [];

    // Run checks in parallel for speed
    const results = await Promise.all([
      this.checkShopifyAuth(),
      this.checkThemeConfig(),
      this.checkThemeDirectory(),
      this.checkRequiredEnvVars(),
    ]);

    checks.push(...results);

    // Calculate summary
    const passedCount = checks.filter(c => c.passed).length;
    const failedCount = checks.filter(c => !c.passed).length;

    return {
      passed: failedCount === 0,
      checks,
      passedCount,
      failedCount,
    };
  }

  /**
   * Check if user is authenticated with Shopify CLI
   */
  private async checkShopifyAuth(): Promise<CheckResult> {
    try {
      // On Windows, wrap commands with cmd.exe to resolve executables in PATH
      const isWindows = process.platform === "win32";
      const command = isWindows
        ? ["cmd", "/c", "shopify", "whoami"]
        : ["shopify", "whoami"];

      const proc = Bun.spawn(command, {
        stdout: "pipe",
        stderr: "pipe",
      });

      const exitCode = await proc.exited;

      if (exitCode !== 0) {
        return {
          name: "Shopify CLI & Auth",
          passed: false,
          message: "Not authenticated",
          details: "Run: shopify auth login",
        };
      }

      return {
        name: "Shopify CLI & Auth",
        passed: true,
      };
    } catch (error) {
      return {
        name: "Shopify CLI & Auth",
        passed: false,
        message: "CLI not installed",
        details: "Install with: bun add -d @shopify/cli @shopify/theme",
      };
    }
  }

  /**
   * Check if shopify.theme.toml exists and is valid
   */
  private async checkThemeConfig(): Promise<CheckResult> {
    const configPath = "./theme/shopify.theme.toml";
    const file = Bun.file(configPath);

    if (!(await file.exists())) {
      return {
        name: "Theme Configuration",
        passed: false,
        message: "shopify.theme.toml not found",
        details: "Create a shopify.theme.toml file in the theme directory",
      };
    }

    try {
      const content = await file.text();

      // Basic validation: check for required root field
      if (!content.includes("root")) {
        return {
          name: "Theme Configuration",
          passed: false,
          message: "Invalid config",
          details: 'Missing "root" field in shopify.theme.toml',
        };
      }

      return {
        name: "Theme Configuration",
        passed: true,
      };
    } catch (error) {
      return {
        name: "Theme Configuration",
        passed: false,
        message: "Cannot read file",
      };
    }
  }

  /**
   * Check if theme directory structure is valid
   */
  private async checkThemeDirectory(): Promise<CheckResult> {
    const themeDir = "./theme";

    try {
      // Use Node.js fs module for cross-platform directory checking
      const fs = await import("fs");
      const path = await import("path");

      // Check if theme directory exists
      if (!fs.existsSync(themeDir)) {
        return {
          name: "Theme Directory",
          passed: false,
          message: "theme/ directory not found",
          details: "Run a build first to create the theme directory",
        };
      }

      // Check if it's actually a directory
      const stats = fs.statSync(themeDir);
      if (!stats.isDirectory()) {
        return {
          name: "Theme Directory",
          passed: false,
          message: "theme/ is not a directory",
          details: "Remove the theme file and run build again",
        };
      }

      // Check for key subdirectories
      const requiredDirs = ["assets", "snippets", "templates", "sections"];
      const missingDirs: string[] = [];

      for (const dir of requiredDirs) {
        const dirPath = path.join(themeDir, dir);
        if (!fs.existsSync(dirPath) || !fs.statSync(dirPath).isDirectory()) {
          missingDirs.push(dir);
        }
      }

      if (missingDirs.length > 0) {
        return {
          name: "Theme Directory",
          passed: false,
          message: "Incomplete structure",
          details: `Missing: ${missingDirs.join(", ")}`,
        };
      }

      return {
        name: "Theme Directory",
        passed: true,
      };
    } catch (error) {
      return {
        name: "Theme Directory",
        passed: false,
        message: "Cannot verify",
        details: error instanceof Error ? error.message : "Unknown error",
      };
    }
  }

  /**
   * Check if required environment variables are set
   */
  private async checkRequiredEnvVars(): Promise<CheckResult> {
    const warnings: string[] = [];

    // Store is highly recommended
    if (!this.config.shopify.store) {
      warnings.push("SHOPIFY_STORE_HANDLE not set");
    }

    // If there are warnings, return as a soft failure (warning, not error)
    if (warnings.length > 0) {
      return {
        name: "Environment Variables",
        passed: true, // Don't block startup, just warn
        message: "Warnings detected",
        details: warnings.join(", "),
      };
    }

    return {
      name: "Environment Variables",
      passed: true,
    };
  }
}

/**
 * Configuration Manager
 * Loads environment-specific configurations from .env files
 */

import type { DevConfig, LogLevel, LiveReloadMode } from "./types";

export class ConfigManager {
  private config: DevConfig | null = null;

  /**
   * Load configuration from environment files
   */  
  async load(): Promise<DevConfig> {
    // Load .env files in order of precedence
    await this.loadEnvFile(".env.development");
    await this.loadEnvFile(".env.local");

    // Build and cache config
    this.config = this.buildConfig();
    return this.config;
  }

  /**
   * Get current configuration (must call load() first)
   */
  getConfig(): DevConfig {
    if (!this.config) {
      throw new Error("Configuration not loaded. Call load() first.");
    }
    return this.config;
  }

  /**
   * Load environment variables from a .env file
   */
  private async loadEnvFile(path: string): Promise<void> {
    const file = Bun.file(path);

    if (!(await file.exists())) {
      return;
    }

    const content = await file.text();
    const lines = content.split("\n");

    for (const line of lines) {
      // Skip comments and empty lines
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith("#")) {
        continue;
      }

      // Parse key=value
      const equalsIndex = trimmed.indexOf("=");
      if (equalsIndex === -1) {
        continue;
      }

      const key = trimmed.slice(0, equalsIndex).trim();
      let value = trimmed.slice(equalsIndex + 1).trim();

      // Remove surrounding quotes if present
      if (
        (value.startsWith('"') && value.endsWith('"')) ||
        (value.startsWith("'") && value.endsWith("'"))
      ) {
        value = value.slice(1, -1);
      }

      // Only set if not already defined (allows override)
      if (process.env[key] === undefined) {
        process.env[key] = value;
      }
    }
  }

  /**
   * Build configuration object from environment variables
   */
  private buildConfig(): DevConfig {
    return {
      build: {
        watch: true,
        verbose: this.parseBoolean(process.env.BUILD_VERBOSE, false),
      },

      shopify: {
        store: process.env.SHOPIFY_STORE_HANDLE,
        theme: process.env.SHOPIFY_THEME,
        environment: process.env.SHOPIFY_ENVIRONMENT,
        host: process.env.SHOPIFY_HOST,
        port: this.parseNumber(process.env.SHOPIFY_PORT),
        liveReload: this.parseLiveReload(process.env.SHOPIFY_LIVE_RELOAD),
        open: this.parseBoolean(process.env.SHOPIFY_OPEN, false),
        themeEditorSync: this.parseBoolean(process.env.SHOPIFY_THEME_EDITOR_SYNC, false),
        ignore: this.parseArray(process.env.SHOPIFY_IGNORE),
        only: this.parseArray(process.env.SHOPIFY_ONLY),
        additionalFlags: this.parseSpaceSeparated(process.env.SHOPIFY_ADDITIONAL_FLAGS),
      },

      logging: {
        timestamps: this.parseBoolean(process.env.LOG_TIMESTAMPS, true),
        logLevel: this.parseLogLevel(process.env.LOG_LEVEL),
        filterPatterns: {
          build: this.parseArray(process.env.LOG_FILTER_BUILD),
          shopify: this.parseArray(process.env.LOG_FILTER_SHOPIFY),
        },
      },

      processes: {
        autoRestart: this.parseBoolean(process.env.AUTO_RESTART, true),
        maxRestarts: this.parseNumber(process.env.MAX_RESTARTS) ?? 5,
        restartDelay: this.parseNumber(process.env.RESTART_DELAY) ?? 2000,
      },
    };
  }

  /**
   * Parse boolean from string
   */
  private parseBoolean(value: string | undefined, defaultValue: boolean): boolean {
    if (value === undefined) return defaultValue;
    return value.toLowerCase() === "true" || value === "1";
  }

  /**
   * Parse number from string
   */
  private parseNumber(value: string | undefined): number | undefined {
    if (value === undefined || value === "") return undefined;
    const parsed = parseInt(value, 10);
    return isNaN(parsed) ? undefined : parsed;
  }

  /**
   * Parse comma-separated array
   */
  private parseArray(value: string | undefined): string[] | undefined {
    if (!value || value.trim() === "") return undefined;
    return value
      .split(",")
      .map(item => item.trim())
      .filter(item => item !== "");
  }

  /**
   * Parse space-separated array
   */
  private parseSpaceSeparated(value: string | undefined): string[] | undefined {
    if (!value || value.trim() === "") return undefined;
    return value
      .split(" ")
      .map(item => item.trim())
      .filter(item => item !== "");
  }

  /**
   * Parse log level
   */
  private parseLogLevel(value: string | undefined): LogLevel {
    if (!value) return "INFO";
    const upper = value.toUpperCase();
    if (["DEBUG", "INFO", "WARN", "ERROR"].includes(upper)) {
      return upper as LogLevel;
    }
    return "INFO";
  }

  /**
   * Parse live reload mode
   */
  private parseLiveReload(value: string | undefined): LiveReloadMode | undefined {
    if (!value) return undefined;
    const lower = value.toLowerCase();
    if (["hot-reload", "full-page", "off"].includes(lower)) {
      return lower as LiveReloadMode;
    }
    return undefined;
  }
}

// Export singleton instance
export const configManager = new ConfigManager();

/**
 * Enhanced Dev Server Logger
 * Extends the build logger patterns with process-specific output and filtering
 */

import type { LoggerConfig, LogLevel } from "./types";

const COLORS = {
  reset: "\x1b[0m",
  bright: "\x1b[1m",
  dim: "\x1b[2m",

  // Foreground colors
  black: "\x1b[30m",
  red: "\x1b[31m",
  green: "\x1b[32m",
  yellow: "\x1b[33m",
  blue: "\x1b[34m",
  magenta: "\x1b[35m",
  cyan: "\x1b[36m",
  white: "\x1b[37m",
} as const;

const LEVEL_PRIORITY: Record<LogLevel, number> = {
  DEBUG: 0,
  INFO: 1,
  WARN: 2,
  ERROR: 3,
};

const LEVEL_CONFIG: Record<LogLevel, { color: string; icon: string }> = {
  DEBUG: { color: COLORS.magenta, icon: "⚙" },
  INFO: { color: COLORS.blue, icon: "ℹ" },
  WARN: { color: COLORS.yellow, icon: "⚠" },
  ERROR: { color: COLORS.red, icon: "✗" },
};

const PROCESS_COLORS: Record<string, string> = {
  BUILD: COLORS.cyan,
  SHOPIFY: COLORS.magenta,
  SYSTEM: COLORS.blue,
};

export class DevLogger {
  private config: LoggerConfig;

  constructor(config: LoggerConfig) {
    this.config = config;
  }

  /**
   * Update logger configuration
   */
  updateConfig(config: Partial<LoggerConfig>): void {
    this.config = { ...this.config, ...config };
  }

  /**
   * Log output from the build process
   */
  logBuild(line: string): void {
    if (this.shouldFilter("build", line)) return;
    this.logProcess("BUILD", line);
  }

  /**
   * Log output from the Shopify process
   */
  logShopify(line: string): void {
    if (this.shouldFilter("shopify", line)) return;
    this.logProcess("SHOPIFY", line);
  }

  /**
   * Log system messages
   */
  info(message: string): void {
    this.log("INFO", "SYSTEM", message);
  }

  success(message: string): void {
    const icon = `${COLORS.green}✓${COLORS.reset}`;
    this.log("INFO", "SYSTEM", `${icon} ${message}`);
  }

  warn(message: string): void {
    this.log("WARN", "SYSTEM", message);
  }

  error(message: string, error?: Error): void {
    this.log("ERROR", "SYSTEM", message);
    if (error?.stack) {
      console.error(`${COLORS.dim}${error.stack}${COLORS.reset}`);
    }
  }

  debug(message: string): void {
    this.log("DEBUG", "SYSTEM", message);
  }

  /**
   * Log a section header
   */
  section(title: string): void {
    console.log();
    console.log(`${COLORS.bright}${COLORS.cyan}━━━ ${title} ━━━${COLORS.reset}`);
    console.log();
  }

  /**
   * Log a divider
   */
  divider(): void {
    console.log(`${COLORS.dim}${"─".repeat(60)}${COLORS.reset}`);
  }

  /**
   * Log raw process output
   */
  private logProcess(processName: string, line: string): void {
    const parts: string[] = [];

    // Timestamp
    if (this.config.showTimestamps) {
      const time = new Date().toLocaleTimeString("en-US", { hour12: false });
      parts.push(`${COLORS.dim}[${time}]${COLORS.reset}`);
    }

    // Process name with color
    const color = PROCESS_COLORS[processName] || COLORS.white;
    parts.push(`${color}[${processName}]${COLORS.reset}`);

    // Line content
    parts.push(line);

    console.log(parts.join(" "));
  }

  /**
   * Log with level filtering
   */
  private log(level: LogLevel, processName: string, message: string): void {
    // Check if level is enabled
    if (LEVEL_PRIORITY[level] < LEVEL_PRIORITY[this.config.logLevel]) {
      return;
    }

    const parts: string[] = [];

    // Timestamp
    if (this.config.showTimestamps) {
      const time = new Date().toLocaleTimeString("en-US", { hour12: false });
      parts.push(`${COLORS.dim}[${time}]${COLORS.reset}`);
    }

    // Process name
    const color = PROCESS_COLORS[processName] || COLORS.white;
    parts.push(`${color}[${processName}]${COLORS.reset}`);

    // Level indicator
    const levelConfig = LEVEL_CONFIG[level];
    parts.push(`${levelConfig.color}${levelConfig.icon}${COLORS.reset}`);

    // Message
    parts.push(message);

    // Use appropriate console method
    switch (level) {
      case "ERROR":
        console.error(parts.join(" "));
        break;
      case "WARN":
        console.warn(parts.join(" "));
        break;
      default:
        console.log(parts.join(" "));
    }
  }

  /**
   * Check if a log line should be filtered
   */
  private shouldFilter(source: "build" | "shopify", line: string): boolean {
    const patterns = this.config.filterPatterns?.[source];
    if (!patterns || patterns.length === 0) {
      return false;
    }

    return patterns.some((pattern) => {
      try {
        return new RegExp(pattern).test(line);
      } catch (error) {
        // Invalid regex pattern - don't filter
        return false;
      }
    });
  }

  /**
   * Log validation results
   */
  logValidation(results: Array<{ name: string; passed: boolean; message?: string }>): void {
    this.section("Pre-Dev Validation");

    for (const result of results) {
      const icon = result.passed
        ? `${COLORS.green}✓${COLORS.reset}`
        : `${COLORS.red}✗${COLORS.reset}`;

      const nameColor = result.passed ? COLORS.green : COLORS.red;
      const message = result.message ? ` ${COLORS.dim}(${result.message})${COLORS.reset}` : "";

      console.log(`  ${icon} ${nameColor}${result.name}${COLORS.reset}${message}`);
    }

    console.log();
  }

  /**
   * Log restart attempt
   */
  logRestart(processName: string, attempt: number, maxAttempts: number, delay: number): void {
    const delaySeconds = (delay / 1000).toFixed(1);
    this.warn(
      `${processName} crashed. Restarting in ${delaySeconds}s (attempt ${attempt}/${maxAttempts})...`
    );
  }

  /**
   * Log startup summary
   */
  logStartup(config: { store?: string }): void {
    this.section("Development Server Starting");

    if (config.store) {
      console.log(`  ${COLORS.dim}Shopify Store:${COLORS.reset} ${COLORS.bright}${config.store}${COLORS.reset}`);
    }

    console.log();
  }

  /**
   * Log shutdown
   */
  logShutdown(): void {
    console.log();
    this.info("Shutting down gracefully...");
  }
}

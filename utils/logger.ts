/**
 * Build Logger Utility
 * 
 * Provides consistent, colored logging for the build process
 */

type LogLevel = "info" | "success" | "warn" | "error" | "debug";

interface LogOptions {
  timestamp?: boolean;
  prefix?: string;
}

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
  
  // Background colors
  bgBlack: "\x1b[40m",
  bgRed: "\x1b[41m",
  bgGreen: "\x1b[42m",
  bgYellow: "\x1b[43m",
  bgBlue: "\x1b[44m",
  bgMagenta: "\x1b[45m",
  bgCyan: "\x1b[46m",
  bgWhite: "\x1b[47m",
} as const;

const LEVEL_CONFIG: Record<LogLevel, { color: string; label: string; icon: string }> = {
  info: { color: COLORS.blue, label: "INFO", icon: "ℹ" },
  success: { color: COLORS.green, label: "SUCCESS", icon: "✓" },
  warn: { color: COLORS.yellow, label: "WARN", icon: "⚠" },
  error: { color: COLORS.red, label: "ERROR", icon: "✗" },
  debug: { color: COLORS.magenta, label: "DEBUG", icon: "⚙" },
};

class BuildLogger {
  private options: LogOptions;
  private startTime: number | null = null;

  constructor(options: LogOptions = {}) {
    this.options = {
      timestamp: true,
      prefix: "bun-build",
      ...options,
    };
  }

  private formatMessage(level: LogLevel, message: string): string {
    const config = LEVEL_CONFIG[level];
    const parts: string[] = [];

    if (this.options.timestamp) {
      const time = new Date().toLocaleTimeString("en-US", { hour12: false });
      parts.push(`${COLORS.dim}[${time}]${COLORS.reset}`);
    }

    if (this.options.prefix) {
      parts.push(`${COLORS.cyan}[${this.options.prefix}]${COLORS.reset}`);
    }

    parts.push(`${config.color}${config.icon} ${config.label}${COLORS.reset}`);
    parts.push(message);

    return parts.join(" ");
  }

  info(message: string): void {
    console.log(this.formatMessage("info", message));
  }

  success(message: string): void {
    console.log(this.formatMessage("success", message));
  }

  warn(message: string): void {
    console.warn(this.formatMessage("warn", message));
  }

  error(message: string, error?: Error): void {
    console.error(this.formatMessage("error", message));
    if (error?.stack) {
      console.error(`${COLORS.dim}${error.stack}${COLORS.reset}`);
    }
  }

  debug(message: string): void {
    if (process.env.DEBUG) {
      console.log(this.formatMessage("debug", message));
    }
  }

  /**
   * Start timing a build operation
   */
  startTimer(): void {
    this.startTime = performance.now();
  }

  /**
   * End timing and log the duration
   */
  endTimer(label: string): void {
    if (this.startTime === null) {
      this.warn("Timer was not started");
      return;
    }

    const duration = performance.now() - this.startTime;
    const formattedDuration = duration < 1000 
      ? `${duration.toFixed(2)}ms` 
      : `${(duration / 1000).toFixed(2)}s`;

    this.success(`${label} completed in ${COLORS.bright}${formattedDuration}${COLORS.reset}`);
    this.startTime = null;
  }

  /**
   * Log a file operation
   */
  file(operation: "compile" | "copy" | "write", filePath: string): void {
    const opColors = {
      compile: COLORS.magenta,
      copy: COLORS.cyan,
      write: COLORS.green,
    };
    
    console.log(
      `  ${opColors[operation]}${operation}${COLORS.reset} ${COLORS.dim}→${COLORS.reset} ${filePath}`
    );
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
   * Log build summary
   */
  summary(stats: { files: number; errors: number; warnings: number; duration: number }): void {
    console.log();
    console.log(`${COLORS.bright}Build Summary${COLORS.reset}`);
    console.log(`${COLORS.dim}─────────────────────────────${COLORS.reset}`);
    console.log(`  Files:    ${COLORS.bright}${stats.files}${COLORS.reset}`);
    console.log(`  Errors:   ${stats.errors > 0 ? COLORS.red : COLORS.green}${stats.errors}${COLORS.reset}`);
    console.log(`  Warnings: ${stats.warnings > 0 ? COLORS.yellow : COLORS.green}${stats.warnings}${COLORS.reset}`);
    console.log(`  Duration: ${COLORS.bright}${stats.duration.toFixed(2)}ms${COLORS.reset}`);
    console.log();
  }
}

export const logger = new BuildLogger();
export { BuildLogger };

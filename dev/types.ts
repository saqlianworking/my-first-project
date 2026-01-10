/**
 * Type Definitions for Dev Server Orchestration
 */

import type { Subprocess } from "bun";

export type LogLevel = "DEBUG" | "INFO" | "WARN" | "ERROR";
export type LiveReloadMode = "hot-reload" | "full-page" | "off";

/**
 * Development server configuration
 */
export interface DevConfig {
  /** Build system settings */
  build: {
    watch: boolean;
    verbose: boolean;
  };

  /** Shopify CLI settings */
  shopify: {
    /** Store URL (e.g., mystore.myshopify.com) */
    store?: string;
    /** Theme ID or name */
    theme?: string;
    /** Environment flag */
    environment?: string;
    /** Server host */
    host?: string;
    /** Server port */
    port?: number;
    /** Live reload mode */
    liveReload?: LiveReloadMode;
    /** Auto-open browser */
    open?: boolean;
    /** Enable theme editor sync */
    themeEditorSync?: boolean;
    /** Patterns to ignore */
    ignore?: string[];
    /** Only reload these patterns */
    only?: string[];
    /** Additional CLI flags */
    additionalFlags?: string[];
  };

  /** Logging configuration */
  logging: {
    /** Show timestamps */
    timestamps: boolean;
    /** Log level */
    logLevel: LogLevel;
    /** Filter patterns */
    filterPatterns?: {
      build?: string[];
      shopify?: string[];
    };
  };

  /** Process management settings */
  processes: {
    /** Auto-restart on crash */
    autoRestart: boolean;
    /** Maximum restart attempts */
    maxRestarts: number;
    /** Delay between restarts (ms) */
    restartDelay: number;
  };
}

/**
 * Process configuration for spawning
 */
export interface ProcessConfig {
  /** Process name (e.g., BUILD, SHOPIFY) */
  name: string;
  /** Command to execute */
  command: string[];
  /** Working directory for the process */
  cwd?: string;
  /** Environment variables */
  env?: Record<string, string>;
  /** Auto-restart on crash */
  autoRestart: boolean;
  /** Maximum restart attempts */
  maxRestarts?: number;
  /** Delay between restarts (ms) */
  restartDelay?: number;
  /** Output handler */
  onOutput?: (line: string) => void;
  /** Error handler */
  onError?: (error: string) => void;
  /** Exit handler */
  onExit?: (code: number | null) => void;
}

/**
 * Managed process state
 */
export interface ManagedProcess {
  /** Process configuration */
  config: ProcessConfig;
  /** Bun subprocess */
  subprocess: Subprocess | null;
  /** Current restart count */
  restartCount: number;
  /** Whether process is running */
  isRunning: boolean;
  /** Start the process */
  start(): Promise<void>;
  /** Stop the process */
  stop(): Promise<void>;
  /** Restart the process */
  restart(): Promise<void>;
}

/**
 * Validation check result
 */
export interface CheckResult {
  /** Check name */
  name: string;
  /** Whether check passed */
  passed: boolean;
  /** Error message if failed */
  message?: string;
  /** Additional details */
  details?: string;
}

/**
 * Overall validation result
 */
export interface ValidationResult {
  /** Whether all checks passed */
  passed: boolean;
  /** Individual check results */
  checks: CheckResult[];
  /** Number of passed checks */
  passedCount: number;
  /** Number of failed checks */
  failedCount: number;
}

/**
 * Logger configuration
 */
export interface LoggerConfig {
  /** Show timestamps */
  showTimestamps: boolean;
  /** Log level */
  logLevel: LogLevel;
  /** Filter patterns */
  filterPatterns?: {
    build?: string[];
    shopify?: string[];
  };
}

/**
 * Process output line with metadata
 */
export interface ProcessOutput {
  /** Process name */
  process: string;
  /** Output line */
  line: string;
  /** Timestamp */
  timestamp: Date;
  /** Whether this is an error */
  isError: boolean;
}

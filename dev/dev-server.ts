#!/usr/bin/env bun

/**
 * Enhanced Development Server
 * Orchestrates build watcher and Shopify theme dev with auto-restart and validation
 */

import { configManager } from "./config";
import { DevLogger } from "./logger";
import { DevValidator } from "./validator";
import { ProcessManager } from "./process-manager";
import { copyGlobalAssets } from "./copy-global-assets";
import type { DevConfig } from "./types";

class DevServer {
  private config!: DevConfig;
  private logger!: DevLogger;
  private validator!: DevValidator;
  private processManager!: ProcessManager;
  private isShuttingDown = false;

  /**
   * Start the development server
   */
  async start(): Promise<void> {
    try {
      // Load configuration
      await this.loadConfig();

      // Initialize components
      this.initializeComponents();

      // Display startup info
      this.logger.logStartup({
        store: this.config.shopify.store,
      });

      // Run pre-dev validation
      // const validationPassed = await this.runValidation();

      // if (!validationPassed) {
      //   this.logger.error("Pre-dev validation failed. Please fix the issues above and try again.");
      //   process.exit(1);
      // }

      // Copy global assets
      await this.copyGlobalAssets();

      // Setup signal handlers for graceful shutdown
      this.setupSignalHandlers();

      // Start processes
      await this.startProcesses();

      this.logger.success("Development server started successfully!");
      this.logger.divider();
    } catch (error) {
      this.logger.error("Failed to start development server", error as Error);
      process.exit(1);
    }
  }

  /**
   * Load configuration from environment
   */
  private async loadConfig(): Promise<void> {
    this.config = await configManager.load();
  }

  /**
   * Initialize logger, validator, and process manager
   */
  private initializeComponents(): void {
    this.logger = new DevLogger({
      showTimestamps: this.config.logging.timestamps,
      logLevel: this.config.logging.logLevel,
      filterPatterns: this.config.logging.filterPatterns,
    });

    this.validator = new DevValidator(this.config);
    this.processManager = new ProcessManager(this.logger);
  }

  /**
   * Run pre-dev validation checks
   */
  private async runValidation(): Promise<boolean> {
    const result = await this.validator.validateAll();

    // Log results
    this.logger.logValidation(result.checks);

    // Show summary
    if (result.passed) {
      this.logger.success(`All checks passed (${result.passedCount}/${result.checks.length})`);
    } else {
      this.logger.error(
        `Validation failed: ${result.failedCount} failed, ${result.passedCount} passed`
      );

      // Show details for failed checks
      for (const check of result.checks) {
        if (!check.passed && check.details) {
          this.logger.info(`  → ${check.details}`);
        }
      }
    }

    this.logger.divider();

    return result.passed;
  }

  /**
   * Copy global assets to theme/assets
   */
  private async copyGlobalAssets(): Promise<void> {
    this.logger.info("Copying global assets...");

    const result = await copyGlobalAssets();

    if (result.copied.length > 0) {
      this.logger.success(`Copied ${result.copied.length} global asset(s):`);
      for (const file of result.copied) {
        this.logger.info(`  ✓ ${file}`);
      }
    }

    if (result.errors.length > 0) {
      this.logger.error("Failed to copy some files:");
      for (const { file, error } of result.errors) {
        this.logger.error(`  ✗ ${file}: ${error}`);
      }
    }

    this.logger.divider();
  }

  /**
   * Start build and Shopify processes
   */
  private async startProcesses(): Promise<void> {
    // Start build watcher
    const buildProcess = this.processManager.spawn({
      name: "BUILD",
      command: ["bun", "run", "build:watch"],
      autoRestart: this.config.processes.autoRestart,
      maxRestarts: this.config.processes.maxRestarts,
      restartDelay: this.config.processes.restartDelay,
      onOutput: line => this.logger.logBuild(line),
      onError: error => this.logger.logBuild(error),
    });

    // Start Shopify dev server (runs from theme directory where shopify.theme.toml is located)
    const shopifyArgs = this.buildShopifyArgs();
    const shopifyProcess = this.processManager.spawn({
      name: "SHOPIFY",
      command: ["shopify", "theme", "serve", ...shopifyArgs],
      cwd: "./theme",
      autoRestart: this.config.processes.autoRestart,
      maxRestarts: this.config.processes.maxRestarts,
      restartDelay: this.config.processes.restartDelay,
      onOutput: line => this.logger.logShopify(line),
      onError: error => this.logger.logShopify(error),
    });

    // Start processes
    await Promise.all([buildProcess.start()]);

    // Display preview URL after a short delay
    setTimeout(() => {
      // this.displayPreviewURL();
    }, 3000);
  }

  /**
   * Display Shopify preview URL
   */
  private async displayPreviewURL(): Promise<void> {
    try {
      // Get development theme ID
      const isWindows = process.platform === "win32";
      const command = isWindows
        ? ["cmd", "/c", "shopify", "theme", "list"]
        : ["shopify", "theme", "list"];

      const proc = Bun.spawn(command, {
        stdout: "pipe",
        stderr: "pipe",
        cwd: "./theme",
      });

      const output = await new Response(proc.stdout).text();

      // Find the line with [yours] to get the current development theme ID
      const lines = output.split("\n");
      for (const line of lines) {
        if (line.includes("[yours]")) {
          // Extract theme ID (format: #123456789)
          const match = line.match(/#(\d+)/);
          if (match) {
            const themeId = match[1];
            const store = this.config.shopify.store || "your-store";
            const previewURL = `https://${store}.myshopify.com?preview_theme_id=${themeId}`;

            this.logger.divider();
            this.logger.section("Preview URLs");
            console.log(
              `  ${"\x1b[36m"}Preview:${"\x1b[0m"}  ${"\x1b[1m"}${previewURL}${"\x1b[0m"}`
            );
            console.log(
              `  ${"\x1b[36m"}Editor:${"\x1b[0m"}   ${"\x1b[1m"}https://${store}.myshopify.com/admin/themes/${themeId}/editor${"\x1b[0m"}`
            );
            this.logger.divider();
            return;
          }
        }
      }

      // If we couldn't find the theme ID, just show a message
      this.logger.info(
        "Shopify theme server is running. Check the Shopify CLI output for preview URLs."
      );
    } catch (error) {
      // Silently fail - preview URL is optional
    }
  }

  /**
   * Build Shopify CLI arguments from configuration
   * Note: Shopify CLI 2.x uses 'serve' command and doesn't accept --store flag
   */
  private buildShopifyArgs(): string[] {
    const args: string[] = [];
    const { shopify } = this.config;

    // Map config to CLI flags (CLI 2.x syntax)
    // Note: Store is determined by authentication, not CLI flag
    if (shopify.theme) args.push("--theme", shopify.theme);
    if (shopify.host) args.push("--host", shopify.host);
    if (shopify.port) args.push("--port", shopify.port.toString());
    if (shopify.liveReload) args.push("--live-reload", shopify.liveReload);
    if (shopify.themeEditorSync) args.push("--theme-editor-sync");

    // Handle array flags
    if (shopify.ignore) {
      shopify.ignore.forEach(pattern => {
        args.push("--ignore", pattern);
      });
    }

    if (shopify.only) {
      shopify.only.forEach(pattern => {
        args.push("--only", pattern);
      });
    }

    // Additional flags
    if (shopify.additionalFlags) {
      args.push(...shopify.additionalFlags);
    }

    console.log("Shopify CLI Arguments:", args.join(" "));

    return args;
  }

  /**
   * Setup signal handlers for graceful shutdown
   */
  private setupSignalHandlers(): void {
    const signals: NodeJS.Signals[] = ["SIGINT", "SIGTERM"];

    for (const signal of signals) {
      process.on(signal, async () => {
        if (this.isShuttingDown) {
          return;
        }

        this.isShuttingDown = true;
        this.logger.logShutdown();

        await this.processManager.shutdownAll();

        this.logger.success("All processes stopped");
        process.exit(0);
      });
    }

    // Handle uncaught errors
    process.on("uncaughtException", error => {
      this.logger.error("Uncaught exception", error);
      if (!this.isShuttingDown) {
        this.isShuttingDown = true;
        this.processManager.shutdownAll().then(() => {
          process.exit(1);
        });
      }
    });

    process.on("unhandledRejection", reason => {
      this.logger.error("Unhandled rejection", reason as Error);
    });
  }
}

// Start the dev server
const devServer = new DevServer();
devServer.start();

/**
 * Process Manager
 * Manages child process lifecycle with auto-restart capabilities
 */

import type { Subprocess } from "bun";
import type { ProcessConfig, ManagedProcess as IManagedProcess } from "./types";
import { DevLogger } from "./logger";

class ManagedProcess implements IManagedProcess {
  config: ProcessConfig;
  subprocess: Subprocess | null = null;
  restartCount: number = 0;
  isRunning: boolean = false;
  private shouldRestart: boolean = true;
  private isShuttingDown: boolean = false;
  private logger: DevLogger;

  constructor(config: ProcessConfig, logger: DevLogger) {
    this.config = config;
    this.logger = logger;
  }

  /**
   * Start the process
   */
  async start(): Promise<void> {
    if (this.isRunning) {
      return;
    }

    this.isRunning = true;
    this.shouldRestart = this.config.autoRestart;

    try {
      // On Windows, wrap commands with cmd.exe to resolve executables in PATH
      const isWindows = process.platform === "win32";
      let command = this.config.command;

      if (isWindows) {
        // Wrap command with cmd.exe on Windows
        command = ["cmd", "/c", ...this.config.command];
      }

      this.subprocess = Bun.spawn(command, {
        stdout: "pipe",
        stderr: "pipe",
        cwd: this.config.cwd || process.cwd(),
        env: {
          ...process.env,
          ...this.config.env,
        },
      });

      // Monitor output streams
      this.monitorOutput();

      // Monitor process exit
      this.monitorExit();
    } catch (error) {
      this.isRunning = false;
      const message = error instanceof Error ? error.message : String(error);
      this.config.onError?.(message);

      if (this.shouldRestart) {
        await this.handleRestart();
      }
    }
  }

  /**
   * Stop the process
   */
  async stop(): Promise<void> {
    this.isShuttingDown = true;
    this.shouldRestart = false;

    if (!this.subprocess || !this.isRunning) {
      return;
    }

    try {
      // Try graceful shutdown first
      this.subprocess.kill();

      // Wait up to 5 seconds for graceful shutdown
      const timeout = setTimeout(() => {
        if (this.subprocess && this.isRunning) {
          // Force kill if still running
          this.subprocess.kill(9);
        }
      }, 5000);

      await this.subprocess.exited;
      clearTimeout(timeout);
    } catch (error) {
      // Process already exited or force killed
    }

    this.isRunning = false;
    this.subprocess = null;
  }

  /**
   * Restart the process
   */
  async restart(): Promise<void> {
    await this.stop();
    await this.start();
  }

  /**
   * Monitor stdout and stderr streams
   */
  private monitorOutput(): void {
    if (!this.subprocess) return;

    // Monitor stdout
    (async () => {
      if (!this.subprocess?.stdout) return;

      const reader = this.subprocess.stdout.getReader();
      const decoder = new TextDecoder();

      try {
        while (true) {
          const { done, value } = await reader.read();
          if (done) break;

          const text = decoder.decode(value, { stream: true });
          const lines = text.split("\n");

          for (const line of lines) {
            const trimmed = line.trim();
            if (trimmed) {
              this.config.onOutput?.(trimmed);
            }
          }
        }
      } catch (error) {
        // Stream closed or error - this is normal on shutdown
      }
    })();

    // Monitor stderr
    (async () => {
      if (!this.subprocess?.stderr) return;

      const reader = this.subprocess.stderr.getReader();
      const decoder = new TextDecoder();

      try {
        while (true) {
          const { done, value } = await reader.read();
          if (done) break;

          const text = decoder.decode(value, { stream: true });
          const lines = text.split("\n");

          for (const line of lines) {
            const trimmed = line.trim();
            if (trimmed) {
              this.config.onError?.(trimmed);
            }
          }
        }
      } catch (error) {
        // Stream closed or error - this is normal on shutdown
      }
    })();
  }

  /**
   * Monitor process exit
   */
  private async monitorExit(): Promise<void> {
    if (!this.subprocess) return;

    try {
      const exitCode = await this.subprocess.exited;
      this.isRunning = false;

      // Don't restart if we're shutting down
      if (this.isShuttingDown) {
        return;
      }

      this.config.onExit?.(exitCode);

      // Only restart on non-zero exit codes (crashes)
      if (exitCode !== 0 && this.shouldRestart) {
        await this.handleRestart();
      }
    } catch (error) {
      this.isRunning = false;

      if (!this.isShuttingDown && this.shouldRestart) {
        await this.handleRestart();
      }
    }
  }

  /**
   * Handle process restart with exponential backoff
   */
  private async handleRestart(): Promise<void> {
    const maxRestarts = this.config.maxRestarts ?? 5;

    if (this.restartCount >= maxRestarts) {
      this.logger.error(`${this.config.name} crashed too many times. Giving up.`);
      this.shouldRestart = false;
      return;
    }

    this.restartCount++;

    // Exponential backoff: 1s, 2s, 4s, 8s, 10s (capped)
    const baseDelay = this.config.restartDelay ?? 2000;
    const delay = Math.min(baseDelay * Math.pow(2, this.restartCount - 1), 10000);

    this.logger.logRestart(this.config.name, this.restartCount, maxRestarts, delay);

    await Bun.sleep(delay);

    await this.start();
  }
}

/**
 * Process Manager
 * Centralized management of all dev processes
 */
export class ProcessManager {
  private processes: Map<string, ManagedProcess> = new Map();
  private logger: DevLogger;

  constructor(logger: DevLogger) {
    this.logger = logger;
  }

  /**
   * Spawn a new managed process
   */
  spawn(config: ProcessConfig): IManagedProcess {
    const process = new ManagedProcess(config, this.logger);
    this.processes.set(config.name, process);
    return process;
  }

  /**
   * Get a managed process by name
   */
  get(name: string): IManagedProcess | undefined {
    return this.processes.get(name);
  }

  /**
   * Check if a process is running
   */
  isRunning(name: string): boolean {
    return this.processes.get(name)?.isRunning ?? false;
  }

  /**
   * Shutdown all processes gracefully
   */
  async shutdownAll(): Promise<void> {
    const shutdownPromises: Promise<void>[] = [];

    for (const process of this.processes.values()) {
      shutdownPromises.push(process.stop());
    }

    await Promise.all(shutdownPromises);
    this.processes.clear();
  }

  /**
   * Restart a specific process
   */
  async restart(name: string): Promise<void> {
    const process = this.processes.get(name);
    if (process) {
      await process.restart();
    }
  }

  /**
   * Restart all processes
   */
  async restartAll(): Promise<void> {
    for (const process of this.processes.values()) {
      await process.restart();
    }
  }
}

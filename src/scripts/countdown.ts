/**
 * Countdown Timer Web Component
 *
 * A custom element that displays a countdown timer with days, hours, minutes, and seconds.
 * Supports optional start time for scheduled countdowns and dispatches events for lifecycle hooks.
 *
 * @example
 * Basic countdown (starts immediately):
 * ```html
 * <count-down data-end-time="2024/12/25-23/59/59"></count-down>
 * ```
 *
 * @example
 * Scheduled countdown (starts at specific time):
 * ```html
 * <count-down
 *   data-start-time="2024/12/01-00/00/00"
 *   data-end-time="2024/12/25-23/59/59"
 * ></count-down>
 * ```
 *
 * @fires countdown-update - Fired every second with remaining time details
 * @fires countdown-end - Fired when countdown reaches zero
 * @fires countdown-error - Fired when an error occurs during initialization
 */

// ============================================================================
// Type Definitions
// ============================================================================

/**
 * Time unit types supported by the countdown
 */
type TimeUnit = "days" | "hours" | "minutes" | "seconds";

/**
 * Represents a single time unit with its value
 */
interface TimeValue {
  readonly value: number;
  readonly unit: TimeUnit;
}

/**
 * Date configuration with 1-indexed month (human-readable)
 */
interface DateConfig {
  readonly year: number;
  readonly month: number; // 1-12 (January = 1, December = 12)
  readonly day: number;
  readonly hours: number;
  readonly minutes: number;
  readonly seconds: number;
}

/**
 * Parsed date-time with 0-indexed month (JavaScript Date format)
 */
interface ParsedDateTime {
  readonly year: number;
  readonly month: number; // 0-indexed (January = 0, December = 11)
  readonly day: number;
  readonly hours: number;
  readonly minutes: number;
  readonly seconds: number;
}

/**
 * DOM section elements for each time unit display
 */
interface CountdownSectionElements {
  readonly days: HTMLElement;
  readonly hours: HTMLElement;
  readonly minutes: HTMLElement;
  readonly seconds: HTMLElement;
}

/**
 * Configuration for time unit display labels
 */
type TimeUnitLabels = Partial<Record<TimeUnit, string>>;

// ============================================================================
// Web Component
// ============================================================================

if (!customElements.get("count-down")) {
  class CountdownElement extends HTMLElement {
    // Component Configuration
    public static readonly COMPONENT_NAME = "count-down" as const;

    // Time Conversion Constants
    private static readonly MILLISECONDS_PER_SECOND = 1000;
    private static readonly MILLISECONDS_PER_MINUTE = 60 * CountdownElement.MILLISECONDS_PER_SECOND;
    private static readonly MILLISECONDS_PER_HOUR = 60 * CountdownElement.MILLISECONDS_PER_MINUTE;
    private static readonly MILLISECONDS_PER_DAY = 24 * CountdownElement.MILLISECONDS_PER_HOUR;

    // Display Configuration
    private static readonly DEFAULT_UPDATE_INTERVAL_MS = 1000; // Update every second
    private static readonly DEFAULT_ZERO_PAD_ENABLED = true; // Enable zero-padding by default
    private static readonly START_TIME_CHECK_INTERVAL_MS = 1000; // Check start time every second

    // Data Attribute Names
    private static readonly ATTRIBUTE_END_TIME = "data-end-time" as const;
    private static readonly ATTRIBUTE_START_TIME = "data-start-time" as const;

    // CSS Class Names
    private static readonly CLASS_SECTION = "countdown-section" as const;
    private static readonly CLASS_AMOUNT = "countdown-amount" as const;
    private static readonly CLASS_WORD = "countdown-word" as const;
    private static readonly CLASS_HIDDEN = "hidden" as const;

    // Instance State
    private countdownIntervalId: ReturnType<typeof setInterval> | null = null; // Main countdown timer interval
    private startTimeCheckIntervalId: ReturnType<typeof setInterval> | null = null; // Start time monitoring interval
    private isComponentInitialized = false; // Flag to prevent duplicate initialization
    private countdownTargetDate: Date | null = null; // The target end date for the countdown
    private isCountdownActive = false; // Whether the countdown is currently running
    private cachedTimeValues: readonly TimeValue[] = []; // Last calculated time values
    private readonly updateIntervalMs: number = CountdownElement.DEFAULT_UPDATE_INTERVAL_MS; // Update frequency
    private readonly shouldZeroPad: boolean = CountdownElement.DEFAULT_ZERO_PAD_ENABLED; // Whether to pad numbers
    private displaySections: CountdownSectionElements | null = null; // DOM elements for each time unit
    private readonly timeUnitLabels: TimeUnitLabels = {
      days: "day",
      hours: "hr",
      minutes: "min",
      seconds: "sec",
    }; // Custom labels for time units

    /**
     * Called when element is inserted into DOM
     * Initializes the countdown on first connection only
     * @override
     */
    connectedCallback(): void {
      if (this.isComponentInitialized) {
        return;
      }
      this.initialize();
      this.isComponentInitialized = true;
    }

    /**
     * Called when element is removed from DOM
     * Cleans up all intervals and resources
     * @override
     */
    disconnectedCallback(): void {
      this.cleanup();
      this.isComponentInitialized = false;
    }

    // ============================================================================
    // Initialization & Cleanup
    // ============================================================================

    /**
     * Initializes the countdown component
     * Validates required attributes and starts either immediately or schedules for later
     * @private
     */
    private initialize(): void {
      const endTimeString = this.getAttribute(CountdownElement.ATTRIBUTE_END_TIME);
      const startTimeString = this.getAttribute(CountdownElement.ATTRIBUTE_START_TIME);

      if (!endTimeString) {
        this.logWarning("Missing data-end-time attribute");
        return;
      }

      // Start immediately if start time has passed or is not specified
      if (this.hasStartTimePassed(startTimeString)) {
        this.startCountdown(endTimeString);
      } else {
        this.scheduleStartTimeCheck(startTimeString, endTimeString);
      }
    }

    /**
     * Schedules periodic checks to monitor when the start time arrives
     * Once start time is reached, begins the countdown to end time
     *
     * @param startTimeString - The start time string to monitor
     * @param endTimeString - The end time string to countdown to
     * @private
     */
    private scheduleStartTimeCheck(startTimeString: string | null, endTimeString: string): void {
      if (!startTimeString) {
        return;
      }

      this.clearStartTimeMonitoring();

      // Poll every second to check if start time has arrived
      this.startTimeCheckIntervalId = setInterval(() => {
        if (this.hasStartTimePassed(startTimeString)) {
          this.clearStartTimeMonitoring();
          this.startCountdown(endTimeString);
        }
      }, CountdownElement.START_TIME_CHECK_INTERVAL_MS);
    }

    /**
     * Cleans up the start time monitoring interval
     * @private
     */
    private clearStartTimeMonitoring(): void {
      if (this.startTimeCheckIntervalId) {
        clearInterval(this.startTimeCheckIntervalId);
        this.startTimeCheckIntervalId = null;
      }
    }

    /**
     * Cleans up all component resources and resets state
     * @private
     */
    private cleanup(): void {
      this.clearStartTimeMonitoring();
      this.stopCountdownTimer();
      this.isCountdownActive = false;
      this.countdownTargetDate = null;
      this.displaySections = null;
    }

    // ============================================================================
    // Countdown Control
    // ============================================================================

    /**
     * Starts the countdown timer with the specified end time
     * Parses the end time, creates DOM elements, and begins updating
     *
     * @param endTimeString - The end time string in format "YYYY/MM/DD-HH/MM/SS"
     * @private
     */
    private startCountdown(endTimeString: string): void {
      try {
        const parsedEndTime = this.parseDateTime(endTimeString);
        if (!parsedEndTime) {
          throw new Error("Failed to parse end time");
        }

        this.countdownTargetDate = this.createDateFromParsed(parsedEndTime);
        this.displaySections = this.createDisplaySections();
        this.startCountdownTimer();
      } catch (error) {
        const errorMessage = this.formatErrorMessage(error);
        this.logError(errorMessage);
        this.dispatchCountdownError(errorMessage);
      }
    }

    /**
     * Starts the countdown interval timer
     * Updates the display every second until countdown completes
     * @private
     */
    private startCountdownTimer(): void {
      // Clear any existing countdown timer
      this.stopCountdownTimer();

      this.isCountdownActive = true;

      // Set up interval to update countdown every second
      this.countdownIntervalId = setInterval(
        () => this.updateCountdownDisplay(),
        this.updateIntervalMs
      );

      // Perform initial update immediately
      this.updateCountdownDisplay();
    }

    /**
     * Stops the countdown timer and clears the interval
     * @private
     */
    private stopCountdownTimer(): void {
      if (this.countdownIntervalId) {
        clearInterval(this.countdownIntervalId);
        this.countdownIntervalId = null;
      }
    }

    /**
     * Updates the countdown display with current remaining time
     * Handles countdown completion and dispatches update events
     * @private
     */
    private updateCountdownDisplay(): void {
      if (!this.countdownTargetDate || !this.displaySections) {
        return;
      }

      const remainingTimeValues = this.calculateRemainingTime(this.countdownTargetDate);

      // Check if countdown has reached zero
      if (this.isCountdownComplete(remainingTimeValues)) {
        this.handleCountdownCompletion();
        return;
      }

      // Update cached values and DOM
      this.cachedTimeValues = remainingTimeValues;
      this.updateDOMElements(remainingTimeValues);
      this.dispatchCountdownUpdate(remainingTimeValues);
    }

    /**
     * Handles countdown completion
     * Stops the timer and dispatches completion event
     * @private
     */
    private handleCountdownCompletion(): void {
      this.isCountdownActive = false;
      this.stopCountdownTimer();
      this.dispatchCountdownEnd();
    }

    // ============================================================================
    // Date Utilities
    // ============================================================================

    /**
     * Creates a JavaScript Date object from parsed date-time components
     *
     * @param parsedDateTime - Parsed date-time with 0-indexed month
     * @returns JavaScript Date object
     * @private
     */
    private createDateFromParsed(parsedDateTime: ParsedDateTime): Date {
      return new Date(
        parsedDateTime.year,
        parsedDateTime.month,
        parsedDateTime.day,
        parsedDateTime.hours,
        parsedDateTime.minutes,
        parsedDateTime.seconds
      );
    }

    /**
     * Calculates the remaining time between target date and current date
     * Breaks down the difference into days, hours, minutes, and seconds
     *
     * @param targetDate - The target end date for the countdown
     * @param currentDate - The current date (defaults to now)
     * @returns Array of time values in descending order (days, hours, minutes, seconds)
     * @private
     */
    private calculateRemainingTime(
      targetDate: Date,
      currentDate: Date = new Date()
    ): readonly TimeValue[] {
      // Calculate total difference in milliseconds (never negative)
      const totalMilliseconds = Math.max(0, targetDate.getTime() - currentDate.getTime());

      // Extract days
      const daysRemaining = Math.floor(totalMilliseconds / CountdownElement.MILLISECONDS_PER_DAY);
      const millisecondsAfterDays = totalMilliseconds % CountdownElement.MILLISECONDS_PER_DAY;

      // Extract hours
      const hoursRemaining = Math.floor(
        millisecondsAfterDays / CountdownElement.MILLISECONDS_PER_HOUR
      );
      const millisecondsAfterHours = millisecondsAfterDays % CountdownElement.MILLISECONDS_PER_HOUR;

      // Extract minutes
      const minutesRemaining = Math.floor(
        millisecondsAfterHours / CountdownElement.MILLISECONDS_PER_MINUTE
      );
      const millisecondsAfterMinutes =
        millisecondsAfterHours % CountdownElement.MILLISECONDS_PER_MINUTE;

      // Extract seconds
      const secondsRemaining = Math.floor(
        millisecondsAfterMinutes / CountdownElement.MILLISECONDS_PER_SECOND
      );

      return Object.freeze([
        Object.freeze({ value: daysRemaining, unit: "days" as const }),
        Object.freeze({ value: hoursRemaining, unit: "hours" as const }),
        Object.freeze({ value: minutesRemaining, unit: "minutes" as const }),
        Object.freeze({ value: secondsRemaining, unit: "seconds" as const }),
      ]);
    }

    /**
     * Checks if countdown has reached zero across all time units
     *
     * @param timeValues - Array of time values to check
     * @returns True if all values are zero, false otherwise
     * @private
     */
    private isCountdownComplete(timeValues: readonly TimeValue[]): boolean {
      return timeValues.every(timeValue => timeValue.value === 0);
    }

    // ============================================================================
    // Date Parsing Utilities
    // ============================================================================

    /**
     * Parses a date-time string in format "YYYY/MM/DD-HH/MM/SS"
     * Validates format and converts month to 0-indexed for JavaScript Date
     *
     * @param dateTimeString - The date-time string to parse
     * @returns Parsed date-time object or null if string is empty
     * @throws Error if the format is invalid or contains invalid values
     * @private
     */
    private parseDateTime(dateTimeString: string | null): ParsedDateTime | null {
      if (!dateTimeString?.trim()) {
        return null;
      }

      const trimmedDateTime = dateTimeString.trim();
      const [datePortion, timePortion] = trimmedDateTime.split("-");

      // Validate that both date and time portions exist
      if (!datePortion || !timePortion) {
        throw new Error(`Invalid format. Expected "YYYY/MM/DD-HH/MM/SS", got: ${dateTimeString}`);
      }

      // Parse date and time components
      const dateComponents = datePortion.split("/").map(Number);
      const timeComponents = timePortion.split("/").map(Number);

      // Validate component counts
      if (dateComponents.length !== 3 || timeComponents.length !== 3) {
        throw new Error(`Invalid format. Expected "YYYY/MM/DD-HH/MM/SS", got: ${dateTimeString}`);
      }

      const [year, month, day] = dateComponents;
      const [hours, minutes, seconds] = timeComponents;

      // Validate that all components are valid numbers
      if (
        isNaN(year) ||
        isNaN(month) ||
        isNaN(day) ||
        isNaN(hours) ||
        isNaN(minutes) ||
        isNaN(seconds)
      ) {
        throw new Error(`Invalid date/time values in: ${dateTimeString}`);
      }

      return Object.freeze({
        year,
        month: month - 1, // Convert from 1-indexed (human) to 0-indexed (JavaScript)
        day,
        hours: hours || 0,
        minutes: minutes || 0,
        seconds: seconds || 0,
      });
    }

    /**
     * Checks if a start time has passed relative to current time
     * Used to determine if countdown should begin immediately
     *
     * @param startTimeString - The start time string to check (null means start immediately)
     * @returns True if start time has passed or is not specified, false otherwise
     * @private
     */
    private hasStartTimePassed(startTimeString: string | null): boolean {
      // No start time specified means start immediately
      if (!startTimeString) {
        return true;
      }

      try {
        const parsedStartTime = this.parseDateTime(startTimeString);

        // Invalid start time means start immediately
        if (!parsedStartTime) {
          return true;
        }

        const startDate = this.createDateFromParsed(parsedStartTime);
        const currentTimestamp = Date.now();

        return startDate.getTime() <= currentTimestamp;
      } catch {
        // On error, default to starting immediately
        return true;
      }
    }

    // ============================================================================
    // Formatting Utilities
    // ============================================================================

    /**
     * Formats a number with optional zero padding
     * Example: 5 becomes "05" when zero padding is enabled
     *
     * @param numericValue - The number to format
     * @param shouldPad - Whether to pad with leading zero
     * @returns Formatted string representation
     * @private
     */
    private formatNumber(numericValue: number, shouldPad: boolean): string {
      return shouldPad ? String(numericValue).padStart(2, "0") : String(numericValue);
    }

    /**
     * Pluralizes a word based on the numeric value
     * Example: "day" becomes "days" when value is not 1
     *
     * @param word - The word to potentially pluralize
     * @param numericValue - The value determining singular/plural
     * @returns Pluralized word if value is not 1, original word otherwise
     * @private
     */
    private pluralize(word: string, numericValue: number): string {
      return numericValue !== 1 ? `${word}s` : word;
    }

    // ============================================================================
    // DOM Rendering Utilities
    // ============================================================================

    /**
     * Creates DOM sections for each time unit (days, hours, minutes, seconds)
     * Appends the sections to the component and returns references to them
     *
     * @returns Object containing references to all display section elements
     * @private
     */
    private createDisplaySections(): CountdownSectionElements {
      const createTimeUnitSection = (timeUnit: TimeUnit): HTMLElement => {
        // Create main section container
        const sectionElement = document.createElement("div");
        sectionElement.className = `${CountdownElement.CLASS_SECTION} countdown-${timeUnit}-section`;

        // Create inner container for amount and label
        const contentContainer = document.createElement("div");

        // Create amount display element (shows the numeric value)
        const amountElement = document.createElement("span");
        amountElement.className = CountdownElement.CLASS_AMOUNT;

        // Create label display element (shows "day", "hr", etc.)
        const labelElement = document.createElement("span");
        labelElement.className = CountdownElement.CLASS_WORD;

        // Assemble the DOM structure
        contentContainer.appendChild(amountElement);
        contentContainer.appendChild(labelElement);
        sectionElement.appendChild(contentContainer);

        return sectionElement;
      };

      // Create sections for each time unit
      const daysSection = createTimeUnitSection("days");
      const hoursSection = createTimeUnitSection("hours");
      const minutesSection = createTimeUnitSection("minutes");
      const secondsSection = createTimeUnitSection("seconds");

      // Append sections to the component in order
      this.appendChild(daysSection);
      this.appendChild(hoursSection);
      this.appendChild(minutesSection);
      this.appendChild(secondsSection);

      return {
        days: daysSection,
        hours: hoursSection,
        minutes: minutesSection,
        seconds: secondsSection,
      };
    }

    /**
     * Updates the DOM elements with new time values
     * Updates both the numeric display and unit labels
     *
     * @param timeValues - Array of time values to display
     * @private
     */
    private updateDOMElements(timeValues: readonly TimeValue[]): void {
      if (!this.displaySections) {
        return;
      }

      timeValues.forEach(({ value, unit }) => {
        const sectionElement = this.displaySections![unit];

        // Update numeric amount display
        const amountElement = sectionElement.querySelector<HTMLElement>(
          `.${CountdownElement.CLASS_AMOUNT}`
        );
        if (amountElement) {
          amountElement.textContent = this.formatNumber(value, this.shouldZeroPad);
        }

        // Update unit label display
        const labelElement = sectionElement.querySelector<HTMLElement>(
          `.${CountdownElement.CLASS_WORD}`
        );
        if (labelElement) {
          const unitLabel = this.timeUnitLabels[unit] || unit;
          labelElement.textContent = this.pluralize(unitLabel, value);
        }

        // Hide days section when it reaches zero
        if (unit === "days") {
          sectionElement.classList.toggle(CountdownElement.CLASS_HIDDEN, value === 0);
        }
      });
    }

    // ============================================================================
    // Event Dispatching
    // ============================================================================

    /**
     * Dispatches a countdown update event with current time values
     *
     * @param timeValues - Current remaining time values
     * @private
     */
    private dispatchCountdownUpdate(timeValues: readonly TimeValue[]): void {
      this.dispatchEvent(
        new CustomEvent("countdown-update", {
          detail: timeValues,
          bubbles: true,
          cancelable: true,
        })
      );
    }

    /**
     * Dispatches a countdown end event when timer reaches zero
     * @private
     */
    private dispatchCountdownEnd(): void {
      this.dispatchEvent(
        new CustomEvent("countdown-end", {
          bubbles: true,
          cancelable: true,
        })
      );
    }

    /**
     * Dispatches a countdown error event when initialization fails
     *
     * @param errorMessage - The error message to include
     * @private
     */
    private dispatchCountdownError(errorMessage: string): void {
      this.dispatchEvent(
        new CustomEvent("countdown-error", {
          detail: { error: errorMessage },
          bubbles: true,
          cancelable: true,
        })
      );
    }

    // ============================================================================
    // Utility Methods
    // ============================================================================

    /**
     * Formats an error object into a readable string message
     * Handles both Error objects and unknown error types
     *
     * @param error - The error to format
     * @returns Formatted error message string
     * @private
     */
    private formatErrorMessage(error: unknown): string {
      if (error instanceof Error) {
        return error.message;
      }
      return String(error);
    }

    // ============================================================================
    // Logging Utilities
    // ============================================================================

    /**
     * Logs a warning message with component prefix
     *
     * @param message - The warning message to log
     * @private
     */
    private logWarning(message: string): void {
      console.warn(`[Countdown] ${message}`);
    }

    /**
     * Logs an error message with component prefix
     *
     * @param message - The error message to log
     * @private
     */
    private logError(message: string): void {
      console.error(`[Countdown] ${message}`);
    }
  }

  customElements.define(CountdownElement.COMPONENT_NAME, CountdownElement);
}

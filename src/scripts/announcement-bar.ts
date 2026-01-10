/**
 * AnnouncementBar Web Component
 *
 * A custom element that manages an announcement bar slider with support for
 * both desktop and mobile configurations. Supports Splide.js slider integration
 * with auto-scroll and standard slider modes.
 *
 * @example
 * ```html
 * <announcement-bar
 *   data-desktop-auto-slider="true"
 *   data-desktop-gap="1"
 *   data-desktop-autoslider-speed="1"
 *   data-desktop-pause-on-hover="true"
 *   data-mobile-auto-slider="true"
 *   data-mobile-gap="0.5"
 *   data-mobile-autoslider-speed="1"
 * >
 *   <div js-slider>
 *     <!-- Slider content -->
 *   </div>
 * </announcement-bar>
 * ```
 */

// ============================================================================
// Type Definitions
// ============================================================================

/**
 * Auto-scroll extension interface for Splide
 */
interface SplideAutoScrollExtension {
  new (): unknown;
}

/**
 * Extension registry for Splide plugins
 */
interface SplideExtensionRegistry {
  AutoScroll?: SplideAutoScrollExtension;
}

/**
 * Splide extensions container
 */
interface SplideExtensions {
  Extensions?: SplideExtensionRegistry;
}

/**
 * Splide.js global type declaration
 */
declare global {
  interface Window {
    Splide: typeof Splide;
    splide?: SplideExtensions;
  }

  class Splide {
    constructor(selector: string | HTMLElement, options?: Partial<SliderOptions>);
    mount(extensions?: SplideExtensionRegistry): Splide;
    destroy(): void;
  }
}

/**
 * Splide slider type options
 */
type SliderType = "loop" | "slide" | "fade";

/**
 * Slider direction options
 */
type SliderDirection = "ltr" | "rtl" | "ttb";

/**
 * Auto-scroll configuration for Splide
 */
interface AutoScrollConfig {
  readonly speed: number;
  readonly pauseOnHover: boolean;
}

/**
 * Base slider options common to all slider configurations
 */
interface BaseSliderOptions {
  readonly drag: boolean;
  readonly snap: boolean;
  readonly pagination: boolean;
  readonly arrows: boolean;
  readonly type: SliderType;
}

/**
 * Auto-scroll slider options
 */
interface AutoScrollSliderOptions extends BaseSliderOptions {
  readonly gap?: string;
  readonly autoScroll?: AutoScrollConfig;
  readonly fixedWidth?: string;
}

/**
 * Standard slider options with autoplay
 */
interface StandardSliderOptions extends BaseSliderOptions {
  readonly type: SliderType;
  readonly direction?: SliderDirection;
  readonly autoplay?: boolean;
  readonly arrows: boolean;
  readonly interval?: number;
  readonly rewind?: boolean;
  readonly perMove?: number;
  readonly height?: number;
  readonly waitForTransition?: boolean;
  readonly wheelSleep?: number;
  readonly wheel?: boolean;
  readonly releaseWheel?: boolean;
  readonly perPage?: number;
}

/**
 * Union type for all slider options
 */
type SliderOptions = AutoScrollSliderOptions | StandardSliderOptions;

/**
 * Result of slider options generation
 */
interface SliderOptionsResult {
  readonly autoScroll: string | null;
  readonly options: SliderOptions;
}

/**
 * Device breakpoint configuration
 */
interface BreakpointConfig {
  readonly maxWidth: number;
}

/**
 * Data attribute names for desktop configuration
 */
interface DesktopDataAttributes {
  readonly autoSlider: string;
  readonly gap: string;
  readonly autosliderSpeed: string;
  readonly pauseOnHover: string;
  readonly type: string;
  readonly direction: string;
  readonly autoplay: string;
  readonly arrowEnable: string;
  readonly interval: string;
  readonly height: string;
}

/**
 * Data attribute names for mobile configuration
 */
interface MobileDataAttributes {
  readonly autoSlider: string;
  readonly gap: string;
  readonly autosliderSpeed: string;
  readonly pauseOnHover: string;
  readonly type: string;
  readonly direction: string;
  readonly autoplay: string;
  readonly arrowEnable: string;
  readonly interval: string;
  readonly height: string;
}

/**
 * Union type for device-specific data attributes
 * Supports both desktop and mobile configurations
 */
type DeviceDataAttributes = DesktopDataAttributes | MobileDataAttributes;

// ============================================================================
// Web Component
// ============================================================================

if (!customElements.get("announcement-bar")) {
  class AnnouncementBar extends HTMLElement {
    // Component Configuration
    public static readonly COMPONENT_NAME = "announcement-bar" as const;
    private static readonly SLIDER_SELECTOR = "[js-slider]" as const;
    private static readonly MOBILE_BREAKPOINT: BreakpointConfig = {
      maxWidth: 767,
    } as const;

    // Default Slider Configuration
    private static readonly DEFAULT_SLIDER_OPTIONS: BaseSliderOptions = {
      drag: true,
      snap: true,
      pagination: false,
      arrows: false,
      type: "loop",
    } as const;

    // Data Attribute Names - Desktop
    private static readonly DESKTOP_DATA_ATTRIBUTES: DesktopDataAttributes = {
      autoSlider: "data-desktop-auto-slider",
      gap: "data-desktop-gap",
      autosliderSpeed: "data-desktop-autoslider-speed",
      pauseOnHover: "data-desktop-pause-on-hover",
      type: "data-desktop-type",
      direction: "data-desktop-direction",
      autoplay: "data-desktop-autoplay",
      arrowEnable: "data-desktop-arrow-enable",
      interval: "data-desktop-interval",
      height: "data-desktop-height",
    } as const;

    // Data Attribute Names - Mobile
    private static readonly MOBILE_DATA_ATTRIBUTES: MobileDataAttributes = {
      autoSlider: "data-mobile-auto-slider",
      gap: "data-mobile-gap",
      autosliderSpeed: "data-mobile-autoslider-speed",
      pauseOnHover: "data-mobile-pause-on-hover",
      type: "data-mobile-type",
      direction: "data-mobile-direction",
      autoplay: "data-mobile-autoplay",
      arrowEnable: "data-mobile-arrow-enable",
      interval: "data-mobile-interval",
      height: "data-mobile-height",
    } as const;

    // Slider Constants
    private static readonly WHEEL_SLEEP_DURATION = 1000; // Milliseconds to sleep after wheel event
    private static readonly DEFAULT_PER_MOVE = 1; // Number of slides to move per navigation action
    private static readonly DEFAULT_PER_PAGE = 1; // Number of slides visible per page
    private static readonly DEFAULT_AUTOSCROLL_SPEED = 1; // Default auto-scroll speed multiplier
    private static readonly DESKTOP_FIXED_WIDTH = "fit-content"; // Fixed width for desktop auto-scroll
    private static readonly MOBILE_FIXED_WIDTH = "max-content"; // Fixed width for mobile auto-scroll

    // Instance State
    private sliderContainer: HTMLElement | null = null; // Reference to the slider container element
    private isComponentInitialized = false; // Flag to prevent duplicate initialization

    constructor() {
      super();
      this.sliderContainer = this.querySelector<HTMLElement>(AnnouncementBar.SLIDER_SELECTOR);
    }

    /**
     * Called when the element is inserted into the DOM
     * Initializes the slider on first connection only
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
     * Called when the element is removed from the DOM
     * Cleans up resources and resets state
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
     * Initializes the announcement bar component
     * Determines device type and sets up appropriate slider configuration
     *
     * @private
     */
    private initialize(): void {
      if (!this.sliderContainer) {
        this.logWarning("Slider container not found");
        return;
      }

      const isMobileDevice = AnnouncementBar.isMobileDevice();

      if (isMobileDevice) {
        this.initializeMobileSlider();
      } else {
        this.initializeDesktopSlider();
      }
    }

    /**
     * Cleans up component resources and resets state
     *
     * @private
     */
    private cleanup(): void {
      this.sliderContainer = null;
    }

    // ============================================================================
    // Device Detection
    // ============================================================================

    /**
     * Checks if the current device is a mobile device based on viewport width
     *
     * @returns True if device is mobile, false otherwise
     * @private
     * @static
     */
    private static isMobileDevice(): boolean {
      const breakpoint = AnnouncementBar.MOBILE_BREAKPOINT.maxWidth;
      const mediaQuery = `(max-width: ${breakpoint}px)`;
      return window.matchMedia(mediaQuery).matches;
    }

    // ============================================================================
    // Slider Initialization
    // ============================================================================

    /**
     * Initializes the mobile slider configuration
     *
     * @private
     */
    private initializeMobileSlider(): void {
      const sliderConfig = this.buildMobileSliderOptions();
      this.mountSlider(sliderConfig, "Mobile");
    }

    /**
     * Initializes the desktop slider configuration
     *
     * @private
     */
    private initializeDesktopSlider(): void {
      const sliderConfig = this.buildDesktopSliderOptions();
      this.mountSlider(sliderConfig, "Desktop");
    }

    /**
     * Mounts a Splide slider instance with the provided configuration
     * Handles auto-scroll extension loading and error scenarios
     *
     * @param sliderConfig - The slider configuration to apply
     * @param deviceType - Device type label for logging (e.g., "Mobile", "Desktop")
     * @private
     */
    private mountSlider(sliderConfig: SliderOptionsResult, deviceType: string): void {
      if (!this.sliderContainer) {
        return;
      }

      if (!this.isSplideAvailable()) {
        this.logWarning("Splide.js is not loaded. Please ensure splide.min.js is included.");
        return;
      }

      try {
        const splideInstance = new window.Splide(this.sliderContainer, sliderConfig.options);

        if (sliderConfig.autoScroll) {
          this.mountWithAutoScroll(splideInstance);
        } else {
          splideInstance.mount();
        }

        this.logDebug(`${deviceType} slider initialized`, sliderConfig);
      } catch (error) {
        const errorMessage = this.formatErrorMessage(error);
        this.logWarning(`Failed to initialize ${deviceType.toLowerCase()} slider: ${errorMessage}`);
      }
    }

    /**
     * Mounts a Splide instance with auto-scroll extension if available
     * Falls back to standard mounting if extension is not loaded
     *
     * @param splideInstance - The Splide instance to mount
     * @private
     */
    private mountWithAutoScroll(splideInstance: Splide): void {
      const autoScrollExtension = window?.splide?.Extensions?.AutoScroll;

      console.log({ autoScrollExtension });

      if (autoScrollExtension) {
        splideInstance.mount({ AutoScroll: autoScrollExtension });
      } else {
        this.logWarning(
          "Auto-scroll extension not found. Please ensure splide-extension-auto-scroll.min.js is loaded."
        );
        splideInstance.mount();
      }
    }

    // ============================================================================
    // Slider Options Building - Main Methods
    // ============================================================================

    /**
     * Builds slider options for desktop configuration
     *
     * @returns Object containing auto-scroll flag and slider options
     * @private
     */
    private buildDesktopSliderOptions(): SliderOptionsResult {
      const attributes = AnnouncementBar.DESKTOP_DATA_ATTRIBUTES;
      const fixedWidth = AnnouncementBar.DESKTOP_FIXED_WIDTH;

      return this.buildSliderOptions(attributes, fixedWidth);
    }

    /**
     * Builds slider options for mobile configuration
     *
     * @returns Object containing auto-scroll flag and slider options
     * @private
     */
    private buildMobileSliderOptions(): SliderOptionsResult {
      const attributes = AnnouncementBar.MOBILE_DATA_ATTRIBUTES;
      const fixedWidth = AnnouncementBar.MOBILE_FIXED_WIDTH;

      return this.buildSliderOptions(attributes, fixedWidth);
    }

    /**
     * Builds slider options based on attributes and device type
     * Determines whether to use auto-scroll or standard slider mode
     *
     * @param attributes - Data attribute names for the current device type
     * @param fixedWidth - Fixed width value for auto-scroll mode
     * @returns Object containing auto-scroll flag and slider options
     * @private
     */
    private buildSliderOptions(
      attributes: DeviceDataAttributes,
      fixedWidth: string
    ): SliderOptionsResult {
      const hasAutoScrollEnabled = this.hasAttribute(attributes.autoSlider);

      console.log({ hasAutoScrollEnabled });

      if (hasAutoScrollEnabled) {
        return this.buildAutoScrollOptions(attributes, fixedWidth);
      }

      return this.buildStandardSliderOptions(attributes);
    }

    // ============================================================================
    // Slider Options Building - Auto-Scroll Mode
    // ============================================================================

    /**
     * Builds auto-scroll slider options
     * Auto-scroll mode provides continuous scrolling animation
     *
     * @param attributes - Data attribute names for the current device type
     * @param fixedWidth - Fixed width value for the slider
     * @returns Object containing auto-scroll flag and slider options
     * @private
     */
    private buildAutoScrollOptions(
      attributes: DeviceDataAttributes,
      fixedWidth: string
    ): SliderOptionsResult {
      // Extract gap value and convert to rem units if present
      const gapValueInRem = this.getAttribute(attributes.gap);

      // Extract scroll speed with fallback to default
      const scrollSpeed = this.getNumericAttribute(attributes.autosliderSpeed);

      // Determine if slider should pause when user hovers over it
      const shouldPauseOnHover = this.getBooleanAttribute(attributes.pauseOnHover);

      // Configure auto-scroll behavior
      const autoScrollConfig: AutoScrollConfig = {
        speed: scrollSpeed ?? AnnouncementBar.DEFAULT_AUTOSCROLL_SPEED,
        pauseOnHover: shouldPauseOnHover ?? false,
      };

      // Build complete slider options with auto-scroll configuration
      const sliderOptions: AutoScrollSliderOptions = {
        ...AnnouncementBar.DEFAULT_SLIDER_OPTIONS,
        gap: gapValueInRem ? `${gapValueInRem}rem` : undefined,
        autoScroll: autoScrollConfig,
        fixedWidth,
      };

      const autoScrollAttributeValue = this.getAttribute(attributes.autoSlider);

      console.log({ sliderOptions });

      return {
        autoScroll: autoScrollAttributeValue,
        options: sliderOptions,
      };
    }

    // ============================================================================
    // Slider Options Building - Standard Mode
    // ============================================================================

    /**
     * Builds standard slider options (non-auto-scroll)
     * Standard mode supports autoplay, direction, and type configurations
     *
     * @param attributes - Data attribute names for the current device type
     * @returns Object containing auto-scroll flag and slider options
     * @private
     */
    private buildStandardSliderOptions(attributes: DeviceDataAttributes): SliderOptionsResult {
      // Extract slider configuration from HTML attributes
      const sliderType = this.getSliderType(attributes.type);
      const sliderDirection = this.getSliderDirection(attributes.direction);
      const isAutoplayEnabled = this.getBooleanAttribute(attributes.autoplay) ?? false;
      const areArrowsEnabled = this.getBooleanAttribute(attributes.arrowEnable) ?? false;
      const autoplayIntervalMs = this.getIntegerAttribute(attributes.interval);
      const sliderHeightPx = this.getIntegerAttribute(attributes.height);

      // Build base slider options with common settings
      const baseSliderOptions: StandardSliderOptions = {
        ...AnnouncementBar.DEFAULT_SLIDER_OPTIONS,
        type: sliderType,
        direction: sliderDirection,
        autoplay: isAutoplayEnabled,
        arrows: areArrowsEnabled,
      };

      // Progressively enhance options based on configuration
      // Each method adds conditional options based on specific features
      const optionsWithAutoplay = this.addAutoplayOptions(
        baseSliderOptions,
        isAutoplayEnabled,
        autoplayIntervalMs
      );

      const optionsWithDirection = this.addDirectionOptions(
        optionsWithAutoplay,
        sliderDirection,
        sliderHeightPx
      );

      const completeSliderOptions = this.addTypeSpecificOptions(optionsWithDirection, sliderType);

      const autoScrollAttributeValue = this.getAttribute(attributes.autoSlider);

      return {
        autoScroll: autoScrollAttributeValue,
        options: completeSliderOptions,
      };
    }

    /**
     * Gets the slider type from attributes with fallback to default
     *
     * @param attributeName - The attribute name for slider type
     * @returns The slider type
     * @private
     */
    private getSliderType(attributeName: string): SliderType {
      const typeValue = this.getAttribute(attributeName);
      return (typeValue ?? "loop") as SliderType;
    }

    /**
     * Gets the slider direction from attributes
     *
     * @param attributeName - The attribute name for slider direction
     * @returns The slider direction or undefined
     * @private
     */
    private getSliderDirection(attributeName: string): SliderDirection | undefined {
      const directionValue = this.getAttribute(attributeName);
      return directionValue as SliderDirection | undefined;
    }

    /**
     * Adds autoplay-specific options to the slider configuration
     * Only applies when autoplay is enabled and interval is specified
     *
     * @param sliderOptions - Current slider options
     * @param isAutoplayEnabled - Whether autoplay is enabled
     * @param autoplayIntervalMs - Autoplay interval in milliseconds
     * @returns Updated slider options with autoplay configuration
     * @private
     */
    private addAutoplayOptions(
      sliderOptions: StandardSliderOptions,
      isAutoplayEnabled: boolean,
      autoplayIntervalMs: number | null
    ): StandardSliderOptions {
      // Only add autoplay options if feature is enabled and interval is set
      if (!isAutoplayEnabled || autoplayIntervalMs === null) {
        return sliderOptions;
      }

      return {
        ...sliderOptions,
        rewind: true, // Allow rewinding to first slide after reaching the end
        perMove: AnnouncementBar.DEFAULT_PER_MOVE, // Move one slide at a time
        interval: autoplayIntervalMs,
      };
    }

    /**
     * Adds direction-specific options for top-to-bottom (ttb) direction
     * Configures vertical scrolling with mouse wheel support
     *
     * @param sliderOptions - Current slider options
     * @param sliderDirection - Slider direction (ltr, rtl, or ttb)
     * @param sliderHeightPx - Slider height in pixels
     * @returns Updated slider options with direction configuration
     * @private
     */
    private addDirectionOptions(
      sliderOptions: StandardSliderOptions,
      sliderDirection: SliderDirection | undefined,
      sliderHeightPx: number | null
    ): StandardSliderOptions {
      const isVerticalSlider = sliderDirection === "ttb";
      const hasDefinedHeight = sliderHeightPx !== null;

      // Vertical sliders require explicit height configuration
      if (!isVerticalSlider || !hasDefinedHeight) {
        return sliderOptions;
      }

      return {
        ...sliderOptions,
        height: sliderHeightPx,
        waitForTransition: true, // Wait for transition to complete before next action
        wheelSleep: AnnouncementBar.WHEEL_SLEEP_DURATION, // Prevent rapid wheel scrolling
        wheel: true, // Enable mouse wheel navigation
        releaseWheel: true, // Release wheel control after scrolling
      };
    }

    /**
     * Adds type-specific options for slide type
     * Configures pagination behavior for non-looping sliders
     *
     * @param sliderOptions - Current slider options
     * @param sliderType - Slider type (loop, slide, or fade)
     * @returns Updated slider options with type-specific configuration
     * @private
     */
    private addTypeSpecificOptions(
      sliderOptions: StandardSliderOptions,
      sliderType: SliderType
    ): StandardSliderOptions {
      // Only "slide" type needs additional configuration
      if (sliderType !== "slide") {
        return sliderOptions;
      }

      return {
        ...sliderOptions,
        perPage: AnnouncementBar.DEFAULT_PER_PAGE, // Show one slide per page
      };
    }

    // ============================================================================
    // Attribute Helpers
    // ============================================================================

    /**
     * Retrieves and parses a boolean attribute value from the element
     * Supports strict boolean parsing (only "true" returns true)
     *
     * @param attributeName - The name of the attribute to retrieve
     * @returns True if attribute value is exactly "true", false if "false", null if not set
     * @private
     */
    private getBooleanAttribute(attributeName: string): boolean | null {
      const attributeValue = this.getAttribute(attributeName);

      if (attributeValue === null) {
        return null;
      }

      return attributeValue === "true";
    }

    /**
     * Retrieves and parses a numeric (float) attribute value from the element
     * Handles decimal values and provides validation
     *
     * @param attributeName - The name of the attribute to retrieve
     * @returns Parsed floating-point number or null if attribute is not set or invalid
     * @private
     */
    private getNumericAttribute(attributeName: string): number | null {
      const attributeValue = this.getAttribute(attributeName);

      if (attributeValue === null) {
        return null;
      }

      const parsedNumber = parseFloat(attributeValue);
      return isNaN(parsedNumber) ? null : parsedNumber;
    }

    /**
     * Retrieves and parses an integer attribute value from the element
     * Uses base-10 parsing and validates the result
     *
     * @param attributeName - The name of the attribute to retrieve
     * @returns Parsed integer value or null if attribute is not set or invalid
     * @private
     */
    private getIntegerAttribute(attributeName: string): number | null {
      const attributeValue = this.getAttribute(attributeName);

      if (attributeValue === null) {
        return null;
      }

      const parsedInteger = parseInt(attributeValue, 10);
      return isNaN(parsedInteger) ? null : parsedInteger;
    }

    // ============================================================================
    // Utility Methods
    // ============================================================================

    /**
     * Checks if the Splide library is available in the global scope
     *
     * @returns True if Splide is loaded, false otherwise
     * @private
     */
    private isSplideAvailable(): boolean {
      return typeof window.Splide !== "undefined";
    }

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
      console.warn(`[AnnouncementBar] ${message}`);
    }

    /**
     * Logs a debug message with component prefix
     *
     * @param message - The debug message to log
     * @param data - Optional data to log
     * @private
     */
    private logDebug(message: string, data?: unknown): void {
      if (data) {
        console.log(`[AnnouncementBar] ${message}`, data);
      } else {
        console.log(`[AnnouncementBar] ${message}`);
      }
    }
  }

  customElements.define(AnnouncementBar.COMPONENT_NAME, AnnouncementBar);
}

// ============================================================================
// Type Exports (for external use)
// ============================================================================

export type {
  SliderType,
  SliderDirection,
  AutoScrollConfig,
  BaseSliderOptions,
  AutoScrollSliderOptions,
  StandardSliderOptions,
  SliderOptions,
  SliderOptionsResult,
  BreakpointConfig,
};

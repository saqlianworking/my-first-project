/**
 * CouponCode Web Component
 *
 * A custom element that copies coupon codes to the clipboard when clicked.
 * Automatically extracts the coupon code from a button element within the component
 * and uses the modern Clipboard API for reliable cross-browser copying.
 *
 * @example
 * Basic usage with inline button:
 * ```html
 * <coupon-code>
 *   <button>SAVE20</button>
 * </coupon-code>
 * ```
 *
 * @example
 * Listening to copy events:
 * ```typescript
 * const couponElement = document.querySelector('coupon-code');
 *
 * couponElement.addEventListener('coupon-copied', (e) => {
 *   console.log('Copied:', e.detail.couponCode);
 *   // Show success message to user
 * });
 *
 * couponElement.addEventListener('coupon-copy-error', (e) => {
 *   console.error('Copy failed:', e.detail.error);
 *   // Show error message to user
 * });
 * ```
 *
 * @fires coupon-copied - Fired when coupon code is successfully copied to clipboard
 * @fires coupon-copy-error - Fired when copy operation fails
 */

// ============================================================================
// Type Definitions
// ============================================================================

/**
 * Event detail payload for successful coupon copy operation
 */
interface CouponCopiedEventDetail {
  readonly couponCode: string;
}

/**
 * Event detail payload for failed coupon copy operation
 */
interface CouponCopyErrorEventDetail {
  readonly error: string;
  readonly couponCode: string | null;
}

/**
 * Custom event dispatched when coupon code is successfully copied
 */
interface CouponCopiedEvent extends CustomEvent<CouponCopiedEventDetail> {
  readonly type: "coupon-copied";
}

/**
 * Custom event dispatched when coupon code copy operation fails
 */
interface CouponCopyErrorEvent extends CustomEvent<CouponCopyErrorEventDetail> {
  readonly type: "coupon-copy-error";
}

/**
 * Union type of all custom events dispatched by CouponCode component
 */
type CouponCodeEvent = CouponCopiedEvent | CouponCopyErrorEvent;

/**
 * Configuration for clipboard item creation
 */
interface ClipboardItemData {
  readonly [mimeType: string]: string | Blob;
}

// ============================================================================
// Web Component
// ============================================================================

if (!customElements.get("coupon-code")) {
  class CouponCode extends HTMLElement {
    // DOM Selectors
    private static readonly BUTTON_SELECTOR = "button" as const;

    // Clipboard Configuration
    private static readonly CLIPBOARD_MIME_TYPE = "text/plain" as const;

    // Event Names
    private static readonly EVENT_COUPON_COPIED = "coupon-copied" as const;
    private static readonly EVENT_COPY_ERROR = "coupon-copy-error" as const;

    // Event Listener Options
    private static readonly CLICK_LISTENER_OPTIONS = {
      passive: false, // Allow preventDefault() to work
    } as const;

    // Instance State
    private couponButton: HTMLButtonElement | null = null; // Reference to the button element
    private couponCodeValue: string | null = null; // The extracted coupon code text
    private isComponentInitialized = false; // Flag to prevent duplicate initialization
    private readonly boundCopyClickHandler: (event: MouseEvent) => Promise<void>; // Pre-bound event handler

    constructor() {
      super();
      // Pre-bind the click handler to maintain correct 'this' context
      this.boundCopyClickHandler = this.handleCopyClick.bind(this);
    }

    /**
     * Called when the element is inserted into the DOM
     * Initializes the component on first connection only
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
     * Cleans up event listeners and resources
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
     * Initializes the coupon code component
     * Locates the button element, extracts the coupon code, and sets up event listeners
     *
     * @private
     */
    private initialize(): void {
      const buttonElement = this.findButtonElement();

      console.log("buttonElement", buttonElement);

      if (!buttonElement) {
        this.logWarning(
          "No button element found. Please ensure a <button> element exists within <coupon-code>"
        );
        return;
      }

      this.couponButton = buttonElement;

      const extractedCouponCode = this.extractCouponCodeText(buttonElement);

      if (!extractedCouponCode) {
        this.logWarning("Button element has no text content to copy");
        return;
      }

      this.couponCodeValue = extractedCouponCode;
      this.attachClickListener();
    }

    /**
     * Cleans up event listeners and resets component state
     * @private
     */
    private cleanup(): void {
      this.detachClickListener();
      this.couponButton = null;
      this.couponCodeValue = null;
    }

    // ============================================================================
    // DOM Query Methods
    // ============================================================================

    /**
     * Finds the button element within this component
     * Searches for the first <button> element in the component's children
     *
     * @returns The button element or null if not found
     * @private
     */
    private findButtonElement(): HTMLButtonElement | null {
      const buttonElement = this.querySelector<HTMLButtonElement>(CouponCode.BUTTON_SELECTOR);
      return buttonElement ?? null;
    }

    /**
     * Extracts the coupon code text from the button element
     * Prioritizes innerText over textContent for better visible text extraction
     *
     * @param buttonElement - The button element containing the coupon code
     * @returns The trimmed coupon code text or null if empty
     * @private
     */
    private extractCouponCodeText(buttonElement: HTMLButtonElement): string | null {
      // Prefer innerText as it represents visible text without hidden elements
      const extractedText =
        buttonElement.innerText?.trim() ?? buttonElement.textContent?.trim() ?? null;

      return extractedText && extractedText.length > 0 ? extractedText : null;
    }

    // ============================================================================
    // Event Listener Management
    // ============================================================================

    /**
     * Attaches the click event listener to the button element
     * Uses a pre-bound handler to ensure proper 'this' context
     *
     * @private
     */
    private attachClickListener(): void {
      if (this.couponButton) {
        this.couponButton.addEventListener(
          "click",
          this.boundCopyClickHandler,
          CouponCode.CLICK_LISTENER_OPTIONS
        );
      }
    }

    /**
     * Removes the click event listener from the button element
     * @private
     */
    private detachClickListener(): void {
      if (this.couponButton) {
        this.couponButton.removeEventListener("click", this.boundCopyClickHandler);
      }
    }

    // ============================================================================
    // Event Handlers
    // ============================================================================

    /**
     * Handles the click event to copy coupon code to clipboard
     * Prevents default button behavior and stops event propagation
     *
     * @param clickEvent - The mouse click event
     * @private
     */
    private async handleCopyClick(clickEvent: MouseEvent): Promise<void> {
      // Prevent default button behavior (e.g., form submission)
      clickEvent.preventDefault();
      // Stop event from bubbling up to parent elements
      clickEvent.stopPropagation();

      if (!this.couponCodeValue) {
        this.logError("No coupon code text available to copy");
        return;
      }

      try {
        await CouponCode.copyTextToClipboard(this.couponCodeValue);
        this.dispatchCopySuccessEvent();
      } catch (error) {
        this.dispatchCopyErrorEvent(error);
      }
    }

    // ============================================================================
    // Clipboard Operations
    // ============================================================================

    /**
     * Copies text to the clipboard using the modern Clipboard API
     * Uses ClipboardItem for better browser compatibility and control
     *
     * @param textToCopy - The text to copy to clipboard
     * @returns Promise that resolves when copy is successful
     * @throws {Error} If clipboard API is not available in this browser
     * @throws {Error} If text is invalid or empty
     * @throws {Error} If clipboard write operation fails
     * @private
     * @static
     */
    private static async copyTextToClipboard(textToCopy: string): Promise<void> {
      // Validate clipboard API availability
      if (!CouponCode.isClipboardApiAvailable()) {
        throw new Error("Clipboard API is not available in this browser");
      }

      // Validate input text
      if (!CouponCode.isValidTextContent(textToCopy)) {
        throw new Error("Invalid text provided for clipboard copy");
      }

      try {
        const clipboardItem = CouponCode.createClipboardItem(textToCopy);
        await navigator.clipboard.write([clipboardItem]);
      } catch (error) {
        const errorMessage = CouponCode.extractErrorMessage(error);
        throw new Error(`Failed to copy to clipboard: ${errorMessage}`);
      }
    }

    /**
     * Creates a ClipboardItem with the specified text content
     * Encapsulates the clipboard item creation logic for reusability
     *
     * @param textContent - The text content to include in the clipboard item
     * @returns ClipboardItem configured with text/plain MIME type
     * @private
     * @static
     */
    private static createClipboardItem(textContent: string): ClipboardItem {
      const clipboardData: Record<string, Blob | string> = {
        [CouponCode.CLIPBOARD_MIME_TYPE]: textContent,
      };
      return new ClipboardItem(clipboardData);
    }

    /**
     * Checks if the Clipboard API is available in the current browser environment
     * Validates both the existence and functionality of the clipboard.write method
     *
     * @returns True if clipboard API is fully available, false otherwise
     * @private
     * @static
     */
    private static isClipboardApiAvailable(): boolean {
      return (
        typeof navigator !== "undefined" &&
        "clipboard" in navigator &&
        navigator.clipboard !== null &&
        typeof navigator.clipboard.write === "function"
      );
    }

    /**
     * Validates that the provided text is valid for clipboard operations
     * Checks for both type correctness and non-empty content after trimming
     *
     * @param textToValidate - The text to validate
     * @returns True if text is a non-empty string, false otherwise
     * @private
     * @static
     */
    private static isValidTextContent(textToValidate: unknown): textToValidate is string {
      return typeof textToValidate === "string" && textToValidate.trim().length > 0;
    }

    // ============================================================================
    // Event Dispatching
    // ============================================================================

    /**
     * Dispatches a custom event when coupon code is successfully copied to clipboard
     * Event includes the copied coupon code in the detail property
     *
     * @private
     */
    private dispatchCopySuccessEvent(): void {
      if (!this.couponCodeValue) {
        return;
      }

      const eventDetail: CouponCopiedEventDetail = {
        couponCode: this.couponCodeValue,
      };

      const successEvent = new CustomEvent<CouponCopiedEventDetail>(
        CouponCode.EVENT_COUPON_COPIED,
        {
          detail: eventDetail,
          bubbles: true, // Allow event to bubble up through the DOM
          cancelable: true, // Allow event to be canceled
        }
      );

      this.dispatchEvent(successEvent);
    }

    /**
     * Dispatches a custom event when coupon code copy operation fails
     * Logs the error and includes error details in the event payload
     *
     * @param error - The error that occurred during copy operation
     * @private
     */
    private dispatchCopyErrorEvent(error: unknown): void {
      const errorMessage = CouponCode.extractErrorMessage(error);
      this.logError(`Failed to copy coupon code: ${errorMessage}`);

      const eventDetail: CouponCopyErrorEventDetail = {
        error: errorMessage,
        couponCode: this.couponCodeValue,
      };

      const errorEvent = new CustomEvent<CouponCopyErrorEventDetail>(CouponCode.EVENT_COPY_ERROR, {
        detail: eventDetail,
        bubbles: true,
        cancelable: true,
      });

      this.dispatchEvent(errorEvent);
    }

    // ============================================================================
    // Utility Methods
    // ============================================================================

    /**
     * Extracts a human-readable error message from an unknown error value
     * Handles Error objects, string errors, and unknown error types
     *
     * @param error - The error value to extract message from
     * @returns The extracted error message string
     * @private
     * @static
     */
    private static extractErrorMessage(error: unknown): string {
      if (error instanceof Error) {
        return error.message;
      }

      if (typeof error === "string") {
        return error;
      }

      return "Unknown error occurred";
    }

    // ============================================================================
    // Logging Utilities
    // ============================================================================

    /**
     * Logs a warning message with component prefix for easier debugging
     *
     * @param warningMessage - The warning message to log
     * @private
     */
    private logWarning(warningMessage: string): void {
      console.warn(`[CouponCode] ${warningMessage}`);
    }

    /**
     * Logs an error message with component prefix for easier debugging
     *
     * @param errorMessage - The error message to log
     * @private
     */
    private logError(errorMessage: string): void {
      console.error(`[CouponCode] ${errorMessage}`);
    }
  }

  // Register the custom element with the browser
  customElements.define("coupon-code", CouponCode);
}

// ============================================================================
// Type Exports (for external use)
// ============================================================================

export type {
  CouponCopiedEventDetail,
  CouponCopyErrorEventDetail,
  CouponCodeEvent,
  ClipboardItemData,
};

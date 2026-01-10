((): void => {
  'use strict';

  // Wait for DOM to be fully loaded
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initFAQAccordion);
  } else {
    initFAQAccordion();
  }

  function initFAQAccordion(): void {
    const faqSection = document.querySelector<HTMLElement>('[js-faqs-section]');
    if (!faqSection) return;

    const accordionGroup = faqSection.querySelector<HTMLElement>('[data-accordion-group]');
    if (!accordionGroup) return;

    const accordionItems = accordionGroup.querySelectorAll<HTMLButtonElement>(
      '[data-accordion-trigger]'
    );

    accordionItems.forEach((trigger) => {
      const contentId = trigger.getAttribute('aria-controls');
      if (!contentId) return;

      const content = document.getElementById(contentId) as HTMLElement | null;
      const icon = trigger.querySelector<HTMLElement>('[js-faqs-icon]');
      const srText = trigger.querySelector<HTMLElement>('[data-accordion-sr-text]');

      if (!content) return;

      // Click event
      trigger.addEventListener('click', () => {
        toggleAccordion(trigger, content, icon, srText, accordionItems);
      });

      // Keyboard (Enter / Space)
      trigger.addEventListener('keydown', (e: KeyboardEvent) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          toggleAccordion(trigger, content, icon, srText, accordionItems);
        }
      });
    });
  }

  function toggleAccordion(
    trigger: HTMLButtonElement,
    content: HTMLElement,
    icon: HTMLElement | null,
    srText: HTMLElement | null,
    allTriggers: NodeListOf<HTMLButtonElement>
  ): void {
    const isExpanded = trigger.getAttribute('aria-expanded') === 'true';

    // Close other items
    allTriggers.forEach((otherTrigger) => {
      if (otherTrigger !== trigger) {
        closeAccordionItem(otherTrigger);
      }
    });

    if (isExpanded) {
      closeAccordionItem(trigger);
    } else {
      openAccordionItem(trigger, content, icon, srText);
    }
  }

  function openAccordionItem(
    trigger: HTMLButtonElement,
    content: HTMLElement,
    icon: HTMLElement | null,
    srText: HTMLElement | null
  ): void {
    trigger.setAttribute('aria-expanded', 'true');
    content.classList.add('faqs__panel--open');
    content.style.maxHeight = `${content.scrollHeight}px`;

    if (icon) {
      icon.classList.add('faqs__icon--active');
    }

    if (srText) {
      srText.textContent = 'Hide answer';
    }
  }

  function closeAccordionItem(trigger: HTMLButtonElement): void {
    const contentId = trigger.getAttribute('aria-controls');
    if (!contentId) return;

    const content = document.getElementById(contentId) as HTMLElement | null;
    const icon = trigger.querySelector<HTMLElement>('[js-faqs-icon]');
    const srText = trigger.querySelector<HTMLElement>('[data-accordion-sr-text]');

    trigger.setAttribute('aria-expanded', 'false');

    if (content) {
      content.classList.remove('faqs__panel--open');
      content.style.maxHeight = '';
    }

    if (icon) {
      icon.classList.remove('faqs__icon--active');
    }

    if (srText) {
      srText.textContent = 'Show answer';
    }
  }
})();

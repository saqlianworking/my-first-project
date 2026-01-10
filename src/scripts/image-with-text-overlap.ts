// Namespace to avoid global pollution
interface ImageWithTextOverlapNamespace {
  openVideoPopup: (button: HTMLElement) => void;
  closeVideoPopup: (blockId: string) => void;
}

declare global {
  interface Window {
    ImageWithTextOverlap: ImageWithTextOverlapNamespace;
  }
}

window.ImageWithTextOverlap = window.ImageWithTextOverlap || {
  /**
   * Opens video popup modal
   * @param button - The play button element
   */
  openVideoPopup(button: HTMLElement): void {
    const rawUrl = button.getAttribute('data-video-url');
    if (!rawUrl) return;

    const blockWrapper = button.closest('[id^="id_"]') as HTMLElement | null;
    if (!blockWrapper) return;

    const blockId = blockWrapper.id.replace('id_', '');
    const popup = document.getElementById(`videoPopup_${blockId}`) as HTMLElement | null;
    const iframe = document.getElementById(`popupVideoFrame_${blockId}`) as HTMLIFrameElement | null;

    if (!popup || !iframe) return;

    let videoUrl: string = rawUrl;

    // Convert YouTube watch URLs to embed URLs
    if (videoUrl.includes('youtube.com/watch?v=')) {
      videoUrl = videoUrl.replace('watch?v=', 'embed/');
    }
    // Convert Vimeo URLs to player URLs
    else if (videoUrl.includes('vimeo.com')) {
      const id = videoUrl.split('/').pop();
      if (id) {
        videoUrl = `https://player.vimeo.com/video/${id}`;
      }
    }

    iframe.src = videoUrl;
    popup.classList.remove('hidden');
    popup.classList.add('flex');

    // Trap focus within modal
    popup.focus();

    // Close on Escape key
    const escapeHandler = (e: KeyboardEvent): void => {
      if (e.key === 'Escape') {
        window.ImageWithTextOverlap.closeVideoPopup(blockId);
        document.removeEventListener('keydown', escapeHandler);
      }
    };

    document.addEventListener('keydown', escapeHandler);
  },

  /**
   * Closes video popup modal
   * @param blockId - The block ID
   */
  closeVideoPopup(blockId: string): void {
    const popup = document.getElementById(`videoPopup_${blockId}`) as HTMLElement | null;
    const iframe = document.getElementById(`popupVideoFrame_${blockId}`) as HTMLIFrameElement | null;

    if (!popup || !iframe) return;

    iframe.src = '';
    popup.classList.add('hidden');
    popup.classList.remove('flex');
  }
};

export {};

document.addEventListener('DOMContentLoaded', (): void => {
  const elements: NodeListOf<HTMLElement> = document.querySelectorAll(
    '.image-with-text-overlap__image-wrapper, .image-with-text-overlap__content, .image-with-text-overlap__play-button'
  );

  if (!elements.length) return;

  const prefersReducedMotion: boolean = window.matchMedia(
    '(prefers-reduced-motion: reduce)'
  ).matches;

  if (prefersReducedMotion) {
    elements.forEach((el: HTMLElement) => {
      el.classList.add('is-visible');
    });
    return;
  }

  const observer: IntersectionObserver = new IntersectionObserver(
    (entries: IntersectionObserverEntry[]): void => {
      entries.forEach((entry: IntersectionObserverEntry) => {
        if (!entry.isIntersecting) return;

        const target = entry.target as HTMLElement;
        target.classList.add('is-visible');
        observer.unobserve(target);
      });
    },
    {
      threshold: 0.3,
      rootMargin: '0px 0px -80px 0px'
    }
  );

  elements.forEach((el: HTMLElement, index: number): void => {
    el.style.transitionDelay = `${index * 140}ms`;
    observer.observe(el);
  });
});

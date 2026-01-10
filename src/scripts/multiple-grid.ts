const blocks: NodeListOf<HTMLElement> =
  document.querySelectorAll('.block-animate');

const observer: IntersectionObserver = new IntersectionObserver(
  (entries: IntersectionObserverEntry[]) => {
    entries.forEach((entry: IntersectionObserverEntry) => {
      if (entry.isIntersecting) {
        const target = entry.target as HTMLElement;
        target.classList.add('is-visible');
        observer.unobserve(target);
      }
    });
  },
  {
    threshold: 0.25,
  }
);

blocks.forEach((block: HTMLElement, index: number) => {
  block.style.transitionDelay = `${index * 120}ms`;
  observer.observe(block);
});

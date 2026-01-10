document.addEventListener('DOMContentLoaded', () => {

  /**
   * Product marker toggle logic
   */
  const itemNumbers = document.querySelectorAll<HTMLElement>('[js-product-markers__item-button]');
  const itemInners = document.querySelectorAll<HTMLElement>('[js-product-markers-item]');

  itemNumbers.forEach((item, index) => {
    item.addEventListener('click', () => {
      // reset all
      itemNumbers.forEach(i => {
        i.classList.remove('active');
        i.setAttribute('aria-expanded', 'false');
      });

      itemInners.forEach(i => {
        i.classList.remove('active');
        i.setAttribute('aria-hidden', 'true');
      });

      // activate current
      itemNumbers[index]?.classList.add('active');
      itemNumbers[index]?.setAttribute('aria-expanded', 'true');
      itemInners[index]?.classList.add('active');
      itemInners[index]?.setAttribute('aria-hidden', 'false');
    });
  });

  /**
   * Quick add button loading state
   */
  const quickAddForms = document.querySelectorAll<HTMLFormElement>('.quick-add-form');

  quickAddForms.forEach(form => {
    form.addEventListener('submit', () => {
      const btn = form.querySelector<HTMLButtonElement>('.quick-add-btn');
      if (!btn) return;

      btn.classList.add('loading');
      btn.disabled = true;
    });
  });

  /**
   * Heading animation
   */
  const svgMarkup: string = `
    <svg class="icon-marked" viewBox="0 0 210 33" fill="none"
      xmlns="http://www.w3.org/2000/svg" preserveAspectRatio="none">
      <path d="M4 12.0784C29.7259 7.85492 106.065 0.674986 205.616 5.74318"
        stroke="currentColor" stroke-width="7.4" stroke-linecap="round"/>
      <path d="M59.7599 24.4521C78.0438 19.6732 132.76 9.29397 205.356 6.0078"
        stroke="currentColor" stroke-width="7.4" stroke-linecap="round"/>
      <path d="M60.3652 24.3647C78.5022 21.5942 114.31 16.7455 182.694 26.354"
        stroke="currentColor" stroke-width="7.4" stroke-linecap="round"/>
    </svg>
  `;

  function splitText(element: HTMLElement): void {
    const nodes: ChildNode[] = Array.from(element.childNodes);
    element.innerHTML = '';

    nodes.forEach((node: ChildNode) => {

      // TEXT NODE (non-strong)
      if (node.nodeType === Node.TEXT_NODE) {
        const text = node.textContent ?? '';

        if (!text.trim()) return;

        const parts = text.split(/(\s+)/);

        parts.forEach(part => {
          if (!part.trim()) {
            element.appendChild(document.createTextNode(part));
            return;
          }

          const wordSpan = document.createElement('span');
          wordSpan.className = 'word';

          part.split('').forEach(char => {
            const span = document.createElement('span');
            span.className = 'anim-char';
            span.textContent = char;
            wordSpan.appendChild(span);
          });

          element.appendChild(wordSpan);
        });
      }

      // STRONG TAG
      if (
        node.nodeType === Node.ELEMENT_NODE &&
        (node as HTMLElement).tagName === 'STRONG'
      ) {
        const strong = document.createElement('strong');

        splitText(node as HTMLElement);
        strong.innerHTML = (node as HTMLElement).innerHTML;

        strong.insertAdjacentHTML('beforeend', svgMarkup);
        element.appendChild(strong);
      }
    });
  }

  const headings = document.querySelectorAll<HTMLElement>('[js-heading-animated]');

  headings.forEach(heading => {
    splitText(heading);

    const chars = heading.querySelectorAll<HTMLElement>('.anim-char');

    const observer = new IntersectionObserver(
      (entries: IntersectionObserverEntry[]) => {
        entries.forEach(entry => {
          if (!entry.isIntersecting) return;

          chars.forEach((char, i) => {
            setTimeout(() => {
              char.classList.add('is-visible');
            }, i * 40);
          });

          const totalDelay = chars.length * 40 + 200;
          setTimeout(() => {
            heading.classList.add('marker-visible');
          }, totalDelay);

          observer.unobserve(entry.target);
        });
      },
      { threshold: 0.5 }
    );

    observer.observe(heading);
  });

});

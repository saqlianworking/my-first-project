const callouts = document.querySelectorAll<HTMLElement>('.collection-callout');

callouts.forEach((callout) => {
  const alpha = callout.querySelector<HTMLElement>('.collection-callout__alpha');
  if (!alpha) return;

  const observer = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          alpha.classList.add('observer_animate');

          // agar sirf ek baar animation chahiye
          observer.unobserve(entry.target);
        }
      });
    },
    {
      threshold: 0.7,
    }
  );

  observer.observe(callout);
});

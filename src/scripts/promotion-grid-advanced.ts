document.addEventListener("DOMContentLoaded", () => {
  const banners = document.querySelectorAll<HTMLElement>("[js-video-play]");

  banners.forEach((banner) => {
    const video = banner.querySelector<HTMLVideoElement>("[js-video] video");
    if (!video) return;

    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry) return;

        if (entry.isIntersecting) {
          video.play().catch(() => {});
        } else {
          video.pause();
        }
      },
      { threshold: 0.5 }
    );
    observer.observe(banner);
  });
});

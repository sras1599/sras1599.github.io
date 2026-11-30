// Use the natural aspect ratio as the column weight when Adjustable Media
// did not save an explicit weight for a local image or video.
document.querySelectorAll<HTMLElement>(".media-item[data-media-intrinsic]").forEach((item) => {
  const media = item.querySelector("img, video");
  if (!media) return;

  function setWeight(width: number, height: number) {
    if (width > 0 && height > 0) item.style.setProperty("--media-weight", String(width / height));
  }

  if (media instanceof HTMLImageElement) {
    const update = () => setWeight(media.naturalWidth, media.naturalHeight);
    if (media.complete) update();
    else media.addEventListener("load", update, { once: true });
  } else if (media instanceof HTMLVideoElement) {
    const update = () => setWeight(media.videoWidth, media.videoHeight);
    if (media.readyState >= HTMLMediaElement.HAVE_METADATA) update();
    else media.addEventListener("loadedmetadata", update, { once: true });
  }
});

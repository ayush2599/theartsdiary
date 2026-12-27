import ArtworkLightbox from "./ArtworkLightbox";
import React, { useState } from "react";
import { ArtworkPhoto } from "../../lib/artworkImages";
import ArtworkImage from "../ArtworkImage/ArtworkImage";
interface Props {
  images: ArtworkPhoto[];
  title: string;
}
export default function ArtworkViewer({ images, title }: Props) {
  const [selected, setSelected] = useState(0);
  const [fullScreen, setFullScreen] = useState(false);
  const image = images[selected] || images[0],
    multiple = images.length > 1;
  const move = (step: number) =>
    setSelected((index) => (index + step + images.length) % images.length);
  function keyboard(event: React.KeyboardEvent) {
    if (
      fullScreen ||
      !multiple ||
      event.altKey ||
      event.ctrlKey ||
      event.metaKey
    )
      return;
    if (event.key === "ArrowLeft") {
      event.preventDefault();
      move(-1);
    } else if (event.key === "ArrowRight") {
      event.preventDefault();
      move(1);
    } else if (event.key === "Home") {
      event.preventDefault();
      setSelected(0);
    } else if (event.key === "End") {
      event.preventDefault();
      setSelected(images.length - 1);
    }
  }
  if (!image) return null;
  return (
    <section
      className="artwork-detail-images artwork-viewer"
      aria-label="Artwork image collection"
      onKeyDown={keyboard}
    >
      <figure className="artwork-viewer-stage">
        <ArtworkImage
          image={image}
          full
          alt={selected ? title + " — image " + (selected + 1) : title}
        />
        <button
          type="button"
          className="artwork-viewer-open"
          aria-label={"Open " + title + " full screen"}
          onClick={() => setFullScreen(true)}
        >
          <span className="artwork-viewer-expand" aria-hidden="true">
            ⤢
          </span>
        </button>
      </figure>
      {multiple && (
        <div className="artwork-viewer-navigation">
          <div
            className="artwork-viewer-thumbnails"
            aria-label="Choose an artwork image"
          >
            {images.map((photo, index) => (
              <button
                key={photo.id}
                type="button"
                aria-label={"View image " + (index + 1) + " of " + title}
                aria-pressed={selected === index}
                onClick={() => setSelected(index)}
              >
                <img
                  src={photo.smallLink || photo.thumbLink || photo.imageLink}
                  alt=""
                  aria-hidden="true"
                  width={68}
                  height={80}
                  loading="lazy"
                  decoding="async"
                  onError={(event) => {
                    const node = event.currentTarget;
                    if (node.dataset.fallback !== "true") {
                      node.dataset.fallback = "true";
                      node.src = photo.imageLink;
                    } else node.hidden = true;
                  }}
                />
              </button>
            ))}
          </div>
          <div className="artwork-viewer-toolbar">
            <p aria-live="polite" aria-atomic="true">
              Image {selected + 1}{" "}
              <span className="artwork-viewer-counter-separator">of</span>{" "}
              {images.length}
            </p>
            <div className="artwork-viewer-arrows">
              <button
                type="button"
                onClick={() => move(-1)}
                aria-label="Previous image"
              >
                <span aria-hidden="true">←</span>
              </button>
              <button
                type="button"
                onClick={() => move(1)}
                aria-label="Next image"
              >
                <span aria-hidden="true">→</span>
              </button>
            </div>
          </div>
        </div>
      )}
      {fullScreen && (
        <ArtworkLightbox
          image={image}
          title={title}
          index={selected}
          count={images.length}
          onClose={() => setFullScreen(false)}
          onPrevious={() => move(-1)}
          onNext={() => move(1)}
        />
      )}
    </section>
  );
}

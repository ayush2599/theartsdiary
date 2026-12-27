import React, { useEffect, useState } from "react";
import { Form } from "react-bootstrap";
import {
  PhotoDraft,
  PhotoSelection,
  removePhoto,
  MAX_WORK_IMAGES,
} from "../../lib/artworkImages";
import { validateImages } from "../../lib/artwork";
function Preview({ photo, index }: { photo: PhotoDraft; index: number }) {
  const [url, setUrl] = useState("");
  useEffect(() => {
    if (!photo.file) return;
    const value = URL.createObjectURL(photo.file);
    setUrl(value);
    return () => URL.revokeObjectURL(value);
  }, [photo.file]);
  return (
    <img
      src={
        (photo.file ? url : photo.image?.thumbLink || photo.image?.imageLink) ||
        undefined
      }
      alt={"Image " + (index + 1) + " preview"}
      loading="lazy"
    />
  );
}
export default function ArtworkPhotos({
  selection,
  onChange,
  disabled,
}: {
  selection: PhotoSelection;
  onChange: (value: PhotoSelection) => void;
  disabled: boolean;
}) {
  const [error, setError] = useState("");
  function add(event: React.ChangeEvent<HTMLInputElement>) {
    const files = Array.from(event.target.files || []);
    event.target.value = "";
    if (!files.length) return;
    try {
      validateImages(files, MAX_WORK_IMAGES);
      if (files.length + selection.photos.length > MAX_WORK_IMAGES)
        throw new Error(
          "A work can have at most " + MAX_WORK_IMAGES + " images.",
        );
      const photos = [
        ...selection.photos,
        ...files.map((file) => ({ id: crypto.randomUUID(), file })),
      ];
      onChange({
        photos,
        coverImageId:
          selection.coverImageId &&
          photos.some((p) => p.id === selection.coverImageId)
            ? selection.coverImageId
            : photos[0].id,
        featuredImageId:
          selection.featuredImageId &&
          photos.some((p) => p.id === selection.featuredImageId)
            ? selection.featuredImageId
            : photos[0].id,
      });
      setError("");
    } catch (error: any) {
      setError(error.message);
    }
  }
  return (
    <section
      className="artwork-photo-editor"
      aria-label="Manage artwork images"
    >
      <Form.Group controlId="artwork-images">
        <Form.Label>Artwork images</Form.Label>
        <Form.Control
          type="file"
          accept="image/jpeg,image/png,image/webp"
          multiple
          onChange={add}
          disabled={disabled}
        />
        <Form.Text>
          Add up to {MAX_WORK_IMAGES} images. The gallery shows one cover; the
          detail view shows all. Featured sections use your chosen featured
          image when this work is featured.
        </Form.Text>
      </Form.Group>
      {error && <p role="alert">{error}</p>}
      {!selection.photos.length && (
        <p className="artwork-photo-empty">
          Add the finished artwork, close-ups or progress photos.
        </p>
      )}
      <div className="artwork-photo-grid">
        {selection.photos.map((photo, index) => (
          <article className="artwork-photo-card" key={photo.id}>
            <Preview photo={photo} index={index} />
            <div className="artwork-photo-controls">
              <strong>Image {index + 1}</strong>
              <label>
                <input
                  type="radio"
                  name="coverImageId"
                  checked={selection.coverImageId === photo.id}
                  disabled={disabled}
                  onChange={() =>
                    onChange({ ...selection, coverImageId: photo.id })
                  }
                />{" "}
                Gallery cover{" "}
                <span className="visually-hidden">image {index + 1}</span>
              </label>
              <label>
                <input
                  type="radio"
                  name="featuredImageId"
                  checked={selection.featuredImageId === photo.id}
                  disabled={disabled}
                  onChange={() =>
                    onChange({ ...selection, featuredImageId: photo.id })
                  }
                />{" "}
                Featured image{" "}
                <span className="visually-hidden">{index + 1}</span>
              </label>
              <button
                type="button"
                className="artwork-photo-remove"
                disabled={disabled}
                onClick={() => onChange(removePhoto(selection, photo.id))}
                aria-label={"Remove image " + (index + 1)}
              >
                Remove
              </button>
            </div>
          </article>
        ))}
      </div>
    </section>
  );
}

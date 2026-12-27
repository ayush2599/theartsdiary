import { getArtworkImage } from "../../lib/artworkImages";
import React, { useCallback, useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";

import { myWork } from "../../interface/myWork";
import { getUrbanShowcase } from "../../lib/gallery";
import ArtworkImage from "../ArtworkImage/ArtworkImage";
import "./UrbanSketchbook.css";

export default function UrbanSketchbook() {
  const [works, setWorks] = useState<myWork[]>([]),
    [preview, setPreview] = useState(false),
    [loading, setLoading] = useState(true),
    [error, setError] = useState(false);
  const active = useRef(true);
  const load = useCallback(() => {
    setLoading(true);
    setError(false);
    getUrbanShowcase()
      .then((result) => {
        if (active.current) {
          setWorks(result.works);
          setPreview(result.preview);
        }
      })
      .catch(() => {
        if (active.current) setError(true);
      })
      .finally(() => {
        if (active.current) setLoading(false);
      });
  }, []);
  useEffect(() => {
    active.current = true;
    load();
    return () => {
      active.current = false;
    };
  }, [load]);
  const destination = preview ? "/works" : "/works?category=urban-sketches";
  const feature =
    works.find(
      (work) =>
        work.imageWidth &&
        work.imageHeight &&
        work.imageWidth > work.imageHeight,
    ) || works[Math.floor(works.length / 2)];
  const upper = works.filter((work) => work.id !== feature?.id).slice(0, 6);
  const remainder = works.filter((work) => work.id !== feature?.id).slice(6);
  const lower = remainder.length ? remainder : [...upper].reverse();
  const cards = (items: myWork[]) => (items.length ? items : works);
  const strip = (items: myWork[], second = false) => (
    <div
      className="urban-strip"
      aria-label={second ? "More sketches" : "Sketch collection"}
    >
      {cards(items)
        .slice(0, 4)
        .map((work, index) => (
          <Link
            key={(work.id || work.title) + "-" + index}
            to={destination}
            className="urban-tile"
            aria-label={"Explore " + work.title}
          >
            <ArtworkImage
              image={getArtworkImage(work, "featured")}
              alt={work.title}
            />
            <span className="urban-tile-caption">{work.title}</span>
          </Link>
        ))}
    </div>
  );
  return (
    <section className="urban-sketchbook" aria-labelledby="urban-heading">
      <header className="urban-heading">
        <p className="urban-eyebrow">Out in the world</p>
        <h2 id="urban-heading">Urban Sketchbook</h2>
        <p className="urban-description">
          Streets, quiet corners and everyday life.
          <br className="urban-desktop-break" /> Places seen slowly, drawn by
          hand.
        </p>
      </header>
      {loading && (
        <div
          className="urban-loading"
          role="status"
          aria-label="Loading urban sketches"
        >
          <div />
          <div className="urban-loading-feature" />
          <div />
        </div>
      )}
      {error && (
        <p className="urban-feedback" role="status">
          The sketchbook could not be loaded.{" "}
          <button type="button" onClick={load}>
            Retry
          </button>
        </p>
      )}
      {!loading && !error && works.length > 0 && (
        <>
          <div className="urban-collection-note">
            <span>
              {preview
                ? "A preview from the wider collection"
                : "Pages from the sketchbook"}
            </span>
          </div>
          <div className="urban-composition">
            {strip(upper)}
            {feature && (
              <Link
                className="urban-feature"
                to={destination}
                aria-label={"View " + feature.title}
              >
                <ArtworkImage
                  image={getArtworkImage(feature, "featured")}
                  full
                  alt={feature.title}
                />
                <span className="urban-feature-caption">
                  <span>
                    {feature.location ||
                      feature.medium ||
                      (preview ? "From the collection" : "On location")}
                  </span>
                  <strong>{feature.title}</strong>
                </span>
              </Link>
            )}
            {strip(lower, true)}
          </div>
        </>
      )}
      {!loading && !error && !works.length && (
        <p className="urban-feedback">
          New pages from the sketchbook are on their way.
        </p>
      )}
      <div className="urban-actions">
        <Link
          className="btn btn-container-action urban-action"
          to="/works?category=urban-sketches"
        >
          Explore urban sketches <span aria-hidden="true">↗</span>
        </Link>
      </div>
    </section>
  );
}

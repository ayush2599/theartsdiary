import React from "react";
import { myWork } from "../../interface/myWork";
import { getArtworkImages, getArtworkImage } from "../../lib/artworkImages";
import { labelFor } from "../../lib/taxonomy";
import ArtworkViewer from "./ArtworkViewer";
const meaningful = (value?: string) =>
  !!value?.trim() &&
  !["unspecified", "uncategorized", "Uncategorized"].includes(value.trim());
export default function ArtworkDetail({ work }: { work: myWork }) {
  const cover = getArtworkImage(work),
    images = getArtworkImages(work);
  const ordered = [
    cover,
    ...images.filter((image) => image.id !== cover.id),
  ].filter((image) => image.imageLink);
  const description = work.description
    ?.replace(/<br\s*\/?>/gi, "\n")
    .replace(/<\/?b>/gi, "")
    .trim();
  const date =
    work.sketchDate && /^\d{4}-\d{2}-\d{2}$/.test(work.sketchDate)
      ? new Date(work.sketchDate + "T12:00:00")
      : null;
  const sketchDate =
    date && !Number.isNaN(date.getTime())
      ? new Intl.DateTimeFormat("en-GB", {
          day: "numeric",
          month: "long",
          year: "numeric",
        }).format(date)
      : work.sketchDate;
  const medium = work.mediums?.length
    ? work.mediums
        .filter(meaningful)
        .map((id) => labelFor("mediums", id))
        .join(" + ")
    : work.medium;
  const instagramLinks = Array.from(
    new Set([work.instaPostLink, ...(work.instagramLinks || [])]),
  ).filter((link) => /^https:\/\/(www\.)?instagram\.com\//i.test(link || ""));
  const facts = [
    ["Year", work.year ? String(work.year) : ""],
    [
      "Collection",
      meaningful(work.categoryKey || work.category)
        ? labelFor("categories", work.categoryKey || work.category)
        : "",
    ],
    ["Medium", medium],
    [
      "Style / Technique",
      meaningful(work.style) ? labelFor("styles", work.style) : "",
    ],
    ["Format", meaningful(work.format) ? labelFor("formats", work.format) : ""],
    ["Dimensions", work.size],
    ["Location", work.location],
    ["Sketched on", sketchDate],
  ].filter(([, value]) => meaningful(value));
  return (
    <div className="artwork-detail">
      <ArtworkViewer
        key={JSON.stringify([
          work.id,
          ...ordered.map((image) => [image.id, image.imageLink]),
        ])}
        images={ordered}
        title={work.title}
      />
      <div className="artwork-detail-info">
        {facts.length > 0 && (
          <section aria-labelledby="artwork-facts-title">
            <h3 id="artwork-facts-title">About this artwork</h3>
            <dl className="artwork-facts">
              {facts.map(([label, value]) => (
                <div key={label}>
                  <dt>{label}</dt>
                  <dd>{value}</dd>
                </div>
              ))}
            </dl>
          </section>
        )}
        {description && (
          <section className="artwork-detail-copy">
            <h3>Description</h3>
            <p>{description}</p>
          </section>
        )}
        {work.story?.trim() && (
          <section className="artwork-detail-copy">
            <h3>The story behind it</h3>
            <p>{work.story}</p>
          </section>
        )}
        {instagramLinks.length > 0 && (
          <div className="artwork-detail-links">
            {instagramLinks.map((link, index) => (
              <a
                key={link}
                className="artwork-instagram"
                href={link}
                target="_blank"
                rel="noopener noreferrer"
              >
                {index
                  ? "Related Instagram post " + (index + 1)
                  : "View on Instagram"}{" "}
                <span aria-hidden="true">↗</span>
              </a>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

import React from "react";
import { Table, Button } from "react-bootstrap";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { myWork } from "../../interface/myWork";
import { getArtworkImage, getArtworkImages } from "../../lib/artworkImages";
import { inferArtworkTaxonomy, labelFor } from "../../lib/taxonomy";
import "./WorksTable.css";
interface Props {
  works: myWork[];
  onAdd: () => void;
  onEdit: (work: myWork) => void;
  onDelete: (id: string | null) => void;
}
const value = (id: string, group: "styles" | "formats") =>
  id && id !== "unspecified" ? labelFor(group, id) : "—";
export default function WorksTable({ works, onAdd, onEdit, onDelete }: Props) {
  return (
    <div className="admin-works-table-wrap">
      <Table
        bordered
        hover
        responsive
        className="custom-table admin-works-table"
        aria-label="Manage artworks"
      >
        <thead>
          <tr>
            <th scope="col">Preview</th>
            <th scope="col">Title</th>
            <th scope="col">Year</th>
            <th scope="col">Category</th>
            <th scope="col">Medium</th>
            <th scope="col">Style</th>
            <th scope="col">Format / Size</th>
            <th scope="col">Images</th>
            <th scope="col">Featured</th>
            <th scope="col">
              Actions{" "}
              <Button
                className="add-new"
                aria-label="Add artwork"
                onClick={onAdd}
              >
                <FontAwesomeIcon icon="add" />
              </Button>
            </th>
          </tr>
        </thead>
        <tbody>
          {works.map((work) => {
            const fields = inferArtworkTaxonomy(work).fields,
              cover = getArtworkImage(work),
              photos = getArtworkImages(work),
              coverIndex =
                photos.findIndex((photo) => photo.id === cover.id) + 1,
              featuredIndex =
                photos.findIndex(
                  (photo) => photo.id === getArtworkImage(work, "featured").id,
                ) + 1;
            return (
              <tr key={work.id}>
                <td>
                  {cover.imageLink ? (
                    <img
                      className="admin-work-preview"
                      src={
                        cover.smallLink || cover.thumbLink || cover.imageLink
                      }
                      alt={"Cover of " + work.title.trim()}
                      width={54}
                      height={68}
                      loading="lazy"
                      decoding="async"
                      onError={(event) => {
                        const image = event.currentTarget;
                        if (image.dataset.fallback !== "true") {
                          image.dataset.fallback = "true";
                          image.src = cover.imageLink;
                        } else image.hidden = true;
                      }}
                    />
                  ) : (
                    "—"
                  )}
                </td>
                <th scope="row" className="admin-work-title">
                  {work.title.trim()}
                </th>
                <td className="admin-work-year">{work.year || "—"}</td>
                <td>{fields.category}</td>
                <td>
                  {fields.mediums.includes("unspecified") ? "—" : fields.medium}
                </td>
                <td>{value(fields.style, "styles")}</td>
                <td>
                  {value(fields.format, "formats")}
                  {work.size?.trim() && (
                    <small className="admin-work-secondary">
                      {work.size.trim()}
                    </small>
                  )}
                </td>
                <td>
                  <span>
                    {photos.length} {photos.length === 1 ? "image" : "images"}
                  </span>
                  {photos.length > 0 && (
                    <small className="admin-work-secondary">
                      Cover: {coverIndex}
                      {(work.isFeatured || work.isUrbanFeatured) && (
                        <> · Featured: {featuredIndex}</>
                      )}
                    </small>
                  )}
                </td>
                <td>
                  {work.isFeatured && (
                    <span className="admin-work-badge">Home</span>
                  )}
                  {work.isUrbanFeatured && (
                    <span className="admin-work-badge">Sketchbook</span>
                  )}
                  {!work.isFeatured && !work.isUrbanFeatured && (
                    <span className="admin-work-muted">No</span>
                  )}
                </td>
                <td>
                  <div className="admin-work-actions">
                    <Button
                      variant="info"
                      onClick={() => onEdit(work)}
                      className="action-button"
                      aria-label={"Edit " + work.title.trim()}
                    >
                      <FontAwesomeIcon icon="edit" />
                    </Button>
                    <Button
                      variant="danger"
                      onClick={() => onDelete(work.id)}
                      className="action-button"
                      aria-label={"Delete " + work.title.trim()}
                    >
                      <FontAwesomeIcon icon="trash" />
                    </Button>
                  </div>
                </td>
              </tr>
            );
          })}
          {!works.length && (
            <tr>
              <td colSpan={10} className="admin-work-empty">
                No artworks to display.
              </td>
            </tr>
          )}
        </tbody>
      </Table>
      <p className="admin-work-table-note">
        {works.length} {works.length === 1 ? "artwork" : "artworks"}. Scroll
        horizontally to see all columns on smaller screens.
      </p>
    </div>
  );
}

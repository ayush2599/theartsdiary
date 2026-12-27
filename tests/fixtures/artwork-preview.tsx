import WorksTable from "../../src/components/Admin/WorksTable";
import "../../src/components/Admin/Admin.css";
import { library } from "@fortawesome/fontawesome-svg-core";
import { faAdd, faEdit, faTrash } from "@fortawesome/free-solid-svg-icons";
library.add(faAdd, faEdit, faTrash);
// Local component preview only; excluded from the application entry and routes.
import React, { useState } from "react";
import { createRoot } from "react-dom/client";
import { Modal } from "react-bootstrap";
import "bootstrap/dist/css/bootstrap.min.css";
import "../../src/styles/color_variable.css";
import "../../src/components/NewWork/NewWork.css";
import "../../src/components/Works/Works.css";
import "./artwork-preview.css";
import ArtworkPhotos from "../../src/components/NewWork/ArtworkPhotos";
import ArtworkDetail from "../../src/components/Works/ArtworkDetail";
import {
  createPhotoSelection,
  getArtworkImage,
} from "../../src/lib/artworkImages";
import { myWork } from "../../src/interface/myWork";
const a = require("../../public/assets/thumb_works.jpg"),
  b = require("../../public/assets/wall_mockup_beautyWithin.jpg");
const work = {
  id: "fixture",
  title: "Character study",
  year: 2024,
  category: "Comic & Superhero Art",
  categoryKey: "comics-superheroes",
  mediums: ["graphite", "pen-and-ink"],
  style: "illustrative",
  format: "sketchbook-page",
  size: "A5 · 148 × 210 mm",
  description: "A character study in graphite and ink.",
  story: "Exploring expression and movement through close-up details.",
  imageLink: a,
  images: [
    { id: "a", imageLink: a, thumbLink: a },
    { id: "b", imageLink: b, thumbLink: b },
  ],
  coverImageId: "a",
  featuredImageId: "a",
} as myWork;
function Preview() {
  const [selection, setSelection] = useState(createPhotoSelection(work)),
    [show, setShow] = useState(false);
  const current = {
    ...work,
    images: selection.photos.flatMap((photo) =>
      photo.image ? [photo.image] : [],
    ),
    coverImageId: selection.coverImageId,
    featuredImageId: selection.featuredImageId,
  };
  return (
    <main style={{ maxWidth: 1000, margin: "auto", padding: 24 }}>
      <div className="preview-actions">
        <button
          onClick={() => (document.documentElement.dataset.theme = "light")}
        >
          Light theme
        </button>
        <button
          onClick={() => (document.documentElement.dataset.theme = "dark")}
        >
          Dark theme
        </button>
        <button onClick={() => setShow(true)}>Open artwork detail</button>
      </div>
      <div className="new-work">
        <h1>Artwork images</h1>
        <ArtworkPhotos
          selection={selection}
          onChange={setSelection}
          disabled={false}
        />
      </div>
      <section className="admin-container">
        <div className="admin">
          <WorksTable
            works={[current]}
            onAdd={() => {}}
            onEdit={() => {}}
            onDelete={() => {}}
          />
        </div>
      </section>
      <div className="preview-projections">
        <figure>
          <img
            data-testid="cover-preview"
            src={getArtworkImage(current).thumbLink}
            alt="Gallery cover preview"
          />
          <figcaption>Gallery cover</figcaption>
        </figure>
        <figure>
          <img
            data-testid="featured-preview"
            src={getArtworkImage(current, "featured").thumbLink}
            alt="Featured preview"
          />
          <figcaption>Featured image</figcaption>
        </figure>
      </div>
      <Modal
        dialogClassName="artwork-dialog"
        show={show}
        onHide={() => setShow(false)}
        size="xl"
        centered
        scrollable
      >
        <Modal.Header closeButton>
          <Modal.Title>{work.title}</Modal.Title>
        </Modal.Header>
        <Modal.Body>
          <ArtworkDetail work={current} />
        </Modal.Body>
      </Modal>
    </main>
  );
}
createRoot(document.getElementById("root")!).render(<Preview />);

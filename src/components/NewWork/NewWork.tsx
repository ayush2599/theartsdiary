import Select from "react-select";
import { taxonomy, inferArtworkTaxonomy, labelFor } from "../../lib/taxonomy";

import { useArtworkEntry } from "../../hooks/useArtworkEntry";
import { createPhotoSelection, PhotoSelection } from "../../lib/artworkImages";
import ArtworkPhotos from "./ArtworkPhotos";
import React, { FC, useState, useEffect } from "react";
import { Form, Button, Container } from "react-bootstrap";
import { doc, getDoc } from "firebase/firestore";
import { db } from "../../firebase";

import { useNavigate, useParams } from "react-router-dom";
import { myWorkFields } from "../../interface/myWorkFields";
import "./NewWork.css";
import CustomToast from "../CustomToast/CustomToast";

interface NewWorkProps {}

const NewWork: FC<NewWorkProps> = () => {
  const navigate = useNavigate();
  const years = Array.from(
    { length: new Date().getFullYear() - 1898 },
    (_, index) => new Date().getFullYear() + 1 - index,
  );
  const { save, busy, progress } = useArtworkEntry();
  const [loadError, setLoadError] = useState("");
  const [fetching, setFetching] = useState(false);
  const { id } = useParams();

  const [formData, setFormData] = useState<myWorkFields>({
    title: "",
    description: "",
    year: new Date().getFullYear(),
    category: "",
    categoryKey: "",
    mediums: [],
    medium: "",
    style: "unspecified",
    format: "standard",
    taxonomyVersion: 2,
    size: "",
    imageLink: "",
    thumbLink: "",
    instaPostLink: "",
    isFeatured: false,
  });

  const [showToast, setShowToast] = useState({
    show: false,
    message: "",
    type: "success" as "success" | "error",
  });

  const [photoSelection, setPhotoSelection] = useState<PhotoSelection>({
    photos: [],
    coverImageId: "",
    featuredImageId: "",
  });

  const isEditing = !!id;

  useEffect(() => {
    if (isEditing && id) {
      const fetchWorkData = async () => {
        setFetching(true);
        const workDocRef = doc(db, "myWorks", id);
        const workDocSnap = await getDoc(workDocRef);
        if (workDocSnap.exists()) {
          const workData = workDocSnap.data();
          setFormData((previous) => ({
            ...previous,
            ...workData,
            ...inferArtworkTaxonomy(workData).fields,
          }));
          setPhotoSelection(createPhotoSelection(workData as myWorkFields));
        } else {
          setLoadError(
            "Entry not found. Return to admin and choose an existing entry.",
          );
        }
      };

      fetchWorkData()
        .catch(() =>
          setLoadError(
            "Could not load this entry. Please reload before editing.",
          ),
        )
        .finally(() => setFetching(false));
    }
  }, [id, isEditing]);

  const handleChange = (
    e: React.ChangeEvent<
      HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement
    >,
  ) => {
    const { name, value } = e.target;
    if (name === "categoryKey") {
      setFormData({
        ...formData,
        categoryKey: value,
        category: labelFor("categories", value),
      });
      return;
    }
    setFormData({
      ...formData,
      [name]: name === "year" ? Number(value) : value,
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (busy || fetching || loadError) return;
    try {
      const message = await save(formData, photoSelection, id);
      setShowToast({ show: true, message, type: "success" });
      setTimeout(() => navigate("/admin"), 1500);
    } catch (error: any) {
      setShowToast({ show: true, message: error.message, type: "error" });
    }
  };

  return (
    <div className="new-work">
      <Container>
        <h1>{isEditing ? "Edit Work" : "Add My Work"}</h1>
        {loadError && <p role="alert">{loadError}</p>}
        <Form onSubmit={handleSubmit} aria-label="Artwork details">
          <fieldset disabled={busy || fetching || !!loadError}>
            <Form.Group controlId="title">
              <Form.Label>Title</Form.Label>
              <Form.Control
                type="text"
                name="title"
                value={formData.title}
                onChange={handleChange}
                required
              />
            </Form.Group>
            <Form.Group controlId="description">
              <Form.Label>Description</Form.Label>
              <Form.Control
                as="textarea"
                rows={4}
                name="description"
                value={formData.description}
                onChange={handleChange}
                required
              />
            </Form.Group>
            <Form.Group controlId="year">
              <Form.Label>Year</Form.Label>
              <Form.Select
                name="year"
                value={formData.year}
                onChange={handleChange}
                required
              >
                {!years.includes(Number(formData.year)) && (
                  <option value={formData.year}>{formData.year}</option>
                )}
                {years.map((year) => (
                  <option value={year} key={year}>
                    {year}
                  </option>
                ))}
              </Form.Select>
            </Form.Group>
            <Form.Group controlId="categoryKey">
              <Form.Label>Category / Collection</Form.Label>
              <Form.Select
                name="categoryKey"
                value={formData.categoryKey || ""}
                onChange={handleChange}
                required
              >
                <option value="" disabled>
                  Choose a category
                </option>
                {taxonomy.categories.map((option) => (
                  <option key={option.id} value={option.id}>
                    {option.label}
                  </option>
                ))}
              </Form.Select>
              <Form.Text>
                What the artwork depicts or the collection it belongs to.
              </Form.Text>
            </Form.Group>
            <Form.Group controlId="size">
              <Form.Label>Size</Form.Label>
              <Form.Control
                type="text"
                name="size"
                value={formData.size}
                onChange={handleChange}
              />
            </Form.Group>
            <ArtworkPhotos
              selection={photoSelection}
              onChange={setPhotoSelection}
              disabled={busy || fetching || !!loadError}
            />
            <Form.Group>
              <Form.Label htmlFor="artwork-mediums">
                Medium / Materials
              </Form.Label>
              <Select
                isMulti
                isDisabled={busy || fetching || !!loadError}
                inputId="artwork-mediums"
                className="artwork-medium-select"
                classNamePrefix="artwork-select"
                name="mediums"
                options={taxonomy.mediums.map((option) => ({
                  value: option.id,
                  label: option.label,
                }))}
                value={taxonomy.mediums
                  .filter((option) => formData.mediums?.includes(option.id))
                  .map((option) => ({ value: option.id, label: option.label }))}
                onChange={(values) =>
                  setFormData({
                    ...formData,
                    mediums: values.map((value) => value.value),
                  })
                }
                placeholder="Choose one or more media"
              />
              <Form.Text>
                Select multiple materials for mixed work, such as Graphite +
                Digital.
              </Form.Text>
            </Form.Group>
            <Form.Group controlId="style">
              <Form.Label>Style / Technique</Form.Label>
              <Form.Select
                name="style"
                value={formData.style || "unspecified"}
                onChange={handleChange}
              >
                {taxonomy.styles.map((option) => (
                  <option key={option.id} value={option.id}>
                    {option.label}
                  </option>
                ))}
              </Form.Select>
            </Form.Group>
            <Form.Group controlId="format">
              <Form.Label>Format</Form.Label>
              <Form.Select
                name="format"
                value={formData.format || "unspecified"}
                onChange={handleChange}
              >
                {taxonomy.formats.map((option) => (
                  <option key={option.id} value={option.id}>
                    {option.label}
                  </option>
                ))}
              </Form.Select>
            </Form.Group>
            <Form.Group controlId="location">
              <Form.Label>Location</Form.Label>
              <Form.Control
                name="location"
                value={formData.location || ""}
                onChange={handleChange}
                placeholder="City, neighbourhood or landmark"
              />
            </Form.Group>
            <Form.Group controlId="sketchDate">
              <Form.Label>Sketch date</Form.Label>
              <Form.Control
                type="date"
                name="sketchDate"
                value={formData.sketchDate || ""}
                onChange={handleChange}
              />
            </Form.Group>
            <Form.Group controlId="story">
              <Form.Label>The story behind the sketch</Form.Label>
              <Form.Control
                as="textarea"
                name="story"
                value={formData.story || ""}
                onChange={handleChange}
              />
            </Form.Group>
            <Form.Check
              id="urban-featured"
              label="Feature in the Home Urban Sketchbook"
              checked={!!formData.isUrbanFeatured}
              onChange={(e) =>
                setFormData({ ...formData, isUrbanFeatured: e.target.checked })
              }
            />
            <Form.Group controlId="instaPostLink">
              <Form.Label>Instagram Post Link</Form.Label>
              <Form.Control
                type="text"
                name="instaPostLink"
                value={formData.instaPostLink}
                onChange={handleChange}
              />
            </Form.Group>
            <Form.Group>
              <Form.Label>Is Featured?</Form.Label>
              <div key={`inline-radio`} className="mb-3">
                <Form.Check
                  inline
                  label="Yes"
                  name="isFeatured"
                  type="radio"
                  id={`inline-radio-1`}
                  value="true"
                  checked={formData.isFeatured === true}
                  onChange={() =>
                    setFormData({ ...formData, isFeatured: true })
                  }
                />
                <Form.Check
                  inline
                  label="No"
                  name="isFeatured"
                  type="radio"
                  id={`inline-radio-2`}
                  value="false"
                  checked={formData.isFeatured === false}
                  onChange={() =>
                    setFormData({ ...formData, isFeatured: false })
                  }
                />
              </div>
            </Form.Group>
            <div className="upload-status" role="status" aria-live="polite">
              {busy && (
                <>
                  Uploading and saving… {progress}%
                  <progress max="100" value={progress} />
                </>
              )}
            </div>
            <Button
              variant="primary"
              type="submit"
              disabled={busy || fetching || !!loadError}
            >
              {isEditing ? "Update" : "Submit"}
            </Button>
          </fieldset>
        </Form>
        <CustomToast
          show={showToast.show}
          message={showToast.message}
          onClose={() => setShowToast({ ...showToast, show: false })}
          type={showToast.type}
          delay={3000}
        />
      </Container>
    </div>
  );
};

export default NewWork;

import { useImageEntry } from "../../hooks/useImageEntry";
import { validateImages } from "../../lib/artwork";
import React, { FC, useState, useEffect } from "react";
import { Form, Button, Container, Image } from "react-bootstrap";
import { doc, getDoc } from "firebase/firestore";
import { db } from "../../firebase";

import { useNavigate, useParams } from "react-router-dom";

import CustomToast from "../CustomToast/CustomToast";
import { commissionWork } from "../../interface/commissionWork";
import { commissionWorkFields } from "../../interface/commissionWorkFields";

interface NewCommissionWorkProps {}

const NewCommissionWork: FC<NewCommissionWorkProps> = () => {
  const navigate = useNavigate();
  const { save, busy, progress } = useImageEntry(
    "commissionWorks",
    "commissionWorkImages",
  );
  const [loadError, setLoadError] = useState("");
  const { id } = useParams<{ id?: string }>();

  const [formData, setFormData] = useState<commissionWorkFields>({
    title: "",
    review: "",
    year: new Date().getFullYear(),
    category: "",
    size: "",
    imageLink: "",
    name: "",
    city: "",
    country: "",
    stars: 0,
    isFeatured: false,
  });

  const [showToast, setShowToast] = useState({
    show: false,
    message: "",
    type: "success" as "success" | "error",
  });

  const [selectedImage, setSelectedImage] = useState<File | null>(null);
  const [imagePreview, setImagePreview] = useState<string>("");

  const isEditing = !!id;

  useEffect(() => {
    if (isEditing && id) {
      const fetchCommissionWorkData = async () => {
        const workDocRef = doc(db, "commissionWorks", id);
        const workDocSnap = await getDoc(workDocRef);
        if (workDocSnap.exists()) {
          const workData = workDocSnap.data() as commissionWork;
          setFormData((previous) => ({ ...previous, ...workData }));
          setImagePreview(workData.imageLink || "");
        } else {
          setLoadError(
            "Entry not found. Return to admin and choose an existing entry.",
          );
        }
      };

      fetchCommissionWorkData().catch(() =>
        setLoadError(
          "Could not load this entry. Please reload before editing.",
        ),
      );
    }
  }, [id, isEditing]);

  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (files && files[0]) {
      try {
        validateImages([files[0]], 1);
      } catch (error: any) {
        setShowToast({ show: true, message: error.message, type: "error" });
        e.target.value = "";
        return;
      }
      setSelectedImage(files[0]);
      const reader = new FileReader();
      reader.onloadend = () => {
        setImagePreview(reader.result as string);
      };
      reader.readAsDataURL(files[0]);
    }
  };

  const handleChange = (
    e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>,
  ) => {
    const { name, value } = e.target;
    setFormData({
      ...formData,
      [name]: value,
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (busy || loadError) return;
    try {
      const message = await save(formData, selectedImage, id);
      setShowToast({ show: true, message, type: "success" });
      setSelectedImage(null);
      setTimeout(() => navigate("/admin"), 1500);
    } catch (error: any) {
      setShowToast({ show: true, message: error.message, type: "error" });
    }
  };

  return (
    <div className="new-commission-work">
      <Container>
        <h1>
          {isEditing ? "Edit Commission Work" : "Add New Commission Work"}
        </h1>
        {loadError && <p role="alert">{loadError}</p>}
        <Form onSubmit={handleSubmit}>
          <fieldset disabled={busy || !!loadError}>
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
            <Form.Group controlId="review">
              <Form.Label>Review</Form.Label>
              <Form.Control
                as="textarea"
                rows={4}
                name="review"
                value={formData.review}
                onChange={handleChange}
                required
              />
            </Form.Group>
            <Form.Group controlId="year">
              <Form.Label>Year</Form.Label>
              <Form.Control
                type="number"
                name="year"
                value={formData.year}
                onChange={handleChange}
                required
              />
            </Form.Group>
            <Form.Group controlId="category">
              <Form.Label>Category</Form.Label>
              <Form.Control
                type="text"
                name="category"
                value={formData.category}
                onChange={handleChange}
                required
              />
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
            <Form.Group controlId="name">
              <Form.Label>Name</Form.Label>
              <Form.Control
                type="text"
                name="name"
                value={formData.name}
                onChange={handleChange}
                required
              />
            </Form.Group>
            <Form.Group controlId="city">
              <Form.Label>City</Form.Label>
              <Form.Control
                type="text"
                name="city"
                value={formData.city}
                onChange={handleChange}
                required
              />
            </Form.Group>
            <Form.Group controlId="country">
              <Form.Label>Country</Form.Label>
              <Form.Control
                type="text"
                name="country"
                value={formData.country}
                onChange={handleChange}
                required
              />
            </Form.Group>
            <Form.Group controlId="stars">
              <Form.Label>Stars</Form.Label>
              <Form.Control
                type="number"
                name="stars"
                value={formData.stars}
                onChange={handleChange}
                required
              />
            </Form.Group>
            <Form.Group controlId="isFeatured">
              <Form.Label>Is Featured?</Form.Label>
              <Form.Check
                type="checkbox"
                label="Yes"
                name="isFeatured"
                checked={formData.isFeatured}
                onChange={(e) =>
                  setFormData({ ...formData, isFeatured: e.target.checked })
                }
              />
            </Form.Group>
            <Form.Group controlId="image">
              <Form.Label>Image Upload</Form.Label>
              <Form.Control
                type="file"
                accept="image/jpeg,image/png,image/webp"
                onChange={handleImageUpload}
              />
              {imagePreview ? (
                <Image
                  thumbnail
                  className="image-preview"
                  src={imagePreview}
                  alt="Preview"
                />
              ) : (
                <p>No image selected</p>
              )}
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
              disabled={busy || !!loadError}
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

export default NewCommissionWork;

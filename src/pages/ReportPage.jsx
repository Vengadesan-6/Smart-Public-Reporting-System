
import { useRef, useState } from "react";
import Icon from "../components/Icon.jsx";
import LocationPicker from "../components/LocationPicker.jsx";

const categories = [
  "Road damage",
  "Waste & garbage",
  "Water issues",
  "Street lighting",
  "Drainage",
  "Other",
];

const initialForm = {
  name: "",
  email: "",
  category: "",
  description: "",
  location: "",
};

export default function ReportPage({ onSubmit, suggestedCategory }) {
  const [form, setForm] = useState({
    ...initialForm,
    category: categories.includes(suggestedCategory)
      ? suggestedCategory
      : "",
  });

  const [imageFile, setImageFile] = useState(null);
  const [preview, setPreview] = useState("");
  const [error, setError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [coordinates, setCoordinates] = useState(null);
  const fileRef = useRef(null);

  function updateField(event) {
    setForm((current) => ({
      ...current,
      [event.target.name]: event.target.value,
    }));
    setError("");
  }

  // Receive coordinates and automatically fill the full address.
  function handleLocationSelect(location) {
    if (
      typeof location.latitude !== "number" ||
      typeof location.longitude !== "number"
    ) {
      return;
    }

    setCoordinates({
      latitude: location.latitude,
      longitude: location.longitude,
    });

    if (location.displayName) {
      setForm((current) => ({
        ...current,
        location: location.displayName,
      }));
    }

    setError("");
  }

  function handleImage(event) {
    const file = event.target.files?.[0];
    if (!file) return;

    const allowedTypes = ["image/jpeg", "image/png", "image/webp"];

    if (!allowedTypes.includes(file.type)) {
      setError("Please choose a JPG, PNG, or WEBP image.");
      event.target.value = "";
      return;
    }

    if (file.size > 3 * 1024 * 1024) {
      setError("Please choose an image smaller than 3 MB.");
      event.target.value = "";
      return;
    }

    const reader = new FileReader();

    reader.onload = () => {
      setImageFile(file);
      setPreview(reader.result);
      setError("");
    };

    reader.onerror = () => {
      setError("Could not read this image. Please try another file.");
    };

    reader.readAsDataURL(file);
  }

  async function handleSubmit(event) {
    event.preventDefault();

    const missing = Object.values(form).some(
      (value) => !value.trim()
    );

    if (missing) {
      setError("Please fill in all required fields.");
      return;
    }

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim())) {
      setError("Please enter a valid email address.");
      return;
    }

    if (!coordinates) {
      setError("Please select your complaint location on the map.");
      return;
    }

    setIsSubmitting(true);
    setError("");

    try {
      await onSubmit({
        ...form,
        name: form.name.trim(),
        email: form.email.trim(),
        category: form.category,
        description: form.description.trim(),
        location: form.location.trim(),
        latitude: coordinates.latitude,
        longitude: coordinates.longitude,
        imageFile,
      });
    } catch (submissionError) {
      setError(
        submissionError.message ||
        "Your report could not be submitted. Please try again."
      );
      setIsSubmitting(false);
    }
  }

  return (
    <main className="inner-page content-width">
      <div className="page-intro">
        <button
          type="button"
          className="back-link"
          onClick={() =>
            window.dispatchEvent(
              new CustomEvent("app:navigate", { detail: "home" })
            )
          }
        >
          <Icon name="chevron" size={15} className="back-chevron" />
          Back to home
        </button>

        <div className="eyebrow">YOUR VOICE MAKES A DIFFERENCE</div>
        <h1>Report a community issue</h1>
        <p>
          Share a few details so your report can be saved and tracked.
        </p>
      </div>

      <div className="form-layout">
        <form
          className="report-form card-surface"
          onSubmit={handleSubmit}
          noValidate
        >
          <div className="form-topline">
            <div>
              <h2>Issue details</h2>
              <p>Fields marked <span>*</span> are required.</p>
            </div>
            <span className="privacy-note">
              <Icon name="shield" size={16} />
              Database storage
            </span>
          </div>

          <div className="form-grid">
            <label className="field">
              <span>Full name <i>*</i></span>
              <div className="input-wrap">
                <Icon name="user" size={17} />
                <input
                  name="name"
                  autoComplete="name"
                  value={form.name}
                  onChange={updateField}
                  placeholder="e.g. Alex Morgan"
                  maxLength={100}
                />
              </div>
            </label>

            <label className="field">
              <span>Email address <i>*</i></span>
              <div className="input-wrap">
                <Icon name="mail" size={17} />
                <input
                  type="email"
                  name="email"
                  autoComplete="email"
                  value={form.email}
                  onChange={updateField}
                  placeholder="you@example.com"
                />
              </div>
            </label>

            <label className="field">
              <span>Issue category <i>*</i></span>
              <select
                name="category"
                value={form.category}
                onChange={updateField}
              >
                <option value="">Choose a category</option>
                {categories.map((category) => (
                  <option key={category} value={category}>
                    {category}
                  </option>
                ))}
              </select>
            </label>

            <label className="field">
              <span>Location <i>*</i></span>
              <div className="input-wrap">
                <Icon name="location" size={17} />
                <input
                  name="location"
                  value={form.location}
                  onChange={updateField}
                  placeholder="Street, neighborhood, or landmark"
                  maxLength={250}
                />
              </div>
              <small>
                Address is automatically filled when available. You can edit it.
              </small>
            </label>

            <div className="field full-field">
              <span>Select exact location on map <i>*</i></span>

              <LocationPicker
                onLocationSelect={handleLocationSelect}
              />

              {coordinates && (
                <small className="location-coordinates">
                  Selected coordinates:{" "}
                  {coordinates.latitude.toFixed(6)},{" "}
                  {coordinates.longitude.toFixed(6)}
                </small>
              )}
            </div>

            <label className="field full-field">
              <span>Tell us what's happening <i>*</i></span>
              <textarea
                name="description"
                value={form.description}
                onChange={updateField}
                placeholder="Describe the issue and why it needs attention..."
                rows="5"
                maxLength="1000"
              />
              <small className="char-count">
                {form.description.length}/1000
              </small>
            </label>

            <div className="field full-field">
              <span>Photo <small>(optional)</small></span>

              {preview ? (
                <div className="upload-preview">
                  <img src={preview} alt="Selected complaint photo" />
                  <div className="preview-info">
                    <strong>Photo ready to attach</strong>
                    <span>JPG, PNG, or WEBP · max 3 MB</span>
                  </div>
                  <button
                    type="button"
                    className="remove-image"
                    onClick={() => {
                      setImageFile(null);
                      setPreview("");
                      if (fileRef.current) {
                        fileRef.current.value = "";
                      }
                    }}
                    aria-label="Remove selected image"
                  >
                    <Icon name="trash" size={17} />
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  className="upload-zone"
                  onClick={() => fileRef.current?.click()}
                >
                  <span className="upload-icon">
                    <Icon name="photo" size={21} />
                  </span>
                  <span className="upload-text">
                    <strong>Click to upload a photo</strong>
                    <small>JPG, PNG, or WEBP · max 3 MB</small>
                  </span>
                  <span className="upload-button">Choose file</span>
                </button>
              )}

              <input
                ref={fileRef}
                className="visually-hidden"
                type="file"
                accept=".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp"
                onChange={handleImage}
                aria-label="Upload an optional image"
              />
            </div>
          </div>

          {error && (
            <div className="form-message error-message" role="alert">
              <span>!</span>
              {error}
            </div>
          )}

          <div className="form-submit-row">
            <p>
              Your report is saved in the project's database.
              This system is not connected to a government department.
            </p>
            <button
              className="button button-primary"
              type="submit"
              disabled={isSubmitting}
            >
              {isSubmitting ? "Submitting..." : "Submit report"}
              <Icon name="arrow" size={17} />
            </button>
          </div>
        </form>

        <aside className="form-aside">
          <div className="aside-card aside-help">
            <div className="aside-icon">
              <Icon name="file" size={19} />
            </div>
            <h3>What happens next?</h3>
            <ol>
              <li>
                <span>1</span>
                <p>
                  <strong>Your report is saved</strong>
                  <br />
                  A unique complaint ID is created.
                </p>
              </li>
              <li>
                <span>2</span>
                <p>
                  <strong>Report is recorded</strong>
                  <br />
                  Your report is stored in MongoDB.
                </p>
              </li>
              <li>
                <span>3</span>
                <p>
                  <strong>Follow its status</strong>
                  <br />
                  Track updates using your complaint ID.
                </p>
              </li>
            </ol>
            <p className="demo-disclosure">
              This is a project reporting system, not an official
              government service.
            </p>
          </div>

          <div className="aside-card aside-tip">
            <Icon name="sun" size={19} />
            <div>
              <strong>A helpful tip</strong>
              <p>
                Including a nearby landmark or a clear photo can help
                identify the issue faster.
              </p>
            </div>
          </div>
        </aside>
      </div>
    </main>
  );
}

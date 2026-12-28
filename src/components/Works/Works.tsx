import { useTheme } from "../../ThemeContext";
import ArtworkDetail from "./ArtworkDetail";
import { getArtworkImage } from "../../lib/artworkImages";
import { taxonomy, labelFor, match } from "../../lib/taxonomy";
import React, {
  lazy,
  Suspense,
  useCallback,
  useEffect,
  useRef,
  useState,
} from "react";
import { useSearchParams, useNavigationType } from "react-router-dom";
import { Modal, Button } from "react-bootstrap";
import { Helmet } from "react-helmet-async";
import { myWork } from "../../interface/myWork";
import {
  getCatalog,
  getGalleryPage,
  GalleryPage,
  GalleryCatalog,
} from "../../lib/gallery";
import { categoryOptions } from "../../lib/artwork";
import ArtworkImage from "../ArtworkImage/ArtworkImage";
import "./Works.css";
const SketchbookCollection = lazy(
  () => import("../Sketchbook/SketchbookCollection"),
);
const sessions = new Map<
  string,
  { page: GalleryPage; scroll: number; at: number }
>();
export default function Works() {
  const { theme } = useTheme();
  const [params, setParams] = useSearchParams(),
    navigation = useNavigationType();
  const bookView = params.get("view") === "sketchbook";
  const bookOrder = params.get("bookOrder") === "newest" ? "newest" : "oldest";
  function changeView(book: boolean) {
    const next = new URLSearchParams(params);
    if (book) next.set("view", "sketchbook");
    else next.delete("view");
    setParams(next);
  }
  function clearFilters() {
    const next = new URLSearchParams();
    if (bookView) next.set("view", "sketchbook");
    if (bookOrder === "newest") next.set("bookOrder", "newest");
    setParams(next);
  }
  const rawCategory = params.get("category") || "";
  const oldMedium = match("categories", rawCategory)
    ? undefined
    : match("mediums", rawCategory);
  const category =
      oldMedium && !match("categories", rawCategory) ? "" : rawCategory,
    medium = params.get("medium") || oldMedium?.id || "",
    year = params.get("year") || "",
    key = category + ":" + year + ":" + medium;
  const [page, setPage] = useState<GalleryPage>({
    works: [],
    cursor: null,
    more: true,
  });
  const [catalog, setCatalog] = useState<GalleryCatalog>({
    categories: [],
    years: [],
    ready: false,
  });
  const [catalogError, setCatalogError] = useState(false),
    [loading, setLoading] = useState(true),
    [error, setError] = useState(""),
    [selected, setSelected] = useState<myWork | null>(null);
  const sentinel = useRef<HTMLDivElement>(null),
    busy = useRef(false),
    generation = useRef(0),
    current = useRef({ key, page, bookView }),
    restored = useRef(false);
  current.current = { key, page, bookView };
  const readCatalog = useCallback(() => {
    setCatalogError(false);
    getCatalog()
      .then(setCatalog)
      .catch(() => setCatalogError(true));
  }, []);
  useEffect(readCatalog, [readCatalog]);
  useEffect(() => {
    const save = () => {
      const c = current.current;
      if (!c.bookView && c.page.works.length)
        sessions.set(c.key, {
          page: c.page,
          scroll: window.scrollY,
          at: Date.now(),
        });
    };
    window.addEventListener("scroll", save, { passive: true });
    return () => {
      window.removeEventListener("scroll", save);
    };
  }, []);
  const load = useCallback(
    async (cursor: GalleryPage["cursor"] = null) => {
      if (busy.current) return;
      busy.current = true;
      setLoading(true);
      setError("");
      const version = generation.current;
      try {
        const next = await getGalleryPage(category, year, cursor, medium);
        if (version !== generation.current) return;
        setPage((prev) => ({
          ...next,
          works: cursor
            ? Array.from(
                new Map(
                  [...prev.works, ...next.works].map((w) => [w.id, w]),
                ).values(),
              )
            : next.works,
        }));
      } catch (e: any) {
        if (version === generation.current)
          setError(
            e.code === "failed-precondition"
              ? "The gallery needs its search indexes. Please try again after setup."
              : "Could not load artwork. Please retry.",
          );
      } finally {
        if (version === generation.current) {
          busy.current = false;
          setLoading(false);
        }
      }
    },
    [category, year, medium],
  );
  useEffect(() => {
    generation.current++;
    busy.current = false;
    setSelected(null);
    if (bookView) return;
    setError("");
    const saved = sessions.get(key);
    if (navigation === "POP" && saved && Date.now() - saved.at < 120000) {
      setPage(saved.page);
      setLoading(false);
      restored.current = true;
      requestAnimationFrame(() => window.scrollTo(0, saved.scroll));
    } else {
      restored.current = false;
      setPage({ works: [], cursor: null, more: true });
      window.scrollTo(0, 0);
      void load();
    }
    const version = generation.current;
    return () => {
      generation.current = version + 1;
    };
  }, [key, load, navigation, bookView]);
  useEffect(() => {
    if (
      bookView ||
      typeof IntersectionObserver === "undefined" ||
      !sentinel.current ||
      loading ||
      error ||
      !page.more ||
      !page.works.length
    )
      return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0].isIntersecting) {
          if (restored.current) {
            restored.current = false;
            return;
          }
          void load(page.cursor);
        }
      },
      { rootMargin: "250px" },
    );
    observer.observe(sentinel.current);
    return () => observer.disconnect();
  }, [page, loading, error, load, bookView]);
  function filter(name: string, value: string) {
    const next = new URLSearchParams(params);
    if (oldMedium && !match("categories", rawCategory)) {
      next.delete("category");
      if (name !== "medium") next.set("medium", medium);
    }
    value ? next.set(name, value) : next.delete(name);
    setParams(next);
  }
  const categories = Array.from(
    new Set([
      ...categoryOptions(catalog.categories),
      ...(category ? [category] : []),
    ]),
  ).sort();
  const years = Array.from(
    new Set([...catalog.years, ...(year ? [Number(year)] : [])]),
  ).sort((a, b) => b - a);
  return (
    <main className="gallery-page padded-container">
      <Helmet>
        <title>Works & Urban Sketches | The Arts Diary</title>
        <meta
          name="description"
          content="Explore original artwork and urban sketches. Browse by category and year, and discover the stories behind each piece."
        />
      </Helmet>
      <header className="gallery-intro">
        <p className="gallery-eyebrow">The collection</p>
        <h1>
          {category === "urban-sketches"
            ? "Urban Sketchbook"
            : "Works & Sketches"}
        </h1>
        <p>Places, people and moments, captured one mark at a time.</p>
      </header>
      <div className="gallery-view-switch">
        <div
          className="gallery-view-buttons"
          role="group"
          aria-label="Gallery view"
        >
          <button
            type="button"
            aria-pressed={!bookView}
            onClick={() => changeView(false)}
          >
            <svg viewBox="0 0 20 20" aria-hidden="true">
              <rect x="2" y="2" width="6" height="6" />
              <rect x="12" y="2" width="6" height="6" />
              <rect x="2" y="12" width="6" height="6" />
              <rect x="12" y="12" width="6" height="6" />
            </svg>
            Grid
          </button>
          <button
            type="button"
            aria-pressed={bookView}
            onClick={() => changeView(true)}
          >
            <svg viewBox="0 0 20 20" aria-hidden="true">
              <path d="M10 4C7 2 4 2 2 3v14c3-1 5-1 8 1 3-2 5-2 8-1V3c-2-1-5-1-8 1Zm0 0v14" />
            </svg>
            Sketchbook
          </button>
        </div>
        <p>
          {bookView
            ? "Turn through the years, one drawing at a time."
            : "A collection of original works."}
        </p>
      </div>
      <div className="gallery-filters" aria-label="Artwork filters">
        <label htmlFor="works-category">
          <span className="gallery-filter-label">Category</span>
          <select
            id="works-category"
            value={category}
            onChange={(e) => filter("category", e.target.value)}
          >
            <option value="">All categories</option>
            {categories.map((c) => (
              <option key={c} value={c}>
                {labelFor("categories", c)}
              </option>
            ))}
          </select>
        </label>
        <label htmlFor="works-medium">
          <span className="gallery-filter-label">Medium</span>
          <select
            id="works-medium"
            value={medium}
            onChange={(e) => filter("medium", e.target.value)}
          >
            <option value="">All media</option>
            {taxonomy.mediums.map((option) => (
              <option value={option.id} key={option.id}>
                {option.label}
              </option>
            ))}
          </select>
        </label>
        <label htmlFor="works-year">
          <span className="gallery-filter-label">Year</span>
          <select
            id="works-year"
            value={year}
            onChange={(e) => filter("year", e.target.value)}
          >
            <option value="">All years</option>
            {years.map((y) => (
              <option key={y} value={y}>
                {y}
              </option>
            ))}
          </select>
        </label>
        {(category || year || medium) && (
          <button type="button" onClick={clearFilters}>
            Clear filters
          </button>
        )}
      </div>
      {catalogError && (
        <p role="status">
          Filter options are temporarily unavailable.{" "}
          <button onClick={readCatalog}>Retry filters</button>
        </p>
      )}

      {bookView ? (
        <Suspense fallback={<p role="status">Preparing the sketchbook…</p>}>
          <SketchbookCollection
            key={key}
            order={bookOrder}
            onOrderChange={(value) =>
              filter("bookOrder", value === "newest" ? "newest" : "")
            }
            category={category}
            year={year}
            medium={medium}
            onSelect={setSelected}
            onGrid={() => changeView(false)}
          />
        </Suspense>
      ) : (
        <>
          <p aria-live="polite">{page.works.length} works shown</p>
          <div className="gallery-grid">
            {page.works.map((work) => (
              <button
                className="gallery-card"
                key={work.id}
                onClick={() => setSelected(work)}
                aria-label={"View " + work.title}
              >
                <div className="gallery-cover-frame">
                  <ArtworkImage
                    image={getArtworkImage(work)}
                    alt={work.title}
                  />
                </div>
                <span className="gallery-caption">
                  <strong>{work.title}</strong>
                  <span>
                    {work.location || work.medium || work.category} ·{" "}
                    {work.year}
                  </span>
                </span>
              </button>
            ))}
          </div>
          {loading && (
            <div
              className="gallery-grid"
              aria-label="Loading artwork"
              aria-busy="true"
            >
              {Array.from({ length: page.works.length ? 3 : 6 }, (_, i) => (
                <div className="gallery-skeleton" key={i} />
              ))}
            </div>
          )}
          {error && (
            <div role="alert" className="gallery-message">
              {error} <Button onClick={() => load(page.cursor)}>Retry</Button>
            </div>
          )}
          {!loading && !error && !page.works.length && (
            <div className="gallery-message">
              <h2>No works found</h2>
              <p>Try another category or year.</p>
              <Button onClick={clearFilters}>View all works</Button>
            </div>
          )}
          <div ref={sentinel} className="gallery-more">
            {page.more && page.works.length > 0 && (
              <Button disabled={loading} onClick={() => load(page.cursor)}>
                {loading ? "Loading…" : "Load more"}
              </Button>
            )}
            {!page.more && page.works.length > 0 && (
              <div
                className="gallery-end"
                data-testid="gallery-end"
                aria-hidden="true"
              >
                <span />
                <svg width="10" height="10" viewBox="0 0 10 10">
                  <path d="M5 1 9 5 5 9 1 5Z" />
                </svg>
                <span />
              </div>
            )}
          </div>
        </>
      )}
      <Modal
        dialogClassName="artwork-dialog"
        data-theme={theme}
        show={!!selected}
        onHide={() => setSelected(null)}
        size="xl"
        centered
        scrollable
      >
        <Modal.Header closeButton>
          <Modal.Title>{selected?.title}</Modal.Title>
        </Modal.Header>
        <Modal.Body>{selected && <ArtworkDetail work={selected} />}</Modal.Body>
      </Modal>
    </main>
  );
}

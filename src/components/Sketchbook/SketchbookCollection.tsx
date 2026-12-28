import React, { useEffect, useState } from "react";
import { myWork } from "../../interface/myWork";
import { getSketchbookWorks } from "../../lib/gallery";
import { oldestFirst, ReadingOrder } from "./bookMath";
import { Sketchbook } from "./Sketchbook";

export default function SketchbookCollection({
  category,
  year,
  medium,
  onSelect,
  onGrid,
  order,
  onOrderChange,
}: {
  category: string;
  year: string;
  medium: string;
  onSelect: (work: myWork) => void;
  onGrid: () => void;
  order?: ReadingOrder;
  onOrderChange?: (order: ReadingOrder) => void;
}) {
  const [works, setWorks] = useState<myWork[]>([]),
    [loading, setLoading] = useState(true),
    [error, setError] = useState(false),
    [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError(false);
    getSketchbookWorks(category, year, medium)
      .then((next) => {
        if (!cancelled) setWorks(oldestFirst(next));
      })
      .catch(() => {
        if (!cancelled) setError(true);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [category, year, medium, attempt]);
  if (loading)
    return (
      <div className="sketchbook-loading" role="status">
        Gathering the sketchbook…
      </div>
    );
  if (error)
    return (
      <div className="gallery-message" role="alert">
        <p>Could not load the sketchbook.</p>
        <button onClick={() => setAttempt((n) => n + 1)}>
          Retry sketchbook
        </button>
      </div>
    );
  if (!works.length)
    return (
      <div className="gallery-message">
        <h2>No works found</h2>
        <p>Try another category, medium or year.</p>
      </div>
    );
  return (
    <Sketchbook
      works={works}
      onSelect={onSelect}
      onGrid={onGrid}
      requestedOrder={order}
      onOrderChange={onOrderChange}
    />
  );
}

"use client";

// The trust line beside the plans (owner request orq_r13xj9ye16): the real
// number of results this site's own visitors got in the last 7 days, counted
// from the site's own task_complete events in D1 (GET /api/_site/stats).
// The number is never invented: before the Worker answers, the line says
// nothing; a Worker that cannot count shows nothing rather than a guess.
import { useEffect, useState } from "react";

export default function ResultsCount() {
  const [count, setCount] = useState<number | null>(null);

  useEffect(() => {
    let alive = true;
    fetch("/api/_site/stats")
      .then((res) => (res.ok ? res.json() : Promise.reject(new Error(String(res.status)))))
      .then((data: { results7d?: number }) => {
        if (alive && typeof data.results7d === "number" && Number.isFinite(data.results7d)) {
          setCount(data.results7d);
        }
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, []);

  if (count === null) return null;
  return (
    <p className="results-count">
      {count === 1
        ? "1 image upscaled here in the last 7 days — every count on this page comes from real jobs this site recorded."
        : `${count} images upscaled here in the last 7 days — every count on this page comes from real jobs this site recorded.`}
    </p>
  );
}

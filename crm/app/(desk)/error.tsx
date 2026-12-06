"use client";

export default function DeskError({ reset }: { error: Error; reset: () => void }) {
  return (
    <div className="page-head">
      <h1>Something went wrong</h1>
      <p>Reload the desk. If it keeps happening, check the CRM server log.</p>
      <button className="btn" type="button" onClick={reset}>
        Try again
      </button>
    </div>
  );
}

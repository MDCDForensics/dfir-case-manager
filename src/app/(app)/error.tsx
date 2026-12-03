"use client";

export default function AppError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <div className="mx-auto max-w-lg rounded-lg border border-rose-200 bg-white p-6">
      <h1 className="font-display text-2xl text-rose-900">Page error</h1>
      <p className="mt-2 text-sm text-slate-700">{error.message}</p>
      {error.digest ? (
        <p className="mt-1 font-mono text-xs text-slate-500">Digest: {error.digest}</p>
      ) : null}
      <button
        type="button"
        onClick={reset}
        className="mt-4 rounded bg-teal-800 px-3 py-2 text-sm text-white"
      >
        Try again
      </button>
    </div>
  );
}

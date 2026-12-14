"use client";

export default function NotFound() {
  return (
    <div className="container-x flex flex-col items-center py-24 text-center">
      <p className="text-6xl font-extrabold text-brand">404</p>
      <h1 className="mt-4 text-2xl font-bold">Page not found</h1>
      <p className="mt-2 text-muted">The page you are looking for does not exist or was moved.</p>
      <div className="mt-6 flex flex-col gap-3 sm:flex-row">
        <a href="#/" className="btn-primary">Go home</a>
        <a href="#/shop" className="btn-outline">Browse products</a>
      </div>
    </div>
  );
}

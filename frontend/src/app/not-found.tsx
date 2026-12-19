import Link from 'next/link';

export default function NotFound() {
  return (
    <div className="py-16 text-center">
      <h1 className="text-2xl">Page not found</h1>
      <p className="mt-2 text-muted">The link may be old or mistyped.</p>
      <Link href="/" className="btn btn-primary mt-6">
        Browse restaurants
      </Link>
    </div>
  );
}

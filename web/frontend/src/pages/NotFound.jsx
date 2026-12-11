import { Link } from 'react-router-dom';
import { Sprout } from 'lucide-react';

export default function NotFound() {
  return (
    <main className="min-h-screen flex items-center justify-center bg-gray-50 px-6 text-center">
      <div>
        <Sprout className="mx-auto text-brand-green" size={52} />
        <p className="mt-5 text-sm font-bold uppercase tracking-[0.25em] text-brand-green">404</p>
        <h1 className="mt-2 text-4xl font-bold text-gray-900">This field is empty</h1>
        <p className="mt-3 text-gray-500">The page you requested could not be found.</p>
        <Link to="/" className="mt-7 inline-block rounded-full bg-brand-dark px-6 py-3 font-bold text-white hover:bg-brand-green">
          Back to home
        </Link>
      </div>
    </main>
  );
}

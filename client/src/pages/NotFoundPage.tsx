import { Link } from 'react-router';

import { Button } from '@/components/ui/Button';

export function NotFoundPage() {
  return (
    <div className="mx-auto flex max-w-2xl flex-col items-center px-4 py-28 text-center">
      <p className="font-display text-8xl font-semibold text-charcoal/15" aria-hidden>
        404
      </p>
      <h1 className="mt-4 font-display text-4xl font-semibold">This page has wandered off</h1>
      <p className="mt-3 max-w-md text-fog">
        The piece you are looking for may have sold out or moved. The collection, however,
        is very much still here.
      </p>
      <div className="mt-8 flex flex-wrap justify-center gap-3">
        <Link to="/shop">
          <Button>Shop the Collection</Button>
        </Link>
        <Link to="/">
          <Button variant="outline">Back Home</Button>
        </Link>
      </div>
    </div>
  );
}

export default NotFoundPage;

import { Link } from 'react-router-dom';

export function Logo({ to = '/' }) {
  return (
    <Link to={to} className="font-display text-xl font-bold tracking-[0.2em]" aria-label="PALCO — página inicial">
      PALCO
    </Link>
  );
}

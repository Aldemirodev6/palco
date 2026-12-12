const COLORS = ['#4C1D95', '#7F1D1D', '#134E4A', '#1E3A8A', '#78350F', '#831843'];

export const posterColor = (title = '') => COLORS[[...title].reduce((n, c) => n + c.charCodeAt(0), 0) % COLORS.length];

/** Cartaz do evento; sem imagem, mostra um bloco de cor com a inicial do título. */
export function Poster({ title, url, className = '' }) {
  if (url) return <img src={url} alt={`Cartaz de ${title}`} loading="lazy" className={`object-cover ${className}`} />;
  return (
    <div
      role="img"
      aria-label={`Cartaz de ${title}`}
      className={`flex items-center justify-center font-display text-6xl font-bold text-white/80 ${className}`}
      style={{ backgroundColor: posterColor(title) }}
    >
      {title.trim().charAt(0).toUpperCase()}
    </div>
  );
}

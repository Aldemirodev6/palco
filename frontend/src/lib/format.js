const TZ = 'Africa/Luanda';
const nf = new Intl.NumberFormat('pt-AO', { maximumFractionDigits: 0 });

/** 15000 → "15 000 Kz" (Kz inteiros, sem casas decimais). */
export const formatKz = (value) =>
  value === null || value === undefined ? '—' : `${nf.format(value)} Kz`;

export const formatDateTime = (iso) =>
  iso
    ? new Intl.DateTimeFormat('pt-AO', { dateStyle: 'full', timeStyle: 'short', timeZone: TZ }).format(new Date(iso))
    : '—';

export const formatDate = (iso) =>
  iso ? new Intl.DateTimeFormat('pt-AO', { dateStyle: 'medium', timeZone: TZ }).format(new Date(iso)) : '—';

/** ISO (UTC) → valor para <input type="datetime-local"> na hora local do navegador. */
export const toLocalInput = (iso) => {
  if (!iso) return '';
  const d = new Date(iso);
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
};

/** Valor de <input type="datetime-local"> → ISO UTC (ou null se vazio). */
export const fromLocalInput = (value) => (value ? new Date(value).toISOString() : null);

export const bpsToPercent = (bps) => `${(bps / 100).toLocaleString('pt-AO')}%`;

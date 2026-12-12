import { api } from '@/lib/api.js';
import { useAuth } from '@/context/AuthContext.jsx';
import { useFetch } from '@/lib/useFetch.js';
import { Select } from '@/components/ui/Field.jsx';

export const table = {
  wrap: 'overflow-x-auto rounded-xl border border-border bg-surface',
  table: 'w-full min-w-[640px] text-left text-sm',
  th: 'border-b border-border px-4 py-3 text-xs font-semibold uppercase tracking-wide text-muted',
  td: 'border-b border-border/60 px-4 py-3 align-middle last:border-b-0',
};

/** Só o ADMIN escolhe a companhia; o gestor usa sempre a sua (o backend impõe isto). */
export function useCompanies() {
  const { user } = useAuth();
  const isAdmin = user.role === 'ADMIN';
  return useFetch(
    () => (isAdmin ? api.get('/companies', { params: { pageSize: 100 } }).then((r) => r.data.items) : Promise.resolve([])),
    [isAdmin],
  );
}

export function CompanySelect({ companies, error, registration, className }) {
  return (
    <Select label="Companhia" error={error} className={className} {...registration}>
      <option value="">Escolha a companhia…</option>
      {companies.map((c) => (
        <option key={c.id} value={c.id}>
          {c.name}
        </option>
      ))}
    </Select>
  );
}

/**
 * Devolve o companyId a enviar, ou null se o ADMIN ainda não escolheu
 * (nesse caso marca o erro no campo). Para os restantes perfis devolve undefined.
 */
export function pickCompanyId(user, values, setError) {
  if (user.role !== 'ADMIN') return undefined;
  if (!values.companyId) {
    setError('companyId', { message: 'Escolha a companhia' });
    return null;
  }
  return values.companyId;
}

/** Todas as salas (com o nome do local) de uma companhia. */
export function useRooms(companyId) {
  return useFetch(async () => {
    const { data } = await api.get('/venues', { params: { companyId, pageSize: 100 } });
    const venues = await Promise.all(data.items.map((v) => api.get(`/venues/${v.id}`).then((r) => r.data.venue)));
    return venues.flatMap((v) => v.rooms.map((r) => ({ ...r, label: `${v.name} — ${r.name}` })));
  }, [companyId]);
}

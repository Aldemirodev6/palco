import { useSearchParams } from 'react-router-dom';
import { Search } from 'lucide-react';
import { api } from '@/lib/api.js';
import { useFetch } from '@/lib/useFetch.js';
import { EmptyState, QueryState, Skeleton } from '@/components/ui/Feedback.jsx';
import { Pagination } from '@/components/ui/Pagination.jsx';
import { EventCard } from '@/components/events/EventCard.jsx';

const PAGE_SIZE = 12;

export default function CatalogPage() {
  const [params, setParams] = useSearchParams();
  const q = params.get('q') ?? '';
  const category = params.get('categoria') ?? '';
  const page = Number(params.get('pagina') ?? 1);

  const categories = useFetch(() => api.get('/catalog/categories').then((r) => r.data.categories), []);
  const events = useFetch(
    () => api.get('/catalog/events', { params: { q: q || undefined, category: category || undefined, page, pageSize: PAGE_SIZE } }).then((r) => r.data),
    [q, category, page],
  );

  const update = (changes) => {
    const next = new URLSearchParams(params);
    for (const [k, v] of Object.entries({ pagina: 1, ...changes })) (v ? next.set(k, v) : next.delete(k));
    if (next.get('pagina') === '1') next.delete('pagina');
    setParams(next);
  };

  const chip = (active) =>
    `inline-flex min-h-[40px] items-center rounded-full border px-4 text-sm font-medium ${
      active ? 'border-accent bg-accent text-white' : 'border-border hover:bg-surface'
    }`;

  return (
    <>
      <section className="rounded-xl bg-accent/10 px-6 py-12 text-center sm:py-16">
        <h1 className="mx-auto max-w-3xl text-4xl font-bold leading-tight sm:text-5xl">
          Reserve os seus espetáculos <span className="text-accent-fg">favoritos em Angola</span>
        </h1>
        <p className="mx-auto mt-4 max-w-xl text-muted">Escolha o espetáculo e o lugar, e pague em Kwanzas.</p>
        <form
          role="search"
          className="mx-auto mt-8 flex max-w-xl gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            update({ q: new FormData(e.currentTarget).get('q').trim() });
          }}
        >
          <label htmlFor="pesquisa" className="sr-only">
            Pesquisar espetáculos
          </label>
          <input
            id="pesquisa"
            name="q"
            type="search"
            defaultValue={q}
            key={q}
            placeholder="Pesquisar espetáculo"
            className="min-h-[48px] flex-1 rounded-full border border-border bg-bg px-5 text-sm"
          />
          <button type="submit" className="inline-flex min-h-[48px] items-center gap-2 rounded-full bg-accent px-5 text-sm font-semibold text-white hover:bg-accent/90">
            <Search className="h-4 w-4" aria-hidden="true" />
            Pesquisar
          </button>
        </form>
      </section>

      <section className="mt-8" aria-labelledby="em-cartaz">
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
          <h2 id="em-cartaz" className="text-2xl font-bold">
            Em cartaz
          </h2>
          <div className="flex flex-wrap gap-2" role="group" aria-label="Filtrar por categoria">
            <button type="button" className={chip(!category)} aria-pressed={!category} onClick={() => update({ categoria: '' })}>
              Todos
            </button>
            {categories.data?.map((c) => (
              <button key={c.id} type="button" className={chip(category === c.slug)} aria-pressed={category === c.slug} onClick={() => update({ categoria: c.slug })}>
                {c.name}
              </button>
            ))}
          </div>
        </div>

        {events.loading && !events.data ? (
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {[0, 1, 2].map((i) => (
              <Skeleton key={i} className="h-80" />
            ))}
          </div>
        ) : (
          <QueryState loading={false} error={events.error} onRetry={events.reload}>
            {events.data?.items.length === 0 ? (
              <EmptyState title="Sem espetáculos para mostrar">
                {q || category ? 'Experimente outra pesquisa ou categoria.' : 'Ainda não há espetáculos à venda. Volte em breve.'}
              </EmptyState>
            ) : (
              <>
                <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
                  {events.data?.items.map((e) => (
                    <EventCard key={e.id} event={e} />
                  ))}
                </div>
                {events.data && (
                  <Pagination page={page} pageSize={PAGE_SIZE} total={events.data.total} onChange={(p) => update({ pagina: p })} />
                )}
              </>
            )}
          </QueryState>
        )}
      </section>
    </>
  );
}

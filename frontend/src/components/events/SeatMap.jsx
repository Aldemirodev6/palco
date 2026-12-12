import { SEAT_TYPE_LABEL } from '@/lib/labels.js';

const STATUS_LABEL = { AVAILABLE: 'livre', HELD: 'reservado', SOLD: 'vendido' };

function seatClass(seat, selected) {
  if (selected) return 'bg-accent text-white ring-2 ring-accent-fg';
  if (seat.status === 'SOLD') return 'bg-border/50 text-muted/50 line-through';
  if (seat.status === 'HELD') return 'bg-border text-muted';
  return seat.type === 'VIP' ? 'bg-vip/25 text-vip border border-vip' : 'bg-accent/15 text-accent-fg border border-accent/50';
}

/**
 * Mapa de lugares agrupado por fila. Só leitura quando não há `onToggle`;
 * com `onToggle`, os lugares livres tornam-se selecionáveis (usado na fase de vendas).
 */
export function SeatMap({ seats, selectedIds = [], onToggle }) {
  const rows = new Map();
  for (const seat of seats) {
    if (!rows.has(seat.row)) rows.set(seat.row, []);
    rows.get(seat.row).push(seat);
  }

  return (
    <div>
      <div className="mb-4 rounded-b-[60px] bg-border/70 py-2 text-center text-xs font-semibold tracking-widest text-muted" aria-hidden="true">
        PALCO
      </div>
      <div className="overflow-x-auto pb-2">
        <div className="mx-auto w-fit space-y-1.5">
          {[...rows.entries()].map(([row, rowSeats]) => (
            <div key={row} className="flex items-center gap-1.5">
              <span className="w-6 text-center text-xs font-semibold text-muted" aria-hidden="true">
                {row}
              </span>
              {rowSeats.map((seat) => {
                const selected = selectedIds.includes(seat.id);
                const label = `Fila ${seat.row}, lugar ${seat.number}, ${SEAT_TYPE_LABEL[seat.type]}, ${selected ? 'selecionado' : STATUS_LABEL[seat.status]}`;
                const cls = `flex h-8 w-8 items-center justify-center rounded-md text-[10px] font-semibold ${seatClass(seat, selected)}`;
                return onToggle && seat.status === 'AVAILABLE' ? (
                  <button key={seat.id} type="button" className={cls} aria-label={label} aria-pressed={selected} onClick={() => onToggle(seat)}>
                    {seat.number}
                  </button>
                ) : (
                  <span key={seat.id} role="img" className={cls} aria-label={label}>
                    {seat.number}
                  </span>
                );
              })}
            </div>
          ))}
        </div>
      </div>
      <ul className="mt-4 flex flex-wrap justify-center gap-x-5 gap-y-2 text-xs text-muted" aria-label="Legenda">
        <li className="flex items-center gap-2"><span className="h-3 w-3 rounded bg-accent/15 ring-1 ring-accent/50" />Normal livre</li>
        <li className="flex items-center gap-2"><span className="h-3 w-3 rounded bg-vip/25 ring-1 ring-vip" />VIP livre</li>
        <li className="flex items-center gap-2"><span className="h-3 w-3 rounded bg-border" />Reservado</li>
        <li className="flex items-center gap-2"><span className="h-3 w-3 rounded bg-border/50" />Vendido</li>
      </ul>
    </div>
  );
}

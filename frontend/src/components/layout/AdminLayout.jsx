import { NavLink, Outlet } from 'react-router-dom';
import { BarChart3, Building2, CalendarDays, LayoutDashboard, MapPin, Tag, Users } from 'lucide-react';
import { useAuth } from '@/context/AuthContext.jsx';

const items = [
  { to: '/gestao', label: 'Visão geral', Icon: LayoutDashboard, end: true },
  { to: '/gestao/eventos', label: 'Eventos', Icon: CalendarDays },
  { to: '/gestao/locais', label: 'Locais e salas', Icon: MapPin },
  { to: '/gestao/promocoes', label: 'Promoções', Icon: Tag },
  { to: '/gestao/utilizadores', label: 'Utilizadores', Icon: Users },
  { to: '/gestao/relatorios', label: 'Relatórios', Icon: BarChart3 },
  { to: '/gestao/companhias', label: 'Companhias', Icon: Building2, roles: ['ADMIN'] },
];

export function AdminLayout() {
  const { user } = useAuth();
  const visible = items.filter((i) => !i.roles || i.roles.includes(user.role));
  const cls = ({ isActive }) =>
    `inline-flex min-h-[44px] items-center gap-2 whitespace-nowrap rounded-full px-4 text-sm font-medium ${
      isActive ? 'bg-accent text-white' : 'text-text hover:bg-surface'
    }`;

  return (
    <div className="grid gap-6 lg:grid-cols-[220px_1fr]">
      <nav aria-label="Gestão" className="flex gap-1 overflow-x-auto lg:flex-col lg:overflow-visible">
        {visible.map(({ to, label, Icon, end }) => (
          <NavLink key={to} to={to} end={end} className={cls}>
            <Icon className="h-4 w-4" aria-hidden="true" />
            {label}
          </NavLink>
        ))}
      </nav>
      <section className="min-w-0">
        <Outlet />
      </section>
    </div>
  );
}

import { Link } from 'react-router-dom';
import { CalendarDays, MapPin, Tag, Users } from 'lucide-react';
import { PageHeader, Card } from '@/components/ui/Card.jsx';

const cards = [
  { to: '/gestao/eventos', title: 'Eventos', text: 'Crie espetáculos, sessões e preços, e controle a publicação.', Icon: CalendarDays },
  { to: '/gestao/locais', title: 'Locais e salas', text: 'Configure teatros, salas e o mapa de lugares (VIP e normais).', Icon: MapPin },
  { to: '/gestao/promocoes', title: 'Promoções', text: 'Códigos de desconto por percentagem ou valor fixo.', Icon: Tag },
  { to: '/gestao/utilizadores', title: 'Utilizadores', text: 'Convide a equipa: bilheteira, validadores e gestores.', Icon: Users },
];

export default function AdminHome() {
  return (
    <>
      <PageHeader title="Gestão" description="Configure a sua companhia e os seus espetáculos." />
      <div className="grid gap-4 sm:grid-cols-2">
        {cards.map(({ to, title, text, Icon }) => (
          <Link key={to} to={to} className="block rounded-xl hover:ring-2 hover:ring-accent/50">
            <Card className="h-full p-5">
              <Icon className="h-6 w-6 text-accent-fg" aria-hidden="true" />
              <h2 className="mt-3 text-lg font-bold">{title}</h2>
              <p className="mt-1 text-sm text-muted">{text}</p>
            </Card>
          </Link>
        ))}
      </div>
    </>
  );
}

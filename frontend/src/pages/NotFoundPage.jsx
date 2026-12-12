import { EmptyState } from '@/components/ui/Feedback.jsx';
import { ButtonLink } from '@/components/ui/Button.jsx';

export default function NotFoundPage() {
  return (
    <EmptyState title="Página não encontrada" action={<ButtonLink to="/">Voltar ao início</ButtonLink>}>
      O endereço que abriu não existe.
    </EmptyState>
  );
}

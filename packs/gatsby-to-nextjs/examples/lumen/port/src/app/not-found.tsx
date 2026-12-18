import { NotFoundTemplate } from '@/templates/templates';

// The 404 page createPages made (the export writes it as 404.html, which the static host serves with status 404).
export default function NotFound() {
  return <NotFoundTemplate />;
}

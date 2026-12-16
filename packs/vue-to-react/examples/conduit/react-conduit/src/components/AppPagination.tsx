import { limit } from '../services/api';

interface Props {
  page: number;
  count: number;
  onPageChange: (n: number) => void;
}

export default function AppPagination({ page, count, onPageChange }: Props) {
  const pagesCount = Math.ceil(count / limit);
  return (
    <ul className="pagination" data-testid="pagination">
      {Array.from({ length: pagesCount }, (_, i) => i + 1).map((n) => (
        <li key={n} className={`page-item${page === n ? ' active' : ''}`}>
          {/* Vue: href="javascript:". React blocks javascript: URLs, so a real href that the click handler cancels. */}
          <a
            className="page-link"
            aria-label={`Go to page ${n}`}
            href="#/"
            onClick={(e) => {
              e.preventDefault();
              onPageChange(n);
            }}
          >
            {n}
          </a>
        </li>
      ))}
    </ul>
  );
}

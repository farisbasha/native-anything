// pagination.js 2.0.7 as the original configures it (pageSize 10, the default page range, previous and next): the markup it writes.
// With no data at all it still shows an enabled "next" to page 2 and no page links, which the port keeps (plugins.01).
export function Pagination({ total, page, pageSize, go }: { total: number; page: number; pageSize: number; go: (n: number) => void }) {
  const pages = Math.ceil(total / pageSize);
  const link = (n: number, label: string) => (
    <a
      href=""
      onClick={(e) => {
        e.preventDefault();
        go(n);
      }}
    >
      {label}
    </a>
  );
  const prevEnabled = total > 0 && page > 1;
  const nextEnabled = total === 0 || page < pages;
  return (
    <div className="paginationjs">
      <div className="paginationjs-pages">
        <ul>
          {prevEnabled ? (
            <li className="paginationjs-prev J-paginationjs-previous" data-num={page - 1} title="Previous page">
              {link(page - 1, '«')}
            </li>
          ) : (
            <li className="paginationjs-prev disabled">
              <a>{'«'}</a>
            </li>
          )}
          {Array.from({ length: pages }, (_, i) => i + 1).map((n) =>
            n === page ? (
              <li key={n} className="paginationjs-page J-paginationjs-page active" data-num={n}>
                <a>{String(n)}</a>
              </li>
            ) : (
              <li key={n} className="paginationjs-page J-paginationjs-page" data-num={n}>
                {link(n, String(n))}
              </li>
            ),
          )}
          {nextEnabled ? (
            <li className="paginationjs-next J-paginationjs-next" data-num={page + 1} title="Next page">
              {link(page + 1, '»')}
            </li>
          ) : (
            <li className="paginationjs-next disabled">
              <a>{'»'}</a>
            </li>
          )}
        </ul>
      </div>
    </div>
  );
}

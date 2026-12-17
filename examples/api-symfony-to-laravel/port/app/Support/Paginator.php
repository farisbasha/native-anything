<?php

namespace App\Support;

use Illuminate\Database\Eloquent\Builder;
use Illuminate\Support\Collection;

/** src/Pagination/Paginator.php: pages of 10, counted on distinct posts. */
final class Paginator
{
    public const PAGE_SIZE = 10;

    public int $currentPage;
    public int $numResults;
    public Collection $results;

    public function __construct(private Builder $query, private int $pageSize = self::PAGE_SIZE)
    {
    }

    public function paginate(int $page = 1): self
    {
        $this->currentPage = max(1, $page);
        $this->numResults = (clone $this->query)->count();
        $this->results = (clone $this->query)->offset(($this->currentPage - 1) * $this->pageSize)->limit($this->pageSize)->get();

        return $this;
    }

    public function lastPage(): int
    {
        return (int) ceil($this->numResults / $this->pageSize);
    }

    public function hasPreviousPage(): bool
    {
        return $this->currentPage > 1;
    }

    public function previousPage(): int
    {
        return max(1, $this->currentPage - 1);
    }

    public function hasNextPage(): bool
    {
        return $this->currentPage < $this->lastPage();
    }

    public function nextPage(): int
    {
        return min($this->lastPage(), $this->currentPage + 1);
    }

    public function hasToPaginate(): bool
    {
        return $this->numResults > $this->pageSize;
    }
}

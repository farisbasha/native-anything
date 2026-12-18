<?php

namespace App\Support;

use Illuminate\Http\JsonResponse;

/** A server action's JSON answer: `Cache-Control` exactly as Next.js sends it (see CacheControl). */
class ActionJsonResponse extends JsonResponse
{
    public function sendHeaders(?int $statusCode = null): static
    {
        $this->headers->remove('Cache-Control');
        parent::sendHeaders($statusCode);
        CacheControl::sendAction();

        return $this;
    }
}

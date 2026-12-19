<?php

namespace App\Support;

use Illuminate\Http\Response;

/** A server action answer that is not JSON (a redirect to another site): `Cache-Control` exactly as Next.js sends it. */
class ActionResponse extends Response
{
    public function sendHeaders(?int $statusCode = null): static
    {
        $this->headers->remove('Cache-Control');
        parent::sendHeaders($statusCode);
        CacheControl::sendAction();

        return $this;
    }
}

<?php

namespace App\Support;

/** A `session` cookie that does not verify (the original's `jwtVerify` throws). */
final class InvalidSession extends \RuntimeException {}

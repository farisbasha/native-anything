<?php

namespace App\View;

use Illuminate\View\Engines\CompilerEngine;
use Throwable;

/**
 * Laravel left-trims the output of every rendered view (PhpEngine::evaluatePath). CodeIgniter does not: a view or partial
 * that starts with indentation or a newline keeps it, and the original's HTML is compared as text.
 */
final class KeepWhitespaceEngine extends CompilerEngine
{
    protected function evaluatePath($path, $data)
    {
        $obLevel = ob_get_level();
        ob_start();
        try {
            $this->files->getRequire($path, $data);
        } catch (Throwable $e) {
            $this->handleViewException($e, $obLevel);
        }

        return ob_get_clean();
    }
}

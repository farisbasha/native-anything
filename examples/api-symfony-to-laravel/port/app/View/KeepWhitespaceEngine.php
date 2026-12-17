<?php

namespace App\View;

use Illuminate\View\Engines\CompilerEngine;
use Throwable;

/**
 * Laravel left-trims the output of every rendered view (PhpEngine::evaluatePath). Twig does not: an included template that
 * starts with indentation keeps it. The original's HTML is compared as text, so the port renders Blade without that trim,
 * except before a page's doctype.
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

        $out = ob_get_clean();
        // A child template's text outside its sections is output by Blade and ignored by Twig; on a full page it is only the
        // blank lines between the @section lines, so a page starts at its doctype.
        return preg_match('/^\s+<!DOCTYPE/', $out) ? ltrim($out) : $out;
    }
}

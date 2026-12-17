<?php

namespace App\Console\Commands;

use Symfony\Component\Console\Application;
use Symfony\Component\Console\Output\ConsoleOutputInterface;
use Symfony\Component\Console\Output\OutputInterface;
use Symfony\Component\Console\Style\SymfonyStyle;

/**
 * The original's commands write with SymfonyStyle and Symfony's console prints a failed command's exception on STDERR.
 * Laravel's OutputStyle wraps blocks differently and artisan prints exceptions on STDOUT, so the user commands write through a
 * plain SymfonyStyle and render their exceptions the way Symfony's Application does.
 */
trait SymfonyOutput
{
    protected function io(): SymfonyStyle
    {
        return new SymfonyStyle($this->input, $this->output->getOutput());
    }

    /** @param callable(): int $body */
    protected function runLikeSymfony(callable $body): int
    {
        try {
            return $body();
        } catch (\Throwable $e) {
            $out = $this->output->getOutput();
            $err = $out instanceof ConsoleOutputInterface ? $out->getErrorOutput() : $out;
            (new Application())->renderThrowable($e, $err);
            // Symfony's Application then prints the usage of the command that failed
            $err->writeln('<info>'.\Symfony\Component\Console\Formatter\OutputFormatter::escape($this->getSynopsis()).'</info>', OutputInterface::VERBOSITY_QUIET);
            $err->writeln('', OutputInterface::VERBOSITY_QUIET);

            return 1;
        }
    }
}

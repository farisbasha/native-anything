<?php

namespace App\Console\Commands;

use App\Models\User;
use Illuminate\Console\Command;

/** src/Command/ListUsersCommand.php (the e-mail report option is not ported: see the pack's port log). */
class ListUsers extends Command
{
    use SymfonyOutput;

    protected $signature = 'app:list-users {--max-results=50 : Limits the number of users listed}';

    protected $description = 'Lists all the existing users';

    public function handle(): int
    {
        return $this->runLikeSymfony(function (): int {
        $rows = User::orderBy('id', 'desc')->limit((int) $this->option('max-results'))->get()
            ->map(fn (User $u) => [$u->id, $u->full_name, $u->username, $u->email, implode(', ', $u->getRoles())])->all();
        $this->io()->table(['ID', 'Full Name', 'Username', 'Email', 'Roles'], $rows);

        return self::SUCCESS;
        });
    }
}

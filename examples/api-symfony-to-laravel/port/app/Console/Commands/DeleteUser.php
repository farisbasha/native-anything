<?php

namespace App\Console\Commands;

use App\Models\User;
use Illuminate\Console\Command;
use Symfony\Component\Console\Exception\RuntimeException;

/** src/Command/DeleteUserCommand.php (non-interactive use). */
class DeleteUser extends Command
{
    use SymfonyOutput;

    protected $signature = 'app:delete-user {username : The username of an existing user}';

    protected $description = 'Deletes users from the database';

    public function handle(): int
    {
        return $this->runLikeSymfony(function (): int {
        $username = UserInput::username((string) $this->argument('username'));
        $user = User::where('username', $username)->first();
        if (null === $user) {
            throw new RuntimeException(sprintf('User with username "%s" not found.', $username));
        }
        $id = $user->id;
        $user->delete();
        $this->io()->success(sprintf('User "%s" (ID: %d, email: %s) was successfully deleted.', $user->username, $id, $user->email));

        return self::SUCCESS;
        });
    }
}

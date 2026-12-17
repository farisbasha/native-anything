<?php

namespace App\Console\Commands;

use App\Models\User;
use Illuminate\Console\Command;
use Illuminate\Support\Facades\Hash;
use Symfony\Component\Console\Exception\RuntimeException;

/** src/Command/AddUserCommand.php (non-interactive use: all four arguments given). */
class AddUser extends Command
{
    use SymfonyOutput;

    protected $signature = 'app:add-user {username : The username of the new user} {password : The plain password of the new user}
        {email : The email of the new user} {full-name : The full name of the new user} {--admin : If set, the user is created as an administrator}';

    protected $description = 'Creates users and stores them in the database';

    public function handle(): int
    {
        return $this->runLikeSymfony(function (): int {
        $username = (string) $this->argument('username');
        $password = (string) $this->argument('password');
        $email = (string) $this->argument('email');
        $fullName = (string) $this->argument('full-name');
        $admin = (bool) $this->option('admin');

        if (User::where('username', $username)->exists()) {
            throw new RuntimeException(sprintf('There is already a user registered with the "%s" username.', $username));
        }
        UserInput::password($password);
        UserInput::email($email);
        UserInput::fullName($fullName);
        if (User::where('email', $email)->exists()) {
            throw new RuntimeException(sprintf('There is already a user registered with the "%s" email.', $email));
        }

        $user = new User(['full_name' => $fullName, 'username' => $username, 'email' => $email, 'password' => Hash::make($password)]);
        $user->setRoles([$admin ? User::ROLE_ADMIN : User::ROLE_USER]);
        $user->save();
        $this->io()->success(sprintf('%s was successfully created: %s (%s)', $admin ? 'Administrator user' : 'User', $user->username, $user->email));

        return self::SUCCESS;
        });
    }
}

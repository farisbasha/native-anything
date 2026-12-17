<?php

namespace App\Console\Commands;

use Symfony\Component\Console\Exception\InvalidArgumentException;

/** src/Utils/Validator.php: the checks the user commands apply to their input. */
final class UserInput
{
    public static function username(?string $username): string
    {
        if (empty($username)) {
            throw new InvalidArgumentException('The username can not be empty.');
        }
        if (1 !== preg_match('/^[a-z_]+$/', $username)) {
            throw new InvalidArgumentException('The username must contain only lowercase latin characters and underscores.');
        }

        return $username;
    }

    public static function password(?string $password): string
    {
        if (empty($password)) {
            throw new InvalidArgumentException('The password can not be empty.');
        }
        if (mb_strlen(trim($password)) < 6) {
            throw new InvalidArgumentException('The password must be at least 6 characters long.');
        }

        return $password;
    }

    public static function email(?string $email): string
    {
        if (empty($email)) {
            throw new InvalidArgumentException('The email can not be empty.');
        }
        if (! str_contains($email, '@')) {
            throw new InvalidArgumentException('The email should look like a real email.');
        }

        return $email;
    }

    public static function fullName(?string $fullName): string
    {
        if (empty($fullName)) {
            throw new InvalidArgumentException('The full name can not be empty.');
        }

        return $fullName;
    }
}

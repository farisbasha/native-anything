<?php

namespace App\Models;

use Illuminate\Foundation\Auth\User as Authenticatable;

/** src/Entity/User.php. The roles are a JSON list; ROLE_ADMIN includes ROLE_USER (security.yaml role_hierarchy). */
class User extends Authenticatable
{
    public const ROLE_USER = 'ROLE_USER';
    public const ROLE_ADMIN = 'ROLE_ADMIN';

    protected $table = 'symfony_demo_user';
    public $timestamps = false;
    protected $guarded = [];
    protected $hidden = ['password'];
    protected $rememberTokenName = '';

    /** @return list<string> */
    public function getRoles(): array
    {
        $roles = json_decode($this->roles ?? '[]', true) ?: [];
        // guarantees that a user always has at least one role for security
        if (empty($roles)) {
            $roles[] = self::ROLE_USER;
        }

        return array_values(array_unique($roles));
    }

    public function setRoles(array $roles): void
    {
        $this->roles = json_encode(array_values($roles));
    }

    /** The role hierarchy of the original: ROLE_ADMIN inherits ROLE_USER. */
    public function hasRole(string $role): bool
    {
        $roles = $this->getRoles();
        if (in_array(self::ROLE_ADMIN, $roles, true)) {
            $roles[] = self::ROLE_USER;
        }

        return in_array($role, $roles, true);
    }
}

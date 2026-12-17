<?php

namespace App\Http\Controllers\Actions;

use App\Models\TeamMember;
use App\Models\User;
use App\Support\Action;
use App\Support\Activity;
use App\Support\Passwords;
use App\Support\Session;
use App\Support\Zod;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Symfony\Component\HttpFoundation\Response;

/** updateAccount, updatePassword and deleteAccount of app/(login)/actions.ts (validatedActionWithUser). */
class AccountActions
{
    /** validatedActionWithUser: no user is an error thrown by the action (500 in the original). */
    private function user(Request $request): User
    {
        $user = Session::user($request);
        if (! $user) {
            abort(500);
        }

        return $user;
    }

    public function updateAccount(Request $request): Response
    {
        $user = $this->user($request);
        [$error, $data] = Zod::parse([
            'name' => [['string'], ['min', 1, 'Name is required'], ['max', 100]],
            'email' => [['string'], ['email', 'Invalid email address']],
        ], $request->request->all());
        if ($error !== null) {
            return Action::state(['error' => $error]);
        }
        User::query()->whereKey($user->id)->update(['name' => $data['name'], 'email' => $data['email']]);
        Activity::log(Action::teamIdOf((int) $user->id), (int) $user->id, 'UPDATE_ACCOUNT');

        return Action::state(['name' => $data['name'], 'success' => 'Account updated successfully.']);
    }

    public function updatePassword(Request $request): Response
    {
        $user = $this->user($request);
        [$error, $data] = Zod::parse([
            'currentPassword' => [['string'], ['min', 8], ['max', 100]],
            'newPassword' => [['string'], ['min', 8], ['max', 100]],
            'confirmPassword' => [['string'], ['min', 8], ['max', 100]],
        ], $request->request->all());
        if ($error !== null) {
            return Action::state(['error' => $error]);
        }
        ['currentPassword' => $current, 'newPassword' => $new, 'confirmPassword' => $confirm] = $data;
        $echo = ['currentPassword' => $current, 'newPassword' => $new, 'confirmPassword' => $confirm];
        if (! Passwords::check($current, $user->password_hash)) {
            return Action::state($echo + ['error' => 'Current password is incorrect.']);
        }
        if ($current === $new) {
            return Action::state($echo + ['error' => 'New password must be different from the current password.']);
        }
        if ($confirm !== $new) {
            return Action::state($echo + ['error' => 'New password and confirmation password do not match.']);
        }
        User::query()->whereKey($user->id)->update(['password_hash' => Passwords::hash($new)]);
        Activity::log(Action::teamIdOf((int) $user->id), (int) $user->id, 'UPDATE_PASSWORD');

        return Action::state(['success' => 'Password updated successfully.']);
    }

    public function deleteAccount(Request $request): Response
    {
        $user = $this->user($request);
        [$error, $data] = Zod::parse(['password' => [['string'], ['min', 8], ['max', 100]]], $request->request->all());
        if ($error !== null) {
            return Action::state(['error' => $error]);
        }
        if (! Passwords::check($data['password'], $user->password_hash)) {
            return Action::state(['password' => $data['password'], 'error' => 'Incorrect password. Account deletion failed.']);
        }
        $teamId = Action::teamIdOf((int) $user->id);
        Activity::log($teamId, (int) $user->id, 'DELETE_ACCOUNT');
        // soft delete; the email is renamed so it can be used again
        User::query()->whereKey($user->id)->update([
            'deleted_at' => DB::raw('CURRENT_TIMESTAMP'),
            'email' => DB::raw("CONCAT(email, '-', id, '-deleted')"),
        ]);
        if ($teamId !== null) {
            TeamMember::query()->where('user_id', $user->id)->where('team_id', $teamId)->delete();
        }

        return Session::clear(Action::redirect('/sign-in'));
    }
}

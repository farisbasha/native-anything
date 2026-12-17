<?php

namespace App\Http\Controllers\Actions;

use App\Models\Invitation;
use App\Models\Team;
use App\Models\TeamMember;
use App\Models\User;
use App\Support\Action;
use App\Support\Activity;
use App\Support\Passwords;
use App\Support\Session;
use App\Support\Stripe;
use App\Support\Zod;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Symfony\Component\HttpFoundation\Response;

/** signIn, signUp and signOut of app/(login)/actions.ts. */
class AuthActions
{
    public function signIn(Request $request): Response
    {
        $form = $request->request->all();
        [$error, $data] = Zod::parse([
            'email' => [['string'], ['email'], ['min', 3], ['max', 255]],
            'password' => [['string'], ['min', 8], ['max', 100]],
        ], $form);
        if ($error !== null) {
            return Action::state(['error' => $error]);
        }
        ['email' => $email, 'password' => $password] = $data;

        $row = DB::table('users')
            ->leftJoin('team_members', 'users.id', '=', 'team_members.user_id')
            ->leftJoin('teams', 'team_members.team_id', '=', 'teams.id')
            ->where('users.email', $email)
            ->select('users.id', 'users.password_hash', 'teams.id as team_id')
            ->first();
        if (! $row || ! Passwords::check($password, $row->password_hash)) {
            return Action::state(['error' => 'Invalid email or password. Please try again.', 'email' => $email, 'password' => $password]);
        }

        Activity::log($row->team_id === null ? null : (int) $row->team_id, (int) $row->id, 'SIGN_IN');
        [$token, $exp] = Session::token((int) $row->id);
        $cookie = Session::cookie($token, $exp);

        if (($form['redirect'] ?? null) === 'checkout') {
            $team = $row->team_id === null ? null : Team::query()->find($row->team_id);
            $response = Stripe::checkoutRedirect($team, (int) $row->id, (string) ($form['priceId'] ?? ''));
        } else {
            $response = Action::redirect('/dashboard');
        }
        $response->headers->setCookie(\App\Support\RawCookie::line($cookie));

        return $response;
    }

    public function signUp(Request $request): Response
    {
        $form = $request->request->all();
        [$error, $data] = Zod::parse([
            'email' => [['string'], ['email']],
            'password' => [['string'], ['min', 8]],
            'inviteId' => [['optional'], ['string']],
        ], $form);
        if ($error !== null) {
            return Action::state(['error' => $error]);
        }
        ['email' => $email, 'password' => $password] = $data;
        $inviteId = $data['inviteId'] ?? null;
        $failed = ['error' => 'Failed to create user. Please try again.', 'email' => $email, 'password' => $password];

        if (User::query()->where('email', $email)->exists()) {
            return Action::state($failed);
        }
        // The original inserts the user first and checks the invitation after: an unknown invitation leaves the user behind.
        $user = User::query()->create(['email' => $email, 'password_hash' => Passwords::hash($password), 'role' => 'owner']);
        $userId = (int) $user->id;

        if ($inviteId) {
            // parseInt(inviteId): the leading digits
            $id = preg_match('/^\s*([+-]?\d+)/', $inviteId, $m) ? (int) $m[1] : null;
            $invitation = $id === null ? null : Invitation::query()
                ->where('id', $id)->where('email', $email)->where('status', 'pending')->first();
            if (! $invitation) {
                return Action::state(['error' => 'Invalid or expired invitation.', 'email' => $email, 'password' => $password]);
            }
            $teamId = (int) $invitation->team_id;
            $role = $invitation->role;
            Invitation::query()->whereKey($invitation->id)->update(['status' => 'accepted']);
            Activity::log($teamId, $userId, 'ACCEPT_INVITATION');
            $team = Team::query()->find($teamId);
        } else {
            $team = Team::query()->create(['name' => $email."'s Team"]);
            $teamId = (int) $team->id;
            $role = 'owner';
            Activity::log($teamId, $userId, 'CREATE_TEAM');
        }

        TeamMember::query()->insert(['user_id' => $userId, 'team_id' => $teamId, 'role' => $role]);
        Activity::log($teamId, $userId, 'SIGN_UP');
        [$token, $exp] = Session::token($userId);

        if (($form['redirect'] ?? null) === 'checkout') {
            $response = Stripe::checkoutRedirect($team, $userId, (string) ($form['priceId'] ?? ''));
        } else {
            $response = Action::redirect('/dashboard');
        }
        $response->headers->setCookie(\App\Support\RawCookie::line(Session::cookie($token, $exp)));

        return $response;
    }

    public function signOut(Request $request): Response
    {
        $user = Session::user($request);
        if (! $user) {
            // `(await getUser()) as User` then `user.id`: a TypeError in the original
            abort(500);
        }
        Activity::log(Action::teamIdOf((int) $user->id), (int) $user->id, 'SIGN_OUT');

        return Session::clear(Action::state(null));
    }
}

<?php

namespace App\Http\Controllers\Actions;

use App\Models\Invitation;
use App\Models\Team;
use App\Support\Action;
use App\Support\Activity;
use App\Support\Session;
use App\Support\Stripe;
use App\Support\Zod;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Symfony\Component\HttpFoundation\Response;

/** inviteTeamMember and removeTeamMember of app/(login)/actions.ts, checkoutAction and customerPortalAction of lib/payments/actions.ts. */
class TeamActions
{
    public function inviteTeamMember(Request $request): Response
    {
        $user = Session::user($request) ?? abort(500);
        [$error, $data] = Zod::parse([
            'email' => [['string'], ['email', 'Invalid email address']],
            'role' => [['enum', ['member', 'owner']]],
        ], $request->request->all());
        if ($error !== null) {
            return Action::state(['error' => $error]);
        }
        $teamId = Action::teamIdOf((int) $user->id);
        if ($teamId === null) {
            return Action::state(['error' => 'User is not part of a team']);
        }
        $member = DB::table('users')->leftJoin('team_members', 'users.id', '=', 'team_members.user_id')
            ->where('users.email', $data['email'])->where('team_members.team_id', $teamId)->exists();
        if ($member) {
            return Action::state(['error' => 'User is already a member of this team']);
        }
        $pending = Invitation::query()->where('email', $data['email'])->where('team_id', $teamId)->where('status', 'pending')->exists();
        if ($pending) {
            return Action::state(['error' => 'An invitation has already been sent to this email']);
        }
        Invitation::query()->insert([
            'team_id' => $teamId, 'email' => $data['email'], 'role' => $data['role'], 'invited_by' => $user->id, 'status' => 'pending',
        ]);
        Activity::log($teamId, (int) $user->id, 'INVITE_TEAM_MEMBER');

        return Action::state(['success' => 'Invitation sent successfully']);
    }

    /**
     * The original's schema is `z.number()` and the form sends a string, so every call fails validation with Zod's message
     * and nothing is removed. Kept: a port that "fixes" it changes what the application does.
     */
    public function removeTeamMember(Request $request): Response
    {
        Session::user($request) ?? abort(500);
        [$error] = Zod::parse(['memberId' => [['number']]], $request->request->all());

        return Action::state(['error' => $error]);
    }

    /** withTeam: no user redirects to /sign-in; no team throws. */
    private function team(Request $request): array
    {
        $user = Session::user($request);
        if (! $user) {
            return [null, null];
        }
        $teamId = Action::teamIdOf((int) $user->id);
        $team = $teamId === null ? null : Team::query()->find($teamId);
        if (! $team) {
            abort(500);
        }

        return [$user, $team];
    }

    public function checkout(Request $request): Response
    {
        [$user, $team] = $this->team($request);
        if (! $user) {
            return Action::redirect('/sign-in');
        }

        return Stripe::checkoutRedirect($team, (int) $user->id, (string) $request->request->get('priceId', ''));
    }

    public function customerPortal(Request $request): Response
    {
        [$user, $team] = $this->team($request);
        if (! $user) {
            return Action::redirect('/sign-in');
        }
        if (! $team->stripe_customer_id || ! $team->stripe_product_id) {
            return Action::redirect('/pricing');
        }

        return Action::redirect(Stripe::portalUrl($team));
    }
}

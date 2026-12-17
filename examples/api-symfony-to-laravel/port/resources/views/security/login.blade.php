@extends('base')

@section('body_id', 'login')

@section('main')
    @if ($error)
        <div class="alert alert-danger" role="alert">
            {{ t($error, [], 'security') }}
        </div>
    @endif

        <div class="row" data-controller="login">
        <div class="col-sm-5">
            <div class="well">
                <form action="{{ path('security_login') }}" method="post">
                    <fieldset>
                        <legend>{!! icon('tabler:lock') !!} {{ t('title.login') }}</legend>
                        <div class="mb-3">
                            <label class="form-label" for="username">{{ t('label.username') }}</label>
                            <input class="form-control" data-login-target="username" id="username" name="_username" required="required" type="text" value="{{ $last_username }}">
                        </div>

                        <div class="mb-3">
                            <label class="form-label" for="password">{{ t('label.password') }}</label>
                            <div class="input-group">
                                <input class="form-control" data-login-target="password" id="password" name="_password" required="required" type="password">
                                <button class="btn btn-primary" type="button" data-action="login#togglePasswordInputType">{!! icon('tabler:eye', ['aria-hidden' => 'false', 'aria-label' => 'Toggle password visibility']) !!}</button>
                            </div>
                        </div>

                        <div class="mb-3 form-check">
                            <input class="form-check-input" id="remember_me" name="_remember_me" type="checkbox" checked>
                            <label class="form-check-label" for="remember_me">{{ t('label.remember_me') }}</label>
                        </div>

                        <input type="hidden" name="_target_path" value="{{ request()->query('redirect_to') }}">
                        <input type="hidden" name="_csrf_token" data-controller="csrf-protection" value="{{ csrf_token_for('authenticate') }}">
                        <button type="submit" class="btn btn-primary">
                            {!! icon('tabler:login') !!} {{ t('action.sign_in') }}
                        </button>
                    </fieldset>
                </form>
            </div>
        </div>

        <div id="login-help" class="col-sm-7">
            <h3>
                {!! icon('tabler:arrow-left') !!}
                {{ t('help.login_users') }}
            </h3>

            <table class="table table-striped table-bordered table-hover">
                <thead>
                    <tr>
                        <th scope="col">{{ t('label.username') }}</th>
                        <th scope="col">{{ t('label.password') }}</th>
                        <th scope="col">{{ t('label.role') }}</th>
                        <th scope="col"></th>
                    </tr>
                </thead>
                <tbody>
                    <tr>
                        <td>john_user</td>
                        <td>kitten</td>
                        <td><code>ROLE_USER</code> ({{ t('help.role_user') }})</td>
                        <td>
                            <button class="btn btn-primary btn-sm" data-action="login#prefillJohnUser">
                                {!! icon('tabler:user', ['aria-hidden' => 'false', 'aria-label' => 'Log in as the user John']) !!}
                            </button>
                        </td>
                    </tr>
                    <tr>
                        <td>jane_admin</td>
                        <td>kitten</td>
                        <td><code>ROLE_ADMIN</code> ({{ t('help.role_admin') }})</td>
                        <td>
                            <button class="btn btn-primary btn-sm" data-action="login#prefillJaneAdmin">
                                {!! icon('tabler:user', ['aria-hidden' => 'false', 'aria-label' => 'Log in as the user Jane']) !!}
                            </button>
                        </td>
                    </tr>
                </tbody>
            </table>

            <div id="login-users-help" class="card">
                <div class="card-body">
                    <p class="card-text">
                        <span class="badge text-bg-info">{{ t('note') }}</span>
                        {{ t('help.reload_fixtures') }}<br>
                        <code class="d-block my-2 p-2">$ php bin/console doctrine:fixtures:load</code>
                    </p>

                    <p class="card-text">
                        <span class="badge text-bg-info">{{ t('tip') }}</span>
                        {{ t('help.add_user') }}<br>
                        <code class="d-block my-2 p-2">$ php bin/console app:add-user</code>
                    </p>
                </div>
            </div>
        </div>
    </div>
@endsection

@section('sidebar')
    @parent


    {!! show_source_code() !!}
@endsection

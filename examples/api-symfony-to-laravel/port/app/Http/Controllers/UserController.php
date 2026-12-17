<?php

namespace App\Http\Controllers;

use App\Forms\Field;
use App\Forms\Form;
use App\Security\Security;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Hash;
use Symfony\Component\HttpFoundation\RedirectResponse;

/** src/Controller/UserController.php: the signed-in user's profile and password (ROLE_USER). */
class UserController
{
    /** The Email constraint's default "html5" mode (symfony/validator EmailValidator::PATTERN_HTML5). */
    private const EMAIL_HTML5 = '/^[a-zA-Z0-9.!#$%&\'*+\\/=?^_`{|}~-]+@[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?(?:\.[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?)+$/D';

    public function edit(Request $request, string $_locale)
    {
        $user = Security::user(false);
        $form = (new Form('user'))
            ->add('username', new Field('user_username', 'user[username]', 'text', 'label.username', disabled: true, value: $user->username))
            ->add('fullName', new Field('user_fullName', 'user[fullName]', 'text', 'label.fullname', value: $user->full_name))
            ->add('email', new Field('user_email', 'user[email]', 'email', 'label.email', value: $user->email));
        if ($form->handle($request)) {
            $fullName = $form->input($request, 'fullName');
            $email = $form->input($request, 'email');
            $form->f('fullName')->value = $fullName;
            $form->f('email')->value = $email;
            // the form writes into the signed-in user object before validation (the page header shows the new name even
            // when the form is invalid), as Symfony's form does; it is only stored when valid
            $user->full_name = $fullName;
            $user->email = $email;
            if (null === $fullName) {
                $form->f('fullName')->errors[] = t('This value should not be blank.', [], 'validators');
            }
            if (null !== $email && ! preg_match(self::EMAIL_HTML5, $email)) {
                $form->f('email')->errors[] = t('This value is not a valid email address.', [], 'validators');
            }
            if ($form->isValid()) {
                $user->save();
                add_flash('success', 'user.updated_successfully');

                return new RedirectResponse(path('user_edit'), 303);
            }
        }

        return response()->view('user.edit', ['user' => $user, 'form' => $form], $form->submitted ? 422 : 200);
    }

    public function changePassword(Request $request, string $_locale)
    {
        $user = Security::user(false);
        $form = (new Form('change_password'))
            ->add('currentPassword', new Field('change_password_currentPassword', 'change_password[currentPassword]', 'password', 'label.current_password', attr: ['autocomplete' => 'off']))
            ->add('first', new Field('change_password_newPassword_first', 'change_password[newPassword][first]', 'password', 'label.new_password'))
            ->add('second', new Field('change_password_newPassword_second', 'change_password[newPassword][second]', 'password', 'label.new_password_confirm'));
        if ($form->handle($request)) {
            $current = $form->input($request, 'currentPassword');
            $first = $form->input($request, 'newPassword.first');
            $second = $form->input($request, 'newPassword.second');
            // UserPassword
            if (null === $current || ! Hash::check($current, $user->password)) {
                $form->f('currentPassword')->errors[] = t('This value should be the user\'s current password.', [], 'validators');
            }
            // RepeatedType: different values fail the transformation (errors go to "first"), then NotBlank and Length(5, 128)
            if ($first !== $second) {
                $form->f('first')->errors[] = t('The values do not match.', [], 'validators');
            } elseif (null === $first) {
                $form->f('first')->errors[] = t('This value should not be blank.', [], 'validators');
            } elseif (mb_strlen($first) < 5) {
                $form->f('first')->errors[] = t('This value is too short. It should have {{ limit }} character or more.|This value is too short. It should have {{ limit }} characters or more.', ['{{ limit }}' => 5, '{{ value }}' => '"'.$first.'"', '%count%' => 5], 'validators');
            } elseif (mb_strlen($first) > 128) {
                $form->f('first')->errors[] = t('This value is too long. It should have {{ limit }} character or less.|This value is too long. It should have {{ limit }} characters or less.', ['{{ limit }}' => 128, '{{ value }}' => '"'.$first.'"', '%count%' => 128], 'validators');
            }
            if ($form->isValid()) {
                $user->password = Hash::make($first);
                $user->save();
                // the original signs the user out after a password change (Security::logout(validateCsrfToken: false))
                $response = new RedirectResponse(url_abs('homepage', ['_locale' => 'en']));
                Security::logout($request, $response);

                return $response;
            }
        }

        return response()->view('user.change_password', ['form' => $form], $form->submitted ? 422 : 200);
    }
}

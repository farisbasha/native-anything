---
when: phase=port|fix, mode=api, area=forms|actions
level: must
check: rwa prove api
evidence: examples/api-nextjs-to-laravel/port/app/Support/Zod.php
---
# Validation: Zod's first message, the form as sent

| id | Next.js | Laravel | Why |
|---|---|---|---|
| validation.01 | `schema.safeParse(Object.fromEntries(formData))`, answer `errors[0].message` | a small validator that walks the fields in schema order and the checks in the order written, with Zod's wording (`Required`, `Invalid email`, `String must contain at least 8 character(s)`, `Expected number, received string`, `Invalid enum value. Expected 'a' \| 'b', received 'c'`) | Laravel's validator words its messages differently and reports all of them |
| validation.02 | Zod sees `""` and leading or trailing spaces as sent | remove `ConvertEmptyStringsToNull` and `TrimStrings` from the global middleware | an empty hidden field became `null` and the port answered "Expected string, received null" where the original answered "Failed to create user" |
| validation.03 | `z.string().email()` | Zod 3.24's own pattern (examples/api-nextjs-to-laravel/port/app/Support/Zod.php) | `FILTER_VALIDATE_EMAIL` accepts and refuses other addresses |
| validation.04 | a schema that can never pass (`z.number()` on a form field, always a string) | keep it: the action answers Zod's message and changes nothing | a port that "fixes" it changes what the application does; the API proof shows it (`removeTeamMember`) |
| validation.05 | the original echoes the submitted values back (`{ error, email, password }`) | echo the same keys | the form refills from them; a missing key empties a field on the error screen |

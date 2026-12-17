<?php

// The original's password hasher is "auto": bcrypt with cost 13 ($2y$13$ in its users table). The same cost here, so new
// hashes look the same to the proof (it compares the cost, not the hash).
return [
    'driver' => 'bcrypt',
    'bcrypt' => ['rounds' => 13, 'verify' => true, 'limit' => null],
    'rehash_on_login' => false,
];

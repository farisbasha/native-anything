<?php

namespace App\Http\Controllers;

use App\Ci\Ci;
use App\Ci\CiResponse;

/** modules/welcome: a CI_Controller, not a Base_Controller (no session, no settings from the database beyond its own). */
final class Welcome
{
    public function index(): CiResponse
    {
        return CiResponse::make(view('welcome.welcome')->render());
    }
}

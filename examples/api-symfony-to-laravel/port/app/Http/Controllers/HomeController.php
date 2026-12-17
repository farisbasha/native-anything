<?php

namespace App\Http\Controllers;

/** The `homepage` route: TemplateController rendering templates/default/homepage.html.twig. */
class HomeController
{
    public function index()
    {
        return view('default.homepage');
    }
}

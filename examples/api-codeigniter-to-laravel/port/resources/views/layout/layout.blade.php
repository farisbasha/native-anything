<!DOCTYPE html>

<!--[if lt IE 7]>
<html class="no-js ie6 oldie" lang="{!! trans('cldr') !!}"> <![endif]-->
<!--[if IE 7]>
<html class="no-js ie7 oldie" lang="{!! trans('cldr') !!}"> <![endif]-->
<!--[if IE 8]>
<html class="no-js ie8 oldie" lang="{!! trans('cldr') !!}"> <![endif]-->
<!--[if gt IE 8]><!-->
<html class="no-js" lang="{!! trans('cldr') !!}"> <!--<![endif]-->

<head>
@include('layout.includes.head')
</head>
<body class="{!! get_setting('disable_sidebar') ? 'hidden-sidebar' : '' !!}">

<noscript>
    <div class="alert alert-danger no-margin">{!! trans('please_enable_js') !!}</div>
</noscript>

@include('layout.includes.navbar')

    <div id="main-area">
@if (get_setting('disable_sidebar') != 1)
@include('layout.includes.sidebar')
@endif
         <div id="main-content">
{!! $content !!}         </div>

    </div>

    <div id="modal-placeholder"></div>

@include('layout.includes.fullpage-loader')

    <script defer src="{!! core_asset('js/scripts.min.js') !!}"></script>
@if (trans('cldr') != 'en')
    <script src="{!! core_asset('js/locales/bootstrap-datepicker.' . trans('cldr') . '.js') !!}"></script>
@endif

</body>
</html>

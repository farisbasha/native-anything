@php
$client_active = $mdl_clients->form_value('client_active');
$active        = ($client_active == 1 || ! is_numeric($client_active)) ? ' checked="checked"' : '';
$itsCompany    = $mdl_clients->form_value('client_company') || $mdl_clients->form_value('client_vat_id');
if ($req_einvoicing) {
    // eInvoicing panel
    $nb_users    = count($req_einvoicing->users);
    $me          = $req_einvoicing->users[$_SESSION['user_id']]->show_table;
    $nb          = $req_einvoicing->show_table; // Of users in error
    $ln          = 'user' . (($nb ?: $nb_users) > 1 ? 's' : ''); // tweak 1 on more nb_users no ok
    $user_toggle = ($req_einvoicing->show_table ? ($me ? 'danger' : 'warning') : 'default') . ' ' . ($me ? '" aria-expanded="true' : '" collapsed" aria-expanded="false');
}
// eInvoicing enabled?
$einvoicingTip = $req_einvoicing ? ' data-toggle="tooltip" data-placement="bottom" title="e-' . trans('invoicing') . ' (' : ''; // tootip base
$einvoicingReq = $req_einvoicing ? $einvoicingTip . trans('required_field') . ')"' : '';
$einvoicingB2B = $req_einvoicing ? $einvoicingTip . 'B2B ' . trans('required_field') . ')"' : '';
$einvoicingOpt = $req_einvoicing ? $einvoicingTip . trans('optional') . ')"' : '';
@endphp
<script type="text/javascript">
    // eInvoicing button panel helper user(s) icon toggle
    const switch_fa_toggle = function (id) {
        const f = $('#'+id);f.toggleClass('fa-user').toggleClass('fa-users');
    }

    $(function () {
        $("#client_country").select2({
            placeholder: "{!! trans('country') !!}",
            allowClear: true
        });

@include('clients.js.script_select_client_title_js')

    });

</script>

<form method="post">
    {!! ci_csrf_field() !!}
    <div id="headerbar">
        <h1 class="headerbar-title">{!! trans('client_form') !!}</h1>
        @include('layout.header_buttons')
    </div>
    <div id="content">

        @include('layout.alerts')

        <input class="hidden" name="is_update" type="hidden" value="{!! $mdl_clients->form_value('is_update') ? '1' : '0' !!}">

        <div class="row">
            <div class="col-xs-12 col-sm-6"><!-- personal -->
                <div class="panel panel-default">
                    <div class="panel-heading form-inline clearfix">
                        {!! trans('personal_information') !!}                        <div class="pull-right">
                            <label for="client_active" class="control-label">
                                {!! trans('active_client') !!}                                <input id="client_active" name="client_active" type="checkbox" value="1"{!! $active !!}>
                            </label>
                        </div>
                    </div>
                    <div class="panel-body">
                        <div class="form-group">
                            <label for="client_name">
                                {!! trans('client_name') !!}                            </label>
                            <input id="client_name" name="client_name" type="text" class="form-control"
                                   autofocus
                                   value="{!! $mdl_clients->form_value('client_name', true) !!}" required>
                        </div>
                        <div class="form-group">
                            <label for="client_surname">
                                {!! trans('client_surname_optional') !!}                            </label>
                            <input id="client_surname" name="client_surname" type="text" class="form-control"
                                   value="{!! $mdl_clients->form_value('client_surname', true) !!}">
                        </div>
                        <div class="form-group"{!! $itsCompany ? $einvoicingB2B : $einvoicingOpt !!}>
                            <label for="client_company">{!! trans('client_company') !!} ({!! trans($itsCompany ? 'required_field' : 'optional') !!})</label>

                            <div class="controls">
                                <input id="client_company" name="client_company" type="text" class="form-control"
                                       value="{!! $mdl_clients->form_value('client_company', true) !!}">
                            </div>
                        </div>
                        <div class="form-group no-margin">
                            <label for="client_language">
                                {!! trans('language') !!}                            </label>
                            <select name="client_language" id="client_language" class="form-control simple-select">
                                <option value="system">
                                    {!! trans('use_system_language') !!}                                </option>
@foreach ($languages as $language)
@php $client_lang = $mdl_clients->form_value('client_language'); @endphp
                                <option value="{!! $language !!}"
                                    {!! check_select($client_lang, $language) !!}>
                                    {!! ucfirst($language) !!}                                </option>
@endforeach
                            </select>
                        </div>
                    </div>
                </div>

            </div>
@if ($req_einvoicing)
            <div class="col-xs-12 col-sm-6"><!-- eInvoicing -->
                <div class="panel panel-default">

                    <div class="panel-heading">
                        e-{!! trans('invoicing') !!}                        <span class="{!! $xml_templates && $client_id ? 'pull-right' : 'hidden' !!} toggle_einvoicing{!! $req_einvoicing->show_table
                                       ? ' btn btn-xs btn-default cursor-pointer alert-' . $user_toggle . '"
                              data-toggle="collapse" data-target=".einvoice-user-check-lists"
                              onclick="switch_fa_toggle(\'einvoice_users_check_fa_toggle\')'
                                       : '' !!}">
                            <i class="fa fa-{!! $nb ? ($me ? 'ban' : 'warning') : 'check-square-o text-success' !!}"></i>
                            <span data-toggle="tooltip" data-placement="bottom" title="{!! '🗸 ' . ($nb_users - $nb) . '/' . $nb_users . ' ' . trans('user' . ($nb_users > 1 ? 's' : '')) !!}">
                                {!! ($nb ?: $nb_users) . ' ' . trans($ln) !!}                            </span>
                            <i id="einvoice_users_check_fa_toggle" class="fa fa-{!! $nb ? 'user' . ($me ? '' : 's') : 'file-code-o' !!} fa-margin"></i>
                        </span>
                    </div>

                    <div class="panel-body">
@if ($xml_templates)
@if ($client_id)
@include('clients.partial_client_einvoicing')
@else
                        <div class="alert alert-warning small" style="font-size:medium;">
                            <i class="fa fa-exclamation-triangle fa-2x"></i>&nbsp;
                            {!! trans('einvoicing_no_enabled_hint') !!}                        </div>
@endif
@else
                        <div class="alert alert-info small" style="font-size:medium;">
                            <i class="fa fa-info"></i>&nbsp;
                            {!! trans('einvoicing_how_enable_hint') !!}                            <a href="https://github.com/InvoicePlane/InvoicePlane-e-invoices" target="_blank">InvoicePlane-e-invoices</a>
                        </div>
@endif
                    </div>
                </div>

            </div>
@endif

            <div class="col-xs-12 col-sm-6"><!-- Address -->
                <div class="panel panel-default">
                    <div class="panel-heading">
                        {!! trans('address') !!}                    </div>

                    <div class="panel-body">
                        <div class="form-group"{!! $einvoicingReq !!}>
                            <label for="client_address_1">{!! trans('street_address') !!}</label>

                            <div class="controls">
                                <input type="text" name="client_address_1" id="client_address_1" class="form-control"
                                       value="{!! $mdl_clients->form_value('client_address_1', true) !!}">
                            </div>
                        </div>

                        <div class="form-group"{!! $einvoicingOpt !!}>
                            <label for="client_address_2">{!! trans('street_address_2') !!}</label>

                            <div class="controls">
                                <input type="text" name="client_address_2" id="client_address_2" class="form-control"
                                       value="{!! $mdl_clients->form_value('client_address_2', true) !!}">
                            </div>
                        </div>

                        <div class="form-group"{!! $einvoicingReq !!}>
                            <label for="client_city">{!! trans('city') !!}</label>

                            <div class="controls">
                                <input type="text" name="client_city" id="client_city" class="form-control"
                                       value="{!! $mdl_clients->form_value('client_city', true) !!}">
                            </div>
                        </div>

                        <div class="form-group"{!! $einvoicingOpt !!}>
                            <label for="client_state">{!! trans('state') !!}</label>

                            <div class="controls">
                                <input type="text" name="client_state" id="client_state" class="form-control"
                                       value="{!! $mdl_clients->form_value('client_state', true) !!}">
                            </div>
                        </div>

                        <div class="form-group"{!! $einvoicingReq !!}>
                            <label for="client_zip">{!! trans('zip_code') !!}</label>

                            <div class="controls">
                                <input type="text" name="client_zip" id="client_zip" class="form-control"
                                       value="{!! $mdl_clients->form_value('client_zip', true) !!}">
                            </div>
                        </div>

                        <div class="form-group"{!! $einvoicingReq !!}>
                            <label for="client_country">{!! trans('country') !!}</label>

                            <div class="controls">
                                <select name="client_country" id="client_country" class="form-control">
                                    <option value="">{!! trans('none') !!}</option>
                                    @foreach ($countries as $cldr => $country)
                                        <option value="{!! $cldr !!}"
                                            {!! check_select($selected_country, $cldr) !!}                                        >{!! $country !!}</option>
                                    @endforeach
                                </select>
                            </div>
                        </div>
@php
foreach ($custom_fields as $custom_field) {
    if ($custom_field->custom_field_location == 1) {
        print_field($mdl_clients, $custom_field, $custom_values);
    }
}
@endphp
                    </div>

                </div>

            </div>

            <div class="col-xs-12 col-sm-6"><!-- Contact -->

                <div class="panel panel-default">

                    <div class="panel-heading">
                        {!! trans('contact_information') !!}                    </div>

                    <div class="panel-body">
                        <div class="form-group">
                            <label for="client_invoicing_contact">{!! trans('contact') !!} ({!! trans('invoicing') !!})</label>

                            <div class="controls">
                                <input type="text" name="client_invoicing_contact" id="client_invoicing_contact" class="form-control"
                                    value="{{ $mdl_clients->form_value('client_invoicing_contact') }}">
                            </div>
                        </div>

                        <div class="form-group">
                            <label for="client_phone">{!! trans('phone_number') !!}</label>

                            <div class="controls">
                                <input type="text" name="client_phone" id="client_phone" class="form-control"
                                       value="{!! $mdl_clients->form_value('client_phone', true) !!}">
                            </div>
                        </div>

                        <div class="form-group">
                            <label for="client_fax">{!! trans('fax_number') !!}</label>

                            <div class="controls">
                                <input type="text" name="client_fax" id="client_fax" class="form-control"
                                       value="{!! $mdl_clients->form_value('client_fax', true) !!}">
                            </div>
                        </div>

                        <div class="form-group">
                            <label for="client_mobile">{!! trans('mobile_number') !!}</label>

                            <div class="controls">
                                <input type="text" name="client_mobile" id="client_mobile" class="form-control"
                                       value="{!! $mdl_clients->form_value('client_mobile', true) !!}">
                            </div>
                        </div>

                        <div class="form-group">
                            <label for="client_email">{!! trans('email_address') !!}</label>

                            <div class="controls">
                                <input type="text" name="client_email" id="client_email" class="form-control"
                                       value="{!! $mdl_clients->form_value('client_email', true) !!}">
                            </div>
                        </div>

                        <div class="form-group">
                            <label for="client_web">{!! trans('web_address') !!}</label>

                            <div class="controls">
                                <input type="text" name="client_web" id="client_web" class="form-control"
                                       value="{!! $mdl_clients->form_value('client_web', true) !!}">
                            </div>
                        </div>

@php
foreach ($custom_fields as $custom_field) {
    if ($custom_field->custom_field_location == 2) {
        print_field($mdl_clients, $custom_field, $custom_values);
    }
}
@endphp
                    </div>

                </div>

            </div>

            <div class="col-xs-12 col-sm-6"><!-- Tax -->

                <div class="panel panel-default">
                    <div class="panel-heading">
                        {!! trans('tax_information') !!}                    </div>

                    <div class="panel-body">
                        <div class="form-group"{!! $itsCompany ? $einvoicingB2B : $einvoicingOpt !!}>
                            <label for="client_vat_id">{!! trans('vat_id') !!} ({!! trans($itsCompany ? 'required_field' : 'optional') !!})</label>

                            <div class="controls">
                                <input type="text" name="client_vat_id" id="client_vat_id" class="form-control"
                                       value="{!! $mdl_clients->form_value('client_vat_id', true) !!}">
                            </div>
                        </div>

                        <div class="form-group"{!! $einvoicingReq !!}>
                            <label for="client_tax_code">{!! trans('tax_code') !!}</label>

                            <div class="controls">
                                <input type="text" name="client_tax_code" id="client_tax_code" class="form-control"
                                       value="{!! $mdl_clients->form_value('client_tax_code', true) !!}">
                            </div>
                        </div>

@php
foreach ($custom_fields as $custom_field) {
    if ($custom_field->custom_field_location == 4) {
        print_field($mdl_clients, $custom_field, $custom_values);
    }
}
@endphp
                    </div>
                </div>
            </div>

            <div class="col-xs-12 col-sm-6"><!-- Personal -->
                <div class="panel panel-default">

                    <div class="panel-heading">
                        {!! trans('personal_information') !!}                    </div>

                    <div class="panel-body">
                        <div class="form-group">
                            <label for="client_gender">{!! trans('gender') !!}</label>
                            <div class="controls">
                                <select name="client_gender" id="client_gender"
                                        class="form-control simple-select" data-minimum-results-for-search="Infinity">
@php
$genders = [
    trans('gender_male'),
    trans('gender_female'),
    trans('gender_other'),
];
$client_gender = $mdl_clients->form_value('client_gender');
@endphp
@foreach ($genders as $key => $val)
                                    <option value=" {!! $key !!}" {!! check_select($key, $client_gender) !!}>
                                        {!! $val !!}                                    </option>
@endforeach
                                </select>
                            </div>
                        </div>
                        <div class="form-group">
@php
$client_title    = $mdl_clients->form_value('client_title');
$is_custom_title = null === client_title_try_from($client_title);
@endphp
                            <label for="client_title">{!! trans('client_title') !!}</label>
                            <select name="client_title" id="client_title" class="form-control simple-select">
@foreach ($client_title_choices as $client_title_choice)
                                <option
                                    value="{!! $client_title_choice !!}"
                                    {!! $client_title === $client_title_choice ? 'selected' : '' !!}                                    {!! $is_custom_title && $client_title_choice === CLIENT_TITLE_CUSTOM ? 'selected' : '' !!}                                >
                                    {!! ucfirst(trans($client_title_choice)) !!}                                </option>
@endforeach
                            </select>
                        </div>
                        <div class="form-group">
                            <input
                                id="client_title_custom"
                                name="client_title_custom"
                                type="text"
                                class="form-control{!! $is_custom_title ? '' : ' hidden' !!}"
                                placeholder="{{ trans('custom_title') }}"
                                value="{{ $client_title }}"
                            >
                        </div>
                        <div class="form-group has-feedback">
                            <label for="client_birthdate">{!! trans('birthdate') !!}</label>
@php
$bdate = $mdl_clients->form_value('client_birthdate');
$bdate = ($bdate && $bdate != '0000-00-00') ? date_from_mysql($bdate) : '';
@endphp
                            <div class="input-group">
                                <input type="text" name="client_birthdate" id="client_birthdate"
                                    class="form-control datepicker"
                                    value="{{ $bdate }}">
                                <span class="input-group-addon">
                                    <i class="fa fa-calendar fa-fw"></i>
                                </span>
                            </div>
                        </div>

@if (get_setting('sumex') == '1')
@php
    $avs           = format_avs($mdl_clients->form_value('client_avs'));
    $insuredNumber = $mdl_clients->form_value('client_insurednumber');
    $veka          = $mdl_clients->form_value('client_veka');
@endphp

                        <div class="form-group">
                            <label for="client_avs">{!! trans('sumex_ssn') !!}</label>
                            <div class="controls">
                                <input type="text" name="client_avs" id="client_avs" class="form-control"
                                       value="{{ $avs }}">
                            </div>
                        </div>

                        <div class="form-group">
                            <label for="client_insurednumber">{!! trans('sumex_insurednumber') !!}</label>
                            <div class="controls">
                                <input type="text" name="client_insurednumber" id="client_insurednumber" class="form-control"
                                       value="{!! htmle($insuredNumber) !!}">
                            </div>
                        </div>

                        <div class="form-group">
                            <label for="client_veka">{!! trans('sumex_veka') !!}</label>
                            <div class="controls">
                                <input type="text" name="client_veka" id="client_veka" class="form-control"
                                       value="{!! htmle($veka) !!}">
                            </div>
                        </div>

@endif

@php
$default_custom = false;
foreach ($custom_fields as $custom_field) {
    if ( ! $default_custom && ! $custom_field->custom_field_location) {
        $default_custom = true;
    }

    if ($custom_field->custom_field_location == 3) {
        print_field($mdl_clients, $custom_field, $custom_values);
    }
}
@endphp
                    </div>

                </div>

            </div>
        </div>

@if ($default_custom)
        <div class="row"><!-- Custom -->
            <div class="col-xs-12">

                <hr>

                <div class="panel panel-default">
                    <div class="panel-heading">{!! trans('custom_fields') !!}</div>
                    <div class="panel-body">
                        <div class="row">
@php
    $classes = ['control-label', 'controls', '', 'form-group col-xs-12 col-sm-6'];
    foreach ($custom_fields as $custom_field) {
        if ( ! $custom_field->custom_field_location) { // == 0
            print_field($mdl_clients, $custom_field, $custom_values, $classes[0], $classes[1], $classes[2], $classes[3]);
        }
    }
    @endphp
                        </div>
                    </div>
                </div>

            </div>
        </div>
@endif
    </div>
</form>

<script>
    // e-invoice user switch anima
    const switch_fa_toggle = function (id){
        const f = $('#'+id);
        f.toggleClass('fa-toggle-on').toggleClass('fa-toggle-off');
    }

    $(function () {
        const client_id = {!! $client->client_id !!};
        function add_delete_client_notes_click_event(){
            $('.delete_client_note').click(delete_client_note);
        }
        function reload_client_notes(data){
            var response = json_parse(data, {!! (int) ip_env_bool('ENABLE_DEBUG') !!});
            if (response.success === 1) {
                // The validation was successful
                $('.has-error').removeClass('has-error');
                $('#client_note').val('');

                // Reload all notes
                $('#notes_list').load("{!! site_url('clients/ajax/load_client_notes') !!}",
                    {
                        client_id: client_id
                    }, function (response) {
                        {!! ip_env_bool('ENABLE_DEBUG') ? 'console.log(response);' : '' !!}
                        setTimeout(add_delete_client_notes_click_event, 161);
                    });
            } else {
                // The validation was not successful
                $('.has-error').removeClass('has-error');
                for (var key in response.validation_errors) {
                    $('#' + key).parent().addClass('has-error');
                }
            }
            close_loader();
        }
        function delete_client_note(event) {
            show_loader();
            $.post('{!! site_url('clients/ajax/delete_client_note') !!}',
                {
                    client_note_id: $(this).attr('data-id')
                }, function (data) {
                    reload_client_notes(data);
                }
            );
        }
        $('#save_client_note').click(function () {
            show_loader();
            $.post('{!! site_url('clients/ajax/save_client_note') !!}',
                {
                    client_id: client_id,
                    client_note: $('#client_note').val()
                }, function (data) {
                    reload_client_notes(data);
                }
            );
        });
        add_delete_client_notes_click_event();
    });
</script>

@php
$locations = [];
foreach ($custom_fields as $custom_field) {
    if (array_key_exists($custom_field->custom_field_location, $locations)) {
        $locations[$custom_field->custom_field_location] += 1;
    } else {
        $locations[$custom_field->custom_field_location] = 1;
    }
}
@endphp

<div id="headerbar">
    <h1 class="headerbar-title">{{ format_client($client) }}</h1>

    <div class="headerbar-item pull-right">
        <div class="btn-group btn-group-sm">
            <a href="#" class="btn btn-default client-create-quote"
               data-client-id="{!! $client->client_id !!}">
                <i class="fa fa-file"></i> {!! trans('create_quote') !!}            </a>
            <a href="#" class="btn btn-default client-create-invoice"
               data-client-id="{!! $client->client_id !!}">
                <i class="fa fa-file-text"></i> {!! trans('create_invoice') !!}</a>
            <a href="{!! site_url('clients/form/' . $client->client_id) !!}"
               class="btn btn-default">
                <i class="fa fa-edit"></i> {!! trans('edit') !!}            </a>
            <form action="{!! site_url('clients/delete/' . $client->client_id) !!}"
                  method="POST" class="btn-group btn-group-sm">
                {!! ci_csrf_field() !!}                <button type="submit" class="btn btn-danger"
                        onclick="return confirm('{!! trans('delete_client_warning') !!}');">
                    <i class="fa fa-trash-o"></i> {!! trans('delete') !!}                </button>
            </form>
        </div>
    </div>

</div>

<ul id="submenu" class="nav nav-tabs nav-tabs-noborder">
    <li{!! $activeTab == 'detail' ? ' class="active"' : '' !!}><a data-toggle="tab" href="#client-details">{!! trans('details') !!}</a></li>
    <li{!! $activeTab == 'quotes' ? ' class="active"' : '' !!}><a data-toggle="tab" href="#client-quotes">{!! trans('quotes') !!}</a></li>
    <li{!! $activeTab == 'invoices' ? ' class="active"' : '' !!}><a data-toggle="tab" href="#client-invoices">{!! trans('invoices') !!}</a></li>
    <li{!! $activeTab == 'payments' ? ' class="active"' : '' !!}><a data-toggle="tab" href="#client-payments">{!! trans('payments') !!}</a></li>
</ul>

<div id="content" class="tabbable tabs-below no-padding">
    <div class="tab-content no-padding">

        <div id="client-details" class="tab-pane tab-rich-content{!! $activeTab == 'detail' ? ' active' : '' !!}">

            @include('layout.alerts')

            <div class="row">
                <div class="col-xs-12 col-sm-6 col-md-6 col-lg-8">

                    <h3>{{ format_client($client) }}</h3>
                    <p>@include('clients.partial_client_address')</p>

                </div>
                <div class="col-xs-12 col-sm-6 col-md-6 col-lg-4">

                    <table class="table table-bordered no-margin">
                        <tr>
                            <th>{!! trans('language') !!}</th>
                            <td class="td-amount">{!! ucfirst($client->client_language) !!}</td>
                        </tr>
                        <tr>
                            <th>{!! trans('total_billed') !!}</th>
                            <td class="td-amount">{!! format_currency($client->client_invoice_total) !!}</td>
                        </tr>
                        <tr>
                            <th>{!! trans('total_paid') !!}</th>
                            <th class="td-amount">{!! format_currency($client->client_invoice_paid) !!}</th>
                        </tr>
                        <tr>
                            <th>{!! trans('total_balance') !!}</th>
                            <td class="td-amount">{!! format_currency($client->client_invoice_balance) !!}</td>
                        </tr>
                    </table>

                </div>
            </div>

            <hr>
@php
$colClass = 'col-xs-12 col-sm-6' . ($req_einvoicing ? ' col-lg-4' : '');
@endphp
            <div class="row">
                <div class="{!! $colClass !!}">

                    <div class="panel panel-default no-margin">
                        <div class="panel-heading">{!! trans('contact_information') !!}</div>
                        <div class="panel-body table-content">
                            <table class="table no-margin">
@if ($client->client_invoicing_contact)
                                <tr>
                                    <th>{!! trans('contact') !!} ({!! trans('invoicing') !!})</th>
                                    <td>{{ $client->client_invoicing_contact }}</td>
                                </tr>
@endif
@if ($client->client_email)
                                <tr>
                                    <th>{!! trans('email') !!}</th>
                                    <td>{!! auto_link(htmlsc($client->client_email), 'email') !!}</td>
                                </tr>
@endif
@if ($client->client_phone)
                                <tr>
                                    <th>{!! trans('phone') !!}</th>
                                    <td>{{ $client->client_phone }}</td>
                                </tr>
@endif
@if ($client->client_mobile)
                                <tr>
                                    <th>{!! trans('mobile') !!}</th>
                                    <td>{{ $client->client_mobile }}</td>
                                </tr>
@endif
@if ($client->client_fax)
                                <tr>
                                    <th>{!! trans('fax') !!}</th>
                                    <td>{{ $client->client_fax }}</td>
                                </tr>
@endif
@if ($client->client_web)
                                <tr>
                                    <th>{!! trans('web') !!}</th>
                                    <td>{!! auto_link(htmlsc($client->client_web), 'url', true) !!}</td>
                                </tr>
@endif

@php
foreach ($custom_fields as $custom_field) {
    if ($custom_field->custom_field_location == 2) {
        $column = $custom_field->custom_field_label;
        $value  = $mdl_client_custom->form_value('cf_' . $custom_field->custom_field_id);
@endphp
                                <tr>
                                    <th>{{ $column }}</th>
                                    <td>{{ $value }}</td>
                                </tr>
@php
    }
}
@endphp
                            </table>
                        </div>
                    </div>

                </div>
                <div class="{!! $colClass !!}">
                    <div class="panel panel-default no-margin">

                        <div class="panel-heading">{!! trans('tax_information') !!}</div>
                        <div class="panel-body table-content">
                            <table class="table no-margin">
                                <tr>
                                    <th>{!! trans('company') !!}</th>
                                    <td>{{ $client->client_company ? $client->client_company : '' }}</td>
                                </tr>
@if ($client->client_vat_id)
                                <tr>
                                    <th>{!! trans('vat_id') !!}</th>
                                    <td>{{ $client->client_vat_id }}</td>
                                </tr>
@endif
@if ($client->client_tax_code)
                                <tr>
                                    <th>{!! trans('tax_code') !!}</th>
                                    <td>{{ $client->client_tax_code }}</td>
                                </tr>
@endif

@php

$default_custom = false;
foreach ($custom_fields as $custom_field) {
    if ( ! $default_custom && ! $custom_field->custom_field_location) {
        $default_custom = true;
    }

    if ($custom_field->custom_field_location == 4) {
        $column = $custom_field->custom_field_label;
        $value  = $mdl_client_custom->form_value('cf_' . $custom_field->custom_field_id);
@endphp
                                <tr>
                                    <th>{{ $column }}</th>
                                    <td>{{ $value }}</td>
                                </tr>
@php
    }
}
@endphp
                            </table>
                        </div>

                    </div>
                </div>
@if ($req_einvoicing)
                <!-- eInvoicing panel -->
                <div class="{!! $colClass !!}">
                    <div class="panel panel-default no-margin">
                        <div class="panel-heading">
                            e-{!! trans('invoicing') !!}@php
// Panel eInvoicing checks
$title_tip = ' data-toggle="tooltip" data-placement="bottom" title="' . trans('edit'); // Tooltip helper ! Need add: . '"'

// For eInvoicing panel client (users)
$nb_users    = count($req_einvoicing->users);
$me          = $req_einvoicing->users[$_SESSION['user_id']]->show_table;
$nb          = $req_einvoicing->show_table;
$ln          = 'user' . (($nb ?: $nb_users) > 1 ? 's' : ''); // tweak 1 on more nb_users no ok
$user_toggle = ($req_einvoicing->show_table ? ($me ? 'danger' : 'warning') : 'default') . ' ' . ($me ? '" aria-expanded="true' : '" collapsed" aria-expanded="false');
// For eInvoicing panel User(s) table
$class_checks     = ['fa fa-lg fa-check-square-o text-success', 'fa fa-lg fa-edit text-warning', 'fa fa-lg fa-square-o text-danger']; // Checkboxe icons
$base             = 'address_1 zip city country company tax_code vat_id'; // Field names
$keys             = explode(' ', $base); // to array
$lang             = explode(' ', strtr($base, ['_1' => '']));
$user_fields_nook = ($req_einvoicing->clients[$client->client_id]->einvoicing_empty_fields > 0 && ($client->client_einvoicing_version ?? '') != '');
// eInvoicing button toggle users table checking
if (($client->client_einvoicing_active ?? 0) && ! $user_fields_nook) {
@endphp
                            <span class="pull-right cursor-pointer btn btn-xs btn-default alert-{!! $user_toggle !!}"
                                  data-toggle="collapse" data-target=".einvoice-users-check"
                                  onclick="switch_fa_toggle('einvoice_users_check_fa_toggle')"
                            >
                                <i class="fa fa-{!! $nb ? ($me ? 'ban' : 'warning') : 'check-square-o text-success' !!}"></i>
                                <span data-toggle="tooltip" data-placement="bottom" title="{!! '🗸 ' . ($nb_users - $nb) . '/' . $nb_users . ' ' . trans('user' . ($nb_users > 1 ? 's' : '')) !!}">
                                    {!! ($nb ?: $nb_users) . ' ' . trans($ln) !!}                                </span>
                                <i id="einvoice_users_check_fa_toggle" class="fa fa-toggle-{!! $me ? 'on' : 'off' !!} fa-margin"></i>
                            </span>
<?php } ?>
                        </div>
                        <div class="panel-body table-content">

                            <table class="table no-margin">
                                <tr>
                                    <th>e-{{ trans('invoice') . ' ' . trans('version') . ' (' . trans('send') }})</th>
                                    <td>@php
                                        // Handle missing einvoicing fields for pre-1.6.3 databases
                                        $einvoicing_version = $client->client_einvoicing_version ?? '';
                                        echo (($client->client_einvoicing_active ?? 0) && $einvoicing_version) ? get_xml_full_name($einvoicing_version) : trans('none');
                                    @endphp</td>
                                </tr>
                            </table>

@if (($client->client_einvoicing_active ?? 0) && $user_fields_nook)
                            <div class="alert alert-warning small" style="margin: 0px 10px 10px;">
                                <table>
                                    <tr>
                                        <td><i class="fa fa-exclamation-triangle fa-2x"></i>&emsp;</td>
                                        <td>{!! trans('einvoicing_no_creation_hint') !!}</td>
                                    </tr>
                                </table>
                            </div>

                            <table class="table no-margin" id="client_einvoice_checks">
                                <thead class="einvoice-client-checks-lists">
                                    <tr><th>{!! trans('required_fields') !!} ({!! trans('client') !!})</th></tr>
                                </thead>
                                <tbody class="einvoice-client-checks-lists">
                                    <tr><td>
@php
    $reqs = []; // init ! important
    if ($req_einvoicing->clients[$client->client_id]->einvoicing_empty_fields) {
        foreach ($keys as $l => $key) {
            if ($req_einvoicing->clients[$client->client_id]->{$key}) {
                $reqs[] = '<i class="' . $class_checks[$req_einvoicing->clients[$client->client_id]->{$key}] . '"></i>'
                        . anchor(
                            '/clients/form/' . $client->client_id . '#client_' . $key,
                            trans($lang[$l]),
                            $title_tip . ' #' . trans($lang[$l]) . ' (' . mb_trim(trans('field')) . ')"'
                        ); // ! Need add: "
            }
        }
    }
    // Show fields in Errors
@endphp
                                        <span>{!! implode(', ', $reqs) !!}</span>

                                    </td></tr>
                                </tbody>
                            </table>
@else
                            <table class="einvoice-users-check table no-margin collapse{!! $req_einvoicing->users[$_SESSION['user_id']]->einvoicing_empty_fields ? ' in" aria-expanded="true' : '" aria-expanded="false' !!}"
                            >
                                <thead class="einvoice-users-check-lists">
                                    <tr><th colspan="3">{!! trans('required_fields') !!} ({!! trans('user' . ($nb_users > 1 ? 's' : '')) !!})</th></tr>
                                    <tr><th>{!! trans('user') !!}</th><th class="text-nowrap">e-{!! trans('invoice') !!}</th><th>{!! trans('errors') !!}</th></tr>
                                </thead>
@php
    // eInvoicing panel User(s) checks table
    foreach ($req_einvoicing->users as $uid => $user) {
        $ok = ! $user->einvoicing_empty_fields; // or ->show_table (inverse)
        $tx = $ok ? 'success' : ($_SESSION['user_id'] == $uid ? 'danger' : 'warning');
@endphp
                                <tbody class="einvoice-user-check-lists">
                                    <tr class="text-{!! $tx !!}">
                                        <td class="te te-1">
                                            <i class="fa fa-fw fa-user"></i>
                                            <span>{!! anchor('/users/form/' . $uid, $user->user_name) !!}</span>
                                        </td>
                                        <td><i class="{!! $class_checks[$ok ? 0 : 2] !!}"></i>{!! trans($ok ? 'yes' : 'no') !!}</td>
                                        <td>
@php
        $reqs = []; // Re init ! important
        if ($user->einvoicing_empty_fields) {
            $reqs = []; // reuse
            foreach ($keys as $l => $key) {
                if ($user->{$key}) {
                    $reqs[] = '<span class="text-nowrap"><i class="' . $class_checks[$user->{$key}] . '"></i>'
                            . anchor(
                                '/users/form/' . $uid . '#user_' . $key,
                                trans($lang[$l]),
                                // ! Need add: "
                                $title_tip . ' #' . trans($lang[$l]) . ' (' . mb_trim(trans('field')) . ' ' . htmlsc($user->user_name) . ')"'
                            )
                            . '</span>';
                }
            }
        }
        // Show Ok or Errors
        $reqs = $reqs === [] ? trans('no') : implode(', ', $reqs);
@endphp
                                            <span>{!! $reqs !!}</span>
                                        </td>
                                    </tr>
                                </tbody>
<?php } ?>
                            </table>
@endif

                        </div>
                    </div>
                </div>
                <!-- /eInvoicing panel -->
@endif
            </div>

@if ($client->client_surname != '')
            <hr>

            <div class="row">
                <div class="col-xs-12 col-md-6">

                    <div class="panel panel-default">
                        <div class="panel-heading">{!! trans('personal_information') !!}</div>

                        <div class="panel-body table-content">
                            <table class="table no-margin">
                                <tr>
                                    <th>{!! trans('birthdate') !!}</th>
                                    <td>
                                        {!! (!empty($client->client_birthdate) && $client->client_birthdate !== '0000-00-00') 
                                            ? htmlsc(format_date($client->client_birthdate)) 
                                            : '' !!}                                    </td>
                                </tr>
                                <tr>
                                    <th>{!! trans('gender') !!}</th>
                                    <td>{!! format_gender($client->client_gender) !!}</td>
                                </tr>
<?php if (get_setting('sumex') == '1') { ?>
                                <tr>
                                    <th>{!! trans('sumex_ssn') !!}</th>
                                    <td>{{ format_avs($client->client_avs) }}</td>
                                </tr>

                                <tr>
                                    <th>{!! trans('sumex_insurednumber') !!}</th>
                                    <td>{{ $client->client_insurednumber }}</td>
                                </tr>

                                <tr>
                                    <th>{!! trans('sumex_veka') !!}</th>
                                    <td>{{ $client->client_veka }}</td>
                                </tr>
@php
    } // fi sumex

    foreach ($custom_fields as $custom_field) {
        if ($custom_field->custom_field_location == 3) {
            $column = $custom_field->custom_field_label;
            $value  = $mdl_client_custom->form_value('cf_' . $custom_field->custom_field_id);
@endphp
                                <tr>
                                    <th>{{ $column }}</th>
                                    <td>{{ $value }}</td>
                                </tr>
@php
        }
    }
@endphp
                            </table>
                        </div>
                    </div>

                </div>
            </div>
@elseif ($default_custom)
            <hr>

            <div class="row">
                <div class="col-xs-12 col-md-6">
                    <div class="panel panel-default no-margin">

                        <div class="panel-heading">{!! trans('custom_fields') !!}</div>
                        <div class="panel-body table-content">
                            <table class="table no-margin">
@php
    foreach ($custom_fields as $custom_field) {
        if ( ! $custom_field->custom_field_location) { // == 0
            $column = $custom_field->custom_field_label;
            $value  = $mdl_client_custom->form_value('cf_' . $custom_field->custom_field_id);
@endphp
                                <tr>
                                    <th>{{ $column }}</th>
                                    <td>{{ $value }}</td>
                                </tr>
@php
        }
    }
@endphp
                            </table>
                        </div>

                    </div>
                </div>
            </div>
@endif

            <hr>

            <div class="row">
                <div class="col-xs-12 col-md-6">

                    <div class="panel panel-default no-margin">
                        <div class="panel-heading">
                            {!! trans('notes') !!}                        </div>
                        <div class="panel-body">
                            <div id="notes_list">
                                {!! $partial_notes !!}                            </div>
                            <div class="input-group">
                                <textarea id="client_note" class="form-control" rows="2" style="resize:none"></textarea>
                                <span id="save_client_note" class="input-group-addon btn btn-default">
                                    {!! trans('add_note') !!}                                </span>
                            </div>
                        </div>
                    </div>

                </div>
            </div>

        </div>
@php
foreach (explode(' ', 'quote invoice payment') as $what) {
    $table = $what . '_table'; // dynamic var name
@endphp
        <div id="client-{!! $what !!}s" class="tab-pane table-content{!! $activeTab == $what . 's' ? ' active' : '' !!}">
            <div class="container-fluid">
                <div class="pull-right" style="margin:.5rem 0 -1.5rem 0">
                    {!! pager(site_url('clients/view/' . $client->client_id . '/' . $what . 's'), ${'mdl_' . $what . 's'}) !!}                </div>
            </div>
            {!! ${$table} !!}        </div>
<?php } ?>
    </div>
</div>

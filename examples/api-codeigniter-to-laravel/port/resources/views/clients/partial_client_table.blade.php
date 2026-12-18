<div class="table-responsive">
    <table class="table table-hover table-striped">
        <thead>
        <tr>
            <th>{!! trans('active') !!}</th>
            <th>{!! trans('client_name') !!}</th>
            <th>{!! trans('email_address') !!}</th>
@if ($einvoicing)
            <th>{!! ' e-' . trans('invoicing') . ' ' . ucfirst(trans('version')) !!}</th>
            <th>{!! ' e-' . trans('invoicing') . ' ' . trans('active') !!}</th>
@endif
            <th>{!! trans('phone_number') !!}</th>
            <th class="amount last">{!! trans('balance') !!}</th>
            <th>{!! trans('options') !!}</th>
        </tr>
        </thead>
        <tbody>
@php $class_checks = ['fa fa-lg fa-check-square-o text-success', 'fa fa-lg fa-edit text-warning']; @endphp
@foreach ($records as $client)
            <tr>
                <td>
                    {!! ($client->client_active) ? '<span class="label active">' . trans('yes') . '</span>' : '<span class="label inactive">' . trans('no') . '</span>' !!}                </td>
                <td>{!! anchor('clients/view/' . $client->client_id, htmlsc(format_client($client))) !!}</td>
                <td>{{ $client->client_email }}</td>
@if ($einvoicing)
                <td>{{ $client->client_einvoicing_version ?? '' }}</td>
                <td>
@if (($client->client_einvoicing_active ?? 0) == 1)
                    <i class="{!! $class_checks[0] !!}"></i>
@elseif (($client->client_einvoicing_version ?? '') != '')
                    <i class="{!! $class_checks[1] !!}"></i>
@endif
                </td>
@endif
                <td>{{ $client->client_phone ? $client->client_phone : ($client->client_mobile ? $client->client_mobile : '') }}</td>
                <td class="amount last">{!! format_currency($client->client_invoice_balance) !!}</td>
                <td>
                    <div class="options btn-group">
                        <a class="btn btn-default btn-sm dropdown-toggle" data-toggle="dropdown" href="#">
                            <i class="fa fa-cog"></i> {!! trans('options') !!}                        </a>
                        <ul class="dropdown-menu">
                            <li>
                                <a href="{!! site_url('clients/view/' . $client->client_id) !!}">
                                    <i class="fa fa-eye fa-margin"></i> {!! trans('view') !!}                                </a>
                            </li>
                            <li>
                                <a href="{!! site_url('clients/form/' . $client->client_id) !!}">
                                    <i class="fa fa-edit fa-margin"></i> {!! trans('edit') !!}                                </a>
                            </li>
                            <li>
                                <a href="#" class="client-create-quote"
                                   data-client-id="{!! $client->client_id !!}">
                                    <i class="fa fa-file fa-margin"></i> {!! trans('create_quote') !!}                                </a>
                            </li>
                            <li>
                                <a href="#" class="client-create-invoice"
                                   data-client-id="{!! $client->client_id !!}">
                                    <i class="fa fa-file-text fa-margin"></i> {!! trans('create_invoice') !!}                                </a>
                            </li>
                            <li>
                                <form action="{!! site_url('clients/delete/' . $client->client_id) !!}"
                                      method="POST">
                                    {!! ci_csrf_field() !!}                                    <button type="submit" class="dropdown-button"
                                            onclick="return confirm('{!! trans('delete_client_warning') !!}');">
                                        <i class="fa fa-trash-o fa-margin"></i> {!! trans('delete') !!}                                    </button>
                                </form>
                            </li>
                        </ul>
                    </div>
                </td>
            </tr>
@endforeach
        </tbody>
    </table>
</div>

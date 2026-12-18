<div class="table-responsive">
    <table class="table table-hover table-striped">

        <thead>
        <tr>
            <th>{!! trans('status') !!}</th>
            <th>{!! trans('quote') !!}</th>
            <th>{!! trans('created') !!}</th>
            <th>{!! trans('due_date') !!}</th>
            <th>{!! trans('client_name') !!}</th>
            <th class="amount last">{!! trans('amount') !!}</th>
            <th>{!! trans('options') !!}</th>
        </tr>
        </thead>

        <tbody>
@php
$quote_idx                    = 1;
            $quote_count      = count($quotes);
            $quote_list_split = $quote_count > 3 ? $quote_count / 2 : 9999;

            foreach ($quotes as $quote) {
                // Convert the dropdown menu to a dropup if quote is after the invoice split
                $dropup = $quote_idx > $quote_list_split;
                @endphp
            <tr>
                <td>
                    <span class="label {!! $quote_statuses[$quote->quote_status_id]['class'] !!}">
                        {!! $quote_statuses[$quote->quote_status_id]['label'] !!}                    </span>
                </td>
                <td>
                    <a href="{!! site_url('quotes/view/' . $quote->quote_id) !!}"
                       title="{!! trans('edit') !!}">
                        {!! $quote->quote_number ? htmlsc($quote->quote_number) : $quote->quote_id !!}                    </a>
                </td>
                <td>
                    {!! date_from_mysql($quote->quote_date_created) !!}                </td>
                <td>
                    {!! date_from_mysql($quote->quote_date_expires) !!}                </td>
                <td>
                    <a href="{!! site_url('clients/view/' . $quote->client_id) !!}"
                       title="{!! trans('view_client') !!}">
                        {{ format_client($quote) }}                    </a>
                </td>
                <td class="amount last">
                    {!! format_currency($quote->quote_total) !!}                </td>
                <td>
                    <div class="options btn-group{!! $dropup ? ' dropup' : '' !!}">
                        <a class="btn btn-sm btn-default dropdown-toggle" data-toggle="dropdown"
                           href="#">
                            <i class="fa fa-cog"></i> {!! trans('options') !!}                        </a>
                        <ul class="dropdown-menu">
                            <li>
                                <a href="{!! site_url('quotes/view/' . $quote->quote_id) !!}">
                                    <i class="fa fa-edit fa-margin"></i> {!! trans('edit') !!}                                </a>
                            </li>
                            <li>
                                <a href="{!! site_url('quotes/generate_pdf/' . $quote->quote_id) . '?' . _csrf_query() !!}"
                                   target="_blank">
                                    <i class="fa fa-print fa-margin"></i> {!! trans('download_pdf') !!}                                </a>
                            </li>
                            <li>
                                <a href="{!! site_url('mailer/quote/' . $quote->quote_id) !!}">
                                    <i class="fa fa-send fa-margin"></i> {!! trans('send_email') !!}                                </a>
                            </li>
                            <li>
                                <form action="{!! site_url('quotes/delete/' . $quote->quote_id) !!}"
                                      method="POST">
                                    {!! ci_csrf_field() !!}                                    <button type="submit" class="dropdown-button"
                                            onclick="return confirm('{!! trans('delete_quote_warning') !!}');">
                                        <i class="fa fa-trash-o fa-margin"></i> {!! trans('delete') !!}                                    </button>
                                </form>
                            </li>
                        </ul>
                    </div>
                </td>
            </tr>
@php
                    $quote_idx++;
            } // End foreach
            @endphp
        </tbody>

    </table>
</div>

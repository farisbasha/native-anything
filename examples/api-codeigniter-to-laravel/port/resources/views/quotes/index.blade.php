<div id="headerbar">

    <h1 class="headerbar-title">{!! trans('quotes') !!}</h1>

    <div class="headerbar-item pull-right">
        <button type="button" class="btn btn-default btn-sm submenu-toggle hidden-lg"
                data-toggle="collapse" data-target="#ip-submenu-collapse">
            <i class="fa fa-bars"></i> {!! trans('submenu') !!}        </button>
        <a class="create-quote btn btn-sm btn-primary" href="#">
            <i class="fa fa-plus"></i> {!! trans('new') !!}        </a>
    </div>

    <div class="headerbar-item pull-right visible-lg">
        {!! pager(site_url('quotes/status/' . uri_segment(3)), $mdl_quotes) !!}    </div>

    <div class="headerbar-item pull-right visible-lg">
        <div class="btn-group btn-group-sm index-options">
            <a href="{!! site_url('quotes/status/all') !!}"
               class="btn {!! $status == 'all' ? 'btn-primary' : 'btn-default' !!}">
                {!! trans('all') !!}            </a>
            <a href="{!! site_url('quotes/status/draft') !!}"
               class="btn {!! $status == 'draft' ? 'btn-primary' : 'btn-default' !!}">
                {!! trans('draft') !!}            </a>
            <a href="{!! site_url('quotes/status/sent') !!}"
               class="btn {!! $status == 'sent' ? 'btn-primary' : 'btn-default' !!}">
                {!! trans('sent') !!}            </a>
            <a href="{!! site_url('quotes/status/viewed') !!}"
               class="btn {!! $status == 'viewed' ? 'btn-primary' : 'btn-default' !!}">
                {!! trans('viewed') !!}            </a>
            <a href="{!! site_url('quotes/status/approved') !!}"
               class="btn {!! $status == 'approved' ? 'btn-primary' : 'btn-default' !!}">
                {!! trans('approved') !!}            </a>
            <a href="{!! site_url('quotes/status/rejected') !!}"
               class="btn {!! $status == 'rejected' ? 'btn-primary' : 'btn-default' !!}">
                {!! trans('rejected') !!}            </a>
            <a href="{!! site_url('quotes/status/canceled') !!}"
               class="btn {!! $status == 'canceled' ? 'btn-primary' : 'btn-default' !!}">
                {!! trans('canceled') !!}            </a>
        </div>
    </div>

</div>

<div id="submenu">
    <div class="collapse clearfix" id="ip-submenu-collapse">

        <div class="submenu-row">
            {!! pager(site_url('quotes/status/' . uri_segment(3)), $mdl_quotes) !!}        </div>

        <div class="submenu-row">
            <div class="btn-group btn-group-sm index-options">
                <a href="{!! site_url('quotes/status/all') !!}"
                   class="btn {!! $status == 'all' ? 'btn-primary' : 'btn-default' !!}">
                    {!! trans('all') !!}                </a>
                <a href="{!! site_url('quotes/status/draft') !!}"
                   class="btn {!! $status == 'draft' ? 'btn-primary' : 'btn-default' !!}">
                    {!! trans('draft') !!}                </a>
                <a href="{!! site_url('quotes/status/sent') !!}"
                   class="btn {!! $status == 'sent' ? 'btn-primary' : 'btn-default' !!}">
                    {!! trans('sent') !!}                </a>
                <a href="{!! site_url('quotes/status/viewed') !!}"
                   class="btn {!! $status == 'viewed' ? 'btn-primary' : 'btn-default' !!}">
                    {!! trans('viewed') !!}                </a>
                <a href="{!! site_url('quotes/status/approved') !!}"
                   class="btn {!! $status == 'approved' ? 'btn-primary' : 'btn-default' !!}">
                    {!! trans('approved') !!}                </a>
                <a href="{!! site_url('quotes/status/rejected') !!}"
                   class="btn {!! $status == 'rejected' ? 'btn-primary' : 'btn-default' !!}">
                    {!! trans('rejected') !!}                </a>
                <a href="{!! site_url('quotes/status/canceled') !!}"
                   class="btn {!! $status == 'canceled' ? 'btn-primary' : 'btn-default' !!}">
                    {!! trans('canceled') !!}                </a>
            </div>
        </div>

    </div>
</div>

<div id="content" class="table-content">

    <div id="filter_results">
        @include('quotes.partial_quote_table')
    </div>

</div>

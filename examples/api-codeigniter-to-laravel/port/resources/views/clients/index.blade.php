<div id="headerbar">

    <h1 class="headerbar-title">{!! trans('clients') !!}</h1>

    <div class="headerbar-item pull-right">
        <button type="button" class="btn btn-default btn-sm submenu-toggle hidden-lg"
                data-toggle="collapse" data-target="#ip-submenu-collapse">
            <i class="fa fa-bars"></i> {!! trans('submenu') !!}        </button>
        <a class="btn btn-primary btn-sm" href="{!! site_url('clients/form') !!}">
            <i class="fa fa-plus"></i> {!! trans('new') !!}        </a>
    </div>

    <div class="headerbar-item pull-right visible-lg">
        {!! pager(site_url('clients/status/' . uri_segment(3)), $mdl_clients) !!}    </div>

    <div class="headerbar-item pull-right visible-lg">
        <div class="btn-group btn-group-sm index-options">
            <a href="{!! site_url('clients/status/active') !!}"
               class="btn {!! uri_segment(3) == 'active' || ! uri_segment(3) ? 'btn-primary' : 'btn-default' !!}">
                {!! trans('active') !!}            </a>
            <a href="{!! site_url('clients/status/inactive') !!}"
               class="btn  {!! uri_segment(3) == 'inactive' ? 'btn-primary' : 'btn-default' !!}">
                {!! trans('inactive') !!}            </a>
            <a href="{!! site_url('clients/status/all') !!}"
               class="btn  {!! uri_segment(3) == 'all' ? 'btn-primary' : 'btn-default' !!}">
                {!! trans('all') !!}            </a>
        </div>
    </div>

</div>

<div id="submenu">
    <div class="collapse clearfix" id="ip-submenu-collapse">

        <div class="submenu-row">
            {!! pager(site_url('clients/status/' . uri_segment(3)), $mdl_clients) !!}        </div>

        <div class="submenu-row">
            <div class="btn-group btn-group-sm index-options">
                <a href="{!! site_url('clients/status/active') !!}"
                   class="btn {!! uri_segment(3) == 'active' || ! uri_segment(3) ? 'btn-primary' : 'btn-default' !!}">
                    {!! trans('active') !!}                </a>
                <a href="{!! site_url('clients/status/inactive') !!}"
                   class="btn  {!! uri_segment(3) == 'inactive' ? 'btn-primary' : 'btn-default' !!}">
                    {!! trans('inactive') !!}                </a>
                <a href="{!! site_url('clients/status/all') !!}"
                   class="btn  {!! uri_segment(3) == 'all' ? 'btn-primary' : 'btn-default' !!}">
                    {!! trans('all') !!}                </a>
            </div>
        </div>

    </div>
</div>

<div id="content" class="table-content">

    @include('layout.alerts')

    <div id="filter_results">
        @include('clients.partial_client_table')
    </div>

</div>

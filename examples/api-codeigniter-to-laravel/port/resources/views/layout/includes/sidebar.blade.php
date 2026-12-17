<div class="sidebar hidden-xs">
    <ul>
        <li>
            <a href="{!! site_url('clients/index') !!}" title="{!! trans('clients') !!}"
               class="tip" data-placement="right">
                <i class="fa fa-users"></i>
            </a>
        </li>
        <li>
            <a href="{!! site_url('quotes/index') !!}" title="{!! trans('quotes') !!}"
               class="tip" data-placement="right">
                <i class="fa fa-file"></i>
            </a>
        </li>
        <li>
            <a href="{!! site_url('invoices/index') !!}" title="{!! trans('invoices') !!}"
               class="tip" data-placement="right">
                <i class="fa fa-file-text"></i>
            </a>
        </li>
        <li>
            <a href="{!! site_url('payments/index') !!}" title="{!! trans('payments') !!}"
               class="tip" data-placement="right">
                <i class="fa fa-money"></i>
            </a>
        </li>
        <li>
            <a href="{!! site_url('products/index') !!}" title="{!! trans('products') !!}"
               class="tip" data-placement="right">
                <i class="fa fa-database"></i>
            </a>
        </li>
        @if (get_setting('projects_enabled') == 1)
            <li>
                <a href="{!! site_url('tasks/index') !!}" title="{!! trans('tasks') !!}"
                   class="tip" data-placement="right">
                    <i class="fa fa-check-square-o"></i>
                </a>
            </li>
        @endif
        <li>
            <a href="{!! site_url('settings') !!}" title="{!! trans('system_settings') !!}"
               class="tip" data-placement="right">
                <i class="fa fa-cogs"></i>
            </a>
        </li>
    </ul>
</div>

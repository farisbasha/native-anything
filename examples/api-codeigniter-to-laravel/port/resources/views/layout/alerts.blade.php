@php($alert_class = 'alert'.(isset($without_margin) ? ' no-margin' : ''))
@if (validation_errors())
{!! validation_errors('<div class="'.$alert_class.' alert-danger">', '</div>') !!}@endif
@foreach (['success' => ['success', 'info-circle'], 'info' => ['info', 'info-circle'], 'warning' => ['warning', 'exclamation-circle'], 'error' => ['danger', 'warning']] as $type => [$class, $icon])
@if (ci_session()->flashdata('alert_'.$type))
<div class="{!! $alert_class !!} alert-{!! $class !!} alert-dismissible" role="alert">
            <button type="button" class="close" data-dismiss="alert" aria-label="Close"><span aria-hidden="true">&times;</span></button>
            <i class="fa fa-fw fa-lg fa-{!! $icon !!}"></i><span>{!! ci_session()->flashdata('alert_'.$type) !!}</span></div>
@endif
@endforeach

<div class="panel panel-default no-margin">

    <div class="panel-heading">{!! trans('attachments') !!}</div>

    <div class="panel-body clearfix">
        <!-- The fileinput-button span is used to style the file input field as button -->
        <button type="button" class="btn btn-sm btn-default fileinput-button{!! $read_only ? ' hide" readonly="readonly' : '' !!}">
            <i class="fa fa-plus"></i> {!! trans('add_files') !!}        </button>
@if (! $read_only)
        <button type="button" class="btn btn-sm btn-danger removeAllFiles-button pull-right hidden">
            <i class="fa fa-trash-o"></i> {!! trans('delete_attachments') !!}        </button>
@endif
        <!-- dropzone -->
        <div class="row">
            <div id="actions" class="col-xs-12">
                <div class="col-xs-12 col-md-6 col-lg-7"></div>
                <div class="col-xs-12 col-md-6 col-lg-5">
                    <!-- The global file processing state -->
                    <div class="fileupload-process">
                        <div id="total-progress" class="progress progress-striped active"
                             role="progressbar"
                             aria-valuemin="0" aria-valuemax="100" aria-valuenow="0">
                            <div class="progress-bar progress-bar-success" style="width:0%;"
                                 data-dz-uploadprogress>
                            </div>
                        </div>
                    </div>
                </div>

                <div id="previews" class="table table-condensed files no-margin">
                    <div id="template" class="row file-row">
                        <!-- This is used as the file preview template -->
                        <div class="col-xs-3 col-md-4">
                            <span class="preview pull-left"><img data-dz-thumbnail/></span>
                        </div>
                        <div class="col-xs-5 col-md-4">
                            <p class="size pull-left" data-dz-size></p>
                            <div class="progress progress-striped active pull-right" role="progressbar"
                                 aria-valuemin="0"
                                 aria-valuemax="100" aria-valuenow="0">
                                <div class="progress-bar progress-bar-success" style="width:0%"
                                     data-dz-uploadprogress>
                                </div>
                            </div>
                        </div>
                        <div class="col-xs-4 col-md-4">
                            <div class="pull-right btn-group">
                                <button data-dz-download class="btn btn-sm btn-primary">
                                    <i class="fa fa-download"></i>
                                    <span>{!! trans('download') !!}</span>
                                </button>
@if (! $read_only)
                                <button data-dz-remove class="btn btn-sm btn-danger delete">
                                    <i class="fa fa-trash-o"></i>
                                    <span>{!! trans('delete') !!}</span>
                                </button>
@endif
                            </div>
                        </div>
                        <div class="col-xs-12 col-md-8">
                            <p class="name pull-left" data-dz-name></p>
                            <strong class="error text-danger pull-right" data-dz-errormessage></strong>
                        </div>

                    </div>
                </div>
            </div>
        </div>
        <!-- stop dropzone -->

    </div>
</div>



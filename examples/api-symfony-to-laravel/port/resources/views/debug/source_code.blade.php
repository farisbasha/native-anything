<div class="section source-code">
    <p>
        {!! t('help.show_code') !!}
    </p>

    <button type="button" class="btn btn-secondary py-3 btn-lg btn-block" data-bs-toggle="modal" data-bs-target="#sourceCodeModal">
        {!! icon('tabler:code') !!} {{ t('action.show_code') }}
    </button>

    <div class="modal fade" id="sourceCodeModal" tabindex="-1">
        <div class="modal-dialog modal-xl">
            <div class="modal-content">
                <div class="modal-header">
                    <h5 class="modal-title">{!! icon('tabler:code') !!} {{ t('title.source_code') }}</h5>
                    <button type="button" class="btn-close" data-bs-dismiss="modal" aria-label="{{ t('action.close') }}"></button>
                </div>

                <div class="modal-body">
                    <ul class="nav nav-tabs" id="myTab" role="tablist">
                        <li class="nav-item" role="presentation">
                            <button class="nav-link active" id="controller-tab" data-bs-toggle="tab" data-bs-target="#controller-code" type="button" role="tab" aria-controls="controller-code" aria-selected="true">{{ t('title.controller_code') }}</button>
                        </li>
                        <li class="nav-item" role="presentation">
                            <button class="nav-link" id="template-tab" data-bs-toggle="tab" data-bs-target="#template-code" type="button" role="tab" aria-controls="template-code" aria-selected="false">{{ t('title.twig_template_code') }}</button>
                        </li>
                    </ul>

                    <div class="tab-content" id="myTabContent">
                        <div class="tab-pane show active" id="controller-code" role="tabpanel" aria-labelledby="controller-tab" tabindex="0">
                            @if ($controller)
                                <p class="file-link">{!! $controller['link'] !!}</p>
                                <pre><code class="php">{{ $controller['source_code'] }}</code></pre>
                            @else
                                <pre><code>{{ t('not_available') }}</code></pre>
                            @endif
                        </div>

                        <div class="tab-pane" id="template-code" role="tabpanel" aria-labelledby="template-tab" tabindex="0">
                            <p class="file-link">{!! $template['link'] !!}</p>
                            <pre><code class="twig">{{ $template['source_code'] }}</code></pre>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    </div>
</div>

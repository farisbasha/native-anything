
<form name="comment" method="post" action="{{ path('comment_new', ['postSlug' => $post->slug]) }}">
    
    <fieldset>
        <legend>
            {!! icon('tabler:message') !!} {{ t('title.add_comment') }}
        </legend>

                {!! \App\Forms\Bootstrap5::formErrors($form) !!}

        <div class="form-group {{ $form->f('content')->errors ? 'has-error' : '' }}">
            {!! \App\Forms\Bootstrap5::label($form->f('content'), 'label.content', 'sr-only') !!}

                        {!! \App\Forms\Bootstrap5::errors($form->f('content')) !!}

            {!! \App\Forms\Bootstrap5::widget($form->f('content'), [], ['rows' => '10']) !!}
            {!! \App\Forms\Bootstrap5::help($form->f('content')) !!}
        </div>

        <div class="form-group">
            <button class="btn btn-primary float-right" type="submit">
                {!! icon('tabler:send') !!} {{ t('action.publish_comment') }}
            </button>
        </div>
    </fieldset>
{!! $form->token() !!}</form>

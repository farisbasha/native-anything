<div class="modal fade" id="confirmationModal" tabindex="-1">
    <div class="modal-dialog">
        <div class="modal-content">
            <div class="modal-body">
                <h4>{{ t('delete_post_modal.title') }}</h4>
                <p>{{ t('delete_post_modal.body') }}</p>
            </div>
            <div class="modal-footer">
                <button type="button" class="btn btn-secondary" id="btnNo" data-bs-dismiss="modal">
                    {!! icon('tabler:ban') !!} {{ t('label.cancel') }}
                </button>
                <button type="button" class="btn btn-danger" id="btnYes" data-bs-dismiss="modal">
                    {!! icon('tabler:trash') !!} {{ t('label.delete_post') }}
                </button>
            </div>
        </div>
    </div>
</div>

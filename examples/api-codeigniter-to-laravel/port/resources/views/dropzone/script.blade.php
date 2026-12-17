<script>
const
site_url        = '{!! $site_url !!}',
client_id       = '/{!! $client_id !!}',
url_key         = '/{!! $url_key !!}',
url_get_file    = site_url + 'get_file'    + url_key,
url_show_file   = site_url + 'show_files'  + url_key,
url_delete_file = site_url + 'delete_file' + url_key,
url_upload_file = site_url + 'upload_file' + client_id + url_key,
acceptedExts    = '.{!! implode(',.', $content_types) !!}'; // allowed .ext1,.ext2,.ext3, ...

    function getIcon(fullname) {
        var fileFormat = fullname.match(/\.([A-z0-9]{1,5})$/);
        if (fileFormat) {
            fileFormat = fileFormat[1].toLowerCase();
        }
        else {
            fileFormat = '';
        }

        var fileIcon = 'default';

        switch (fileFormat) {
            case 'pdf':
                fileIcon = 'file-pdf';
                break;

            case 'mp3':
            case 'wav':
            case 'oga':
            case 'ogg':
                fileIcon = 'file-audio';
                break;

            case 'doc':
            case 'docx':
            case 'odt':
                fileIcon = 'file-document';
                break;

            case 'xls':
            case 'xlsx':
            case 'ods':
                fileIcon = 'file-spreadsheet';
                break;

            case 'ppt':
            case 'pptx':
            case 'odp':
                fileIcon = 'file-presentation';
                break;
        }
        return '{!! base_url('assets/core/img/file-icons/') !!}' + fileIcon + '.svg';
    }

    // Clean filename (same of sanitize_file_name in Upload.php)
    function sanitizeName(filename) {
        return filename.trim().replace(/[^\p{L}\p{N}\s\-_'’.]/gu, '').replaceAll('..', '');
    }

    const is_guest = {!! $guest !!};
    const removeAllFilesButton = document.querySelector('.removeAllFiles-button');
    // Get the template HTML and remove it from the document
    var previewNode = document.querySelector('#template');
    previewNode.id = '';
    var previewTemplate = previewNode.parentNode.innerHTML;
    previewNode.parentNode.removeChild(previewNode);

    var myDropzone = new Dropzone(document.body, { // Make the whole body a dropzone
        url: url_upload_file,
        thumbnailWidth: 80,
        thumbnailHeight: 80,
        parallelUploads: 20,
        uploadMultiple: false,
        dictFileTooBig: `{!! trans('upload_dz_invalid_file_size') !!}`,
        dictFileSizeUnits: {{!! trans('upload_dz_size_units') !!}},
        dictRemoveFileConfirmation: `{!! trans('delete_attachment_warning') !!}`,
        dictInvalidFileType: `{!! trans('upload_dz_invalid_file_type') !!}`,
        acceptedFiles: acceptedExts, // allowed .ext1,.ext2,.ext3, ...
        previewTemplate: previewTemplate,
        autoQueue: true, // Make sure the files aren't queued until manually added
        previewsContainer: '#previews', // Define the container to display the previews
        clickable: '.fileinput-button', // Define the element that should be used as click trigger to select files.
        init: function () {
            thisDropzone = this;
            $.getJSON(url_show_file,
                function (data) {
                    $.each(data, function (index, val) {
                        displayExistingFile(val);
                    });
                    thisDropzone.files.length && ! is_guest && removeAllFilesButtonShow(true);
                }
            );
        },
    });
    // Uploading process complete
    myDropzone.on('complete', function (file) {
        if(file.xhr) {
            // Check if logged out (303) redirected to sessions/login. .
            if(file.xhr.responseURL.match(/sessions\/login/) !== null) {
                this.emit('error', file, `{!! trans('upload_dz_disconnected') !!}`);
            }
            // Update csrf_token_value by response header from the completed request
            const csrf_value = file.xhr.getResponseHeader('X-' + csrf_token_name); // header names are case-insensitive
            csrf_token_value = csrf_value ? csrf_value : csrf_token_value;
        }
    });

    // Uploading process error
    myDropzone.on('error', function (file, message) {
        {!! (ip_env_bool('ENABLE_DEBUG') ? 'console.log("dropzone error", file, message, this);' : '') . PHP_EOL !!}        alert(file.name + "\n\n" + message + (file.accepted ? '' : "\n\n(📎👌: " + this.options.acceptedFiles.replace(/\./g, ' ').trim() + ')'));
        file.previewElement.remove();
        // Remove last in list. (Important to determine delete attachements button show or not)
        this.files.pop();
    });

    // Update the name to reflect same after sanitized by php, set download button & thumbnail (temporary or not)
    myDropzone.on('addedfile', function (file) {
        changeTextName(file);
        createDownloadButton(file);
        this.emit('thumbnail', file, getIcon(file.name));
    });

    // Update the total progress bar
    myDropzone.on('totaluploadprogress', function (progress) {
        document.querySelector('#total-progress .progress-bar').style.width = progress + '%';
    });

@if ($acceptedExts !== false)
    // File accepted, start upload
    myDropzone.on('sending', function (file, xhr, formData) {
        // Get new crsf_token for multiple upload on same page
        formData.append(csrf_token_name, csrf_token_value);
        // Show the total progress bar
        document.querySelector('#total-progress').style.opacity = '1';
    });

    // Hide & reset the total progress bar when nothing's uploading anymore
    myDropzone.on('queuecomplete', function () {
        document.querySelector('#total-progress').style.opacity = '0';
        // Reset after hidden
        window.setTimeout(function(){document.querySelector('#total-progress .progress-bar').style.width = '0%';}, 300);
        // Show delete_attachements button if have a file
        this.files.length && removeAllFilesButtonShow(true);
    });

    myDropzone.on('removedfile', function (file) {
        // Disable delete attachments button
        removeAllFilesButton.disabled = true;
        var val = file; // Make global: Need in function if response status 410 (undeletable file)
        $.post({
            url: url_delete_file,
            data: {
                name: encodeURIComponent(sanitizeName(file.name))
            },
            statusCode: {
                // upload_error_file_delete
                410: function (response) {
                    alert(sanitizeName(val.name) + "\n\n" + response.responseText );
                    displayExistingFile(val);
                }
            }
        })
        .done(function (response) {
            // Unreachable redirect (Status 303). If html (have doctype) maybe logged out.
            if (response.match(/DOCTYPE/i) !== null) {
                alert(sanitizeName(val.name) + "\n\n" + `{!! trans('upload_dz_disconnected') !!}`);
                displayExistingFile(val);
                return;
            }
            // All it's ok, enable delete attachments button
            removeAllFilesButton.disabled = false;
        })
        .always(function (response) {
            myDropzone.files.length || removeAllFilesButtonShow(false);
            // Reset the total progress bar (the remove process set to 100%)
            document.querySelector('#total-progress .progress-bar').style.width = '0%';
        });
    });

    removeAllFilesButton.addEventListener('click', function (e) {
        e.preventDefault();
        e.stopPropagation();
        confirm(`{!! trans('delete_attachments_warning') !!}`) && myDropzone.removeAllFiles();
    });
    function removeAllFilesButtonShow(show) {
        if(show) removeAllFilesButton.classList.remove('hidden');
        else removeAllFilesButton.classList.add('hidden');
    }

@endif

    function displayExistingFile(val) {
        var name = sanitizeName(val.name);
        var imageUrl = ! name.match(/\.(avif|gif|jpe?g|png|svg|webp)$/i)
            ? getIcon(name)
            : url_get_file + '_'  + encodeURIComponent(name);

        var mockFile = {
            size: val.size,
            name: name,
            imageUrl: url_get_file + '_' + encodeURIComponent(name)
        };

        // mockFile needs to have these attributes { name: 'name', size: 12345, imageUrl: '' }
        myDropzone.displayExistingFile(
            mockFile,
            imageUrl,
            null, // callback
            null, // crossOrigin
            false // resizeThumbnail
        );
        myDropzone.files.push(mockFile); // Important (Need for delete attachements)
        myDropzone.emit('success', mockFile); // Hide progress
    }

    // Update the name to reflect same after sanitized by php
    function changeTextName(file) {
        for (var node of file.previewElement.querySelectorAll('[data-dz-name]')) {
            node.textContent = sanitizeName(file.name);
        }
    }

    // Set download button
    function createDownloadButton(file) {
        for (var node of file.previewElement.querySelectorAll('[data-dz-download]')) {
            node.addEventListener('click',
                function (e) {
                    e.preventDefault();
                    e.stopPropagation();
                    location.href = url_get_file + '_' + encodeURIComponent(sanitizeName(file.name));
                    return false;
                }
            );
        }
    }
</script>


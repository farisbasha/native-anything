# Mappings and their evidence

Written before the port of the first sample ([PREREG](../proof/PREREG.md)) from the jQuery, DataTables and Bootstrap documentation
and the pinned sample. Rows marked *docs only* are not used by the sample; the port confirms or corrects the rest, logged in
[PORT-LOG.md](../proof/PORT-LOG.md).

| Mapping | What it covers | Evidence |
|---|---|---|
| [dom-and-events.md](dom-and-events.md) | ready, val, keyup and submit handlers, hidden, appended HTML, delegated and doubled handlers, duplicate ids | Sample source: [dashboard.js](https://github.com/an-apluss/job-listing/blob/fc2b91ef239bc589ccde86f3fb6d8ea33b95a7ad/public/js/dashboard.js), [app.js](https://github.com/an-apluss/job-listing/blob/fc2b91ef239bc589ccde86f3fb6d8ea33b95a7ad/public/js/app.js); upstream: https://api.jquery.com/on/, https://api.jquery.com/fadeIn/ |
| [ajax.md](ajax.md) | $.ajax and its shorthands to fetch | Sample source: [dashboard.js](https://github.com/an-apluss/job-listing/blob/fc2b91ef239bc589ccde86f3fb6d8ea33b95a7ad/public/js/dashboard.js); upstream: [jQuery.ajax()](https://api.jquery.com/jQuery.ajax/) |
| [plugins.md](plugins.md) | How to replace a plugin; the Bootstrap carousel; DataTables, Bootstrap modal, date pickers, validation messages (docs only) | Sample source: [index.js](https://github.com/an-apluss/job-listing/blob/fc2b91ef239bc589ccde86f3fb6d8ea33b95a7ad/public/js/index.js) (carousel); upstream: https://getbootstrap.com/docs/4.0/components/carousel/, https://datatables.net/reference/option/, https://getbootstrap.com/docs/5.0/components/modal/ |

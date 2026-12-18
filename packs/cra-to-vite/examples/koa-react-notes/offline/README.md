# Offline substitution (both sides)

[apply.sh](apply.sh) runs on the built original (`build-original.sh`) and on the built port (`build-port.sh`). The home page of
the application links fifteen badge images from `img.shields.io` (live star and fork counts, with GitHub and X logos). The
capture reads no network, and live counts change between runs, so the badge address in the built JavaScript is pointed at a closed
local port: on both sides the images fail at once and the page shows their alt texts. No source file of either side changes.

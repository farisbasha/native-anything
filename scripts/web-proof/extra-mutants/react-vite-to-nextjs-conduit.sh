#!/usr/bin/env bash
# Defects 10 to 16 of packs/react-vite-to-nextjs/examples/conduit/mutants.sh, kept here because that pack is at the size where `rwa pack check --strict`
# warns (1 MB). Sourced by mutants.sh when EXTRA is set (web-mutants.yml sets it); `mutate` is the function of mutants.sh.
# Written and committed before any run of them (18 December 2026). The mutants.sh flow has the `home-tag` state (tap a popular tag) for the interaction.
mutate banner-weight-lost src/styles.css $'.home-page .banner h1 {\n  font-weight: 700;' $'.home-page .banner h1 {\n  font-weight: 400;'
mutate banner-text-left src/styles.css $'.home-page .banner p {\n  text-align: center;' $'.home-page .banner p {\n  text-align: left;'
mutate sidebar-margin-doubled src/styles.css $'.home-page .sidebar {\n  margin-left: 10px;' $'.home-page .sidebar {\n  margin-left: 20px;'
mutate tag-pill-padding-narrow src/styles.css $'.tag-pill {\n  padding-right: 0.6em;\n  padding-left: 0.6em;' $'.tag-pill {\n  padding-right: 0.3em;\n  padding-left: 0.3em;'
mutate description-truncated src/components/ArticlesPreview/ArticlesPreview.jsx '<p>{article.description}</p>' '<p>{article.description.slice(0, 40)}</p>'
mutate popular-tags-heading-missing src/components/PopularTags/PopularTags.jsx '<h6>Popular Tags</h6>' ''
mutate tag-click-ignored src/components/PopularTags/TagButton.jsx 'key={name} onClick={handleClick}>' 'key={name} onClick={() => {}}>'

<?php
/**
 * Content export for a move off WordPress (pack wordpress-to-nextjs, snippets/wp-export.php).
 *
 * Run once against the live site, with WP-CLI:   wp eval-file wp-export.php <out.json>
 * Writes everything the new application needs to answer every old address without WordPress: settings, posts and pages with
 * their content as WordPress renders it, terms, authors, comments, menus, widgets, attachments with their sizes and alt text,
 * and the stylesheets the theme loads. Copy wp-content/uploads next to it. Reads only; changes nothing on the site.
 *
 * MIT. Part of rewrite-anything (https://github.com/farisbasha/rewrite-anything). Our own code: it reads the site through
 * WordPress's public functions and copies nothing from WordPress or a theme.
 */

if ( ! defined( 'ABSPATH' ) ) {
	exit( 1 );
}
$rwa_out = isset( $args[0] ) ? $args[0] : 'content.json';
// Run a second time with the word feeds after the file, on the file the first run wrote: WordPress renders a feed in its own request, and some blocks
// count their instances per request (the Navigation block labels a second one "Navigation 2"), so feeds get a fresh process.
$rwa_feeds_pass = in_array( 'feeds', $args, true );

/** A rendered string with the site address replaced by a placeholder, so the new application can live at any address. */
function rwa_rel( $s ) {
	if ( ! is_string( $s ) ) {
		return $s;
	}
	return str_replace( untrailingslashit( home_url() ), '{{origin}}', $s );
}

/** The path of a URL of this site (e.g. /2013/01/11/markup-html-tags-and-formatting/). */
function rwa_path( $url ) {
	$p = wp_parse_url( $url );
	return ( isset( $p['path'] ) ? $p['path'] : '/' ) . ( isset( $p['query'] ) ? '?' . $p['query'] : '' );
}

/**
 * Sets what WordPress sets for a request to the post's own address: the request URI (blocks build links from it, such as the
 * Query Loop's page links) and the date globals of a dated permalink (the Calendar block shows that month).
 */
function rwa_as_request( $post ) {
	global $year, $monthnum, $day;
	$_SERVER['REQUEST_URI'] = rwa_path( get_permalink( $post ) );
	$_SERVER['HTTP_HOST']   = (string) wp_parse_url( home_url(), PHP_URL_HOST ) . ( wp_parse_url( home_url(), PHP_URL_PORT ) ? ':' . wp_parse_url( home_url(), PHP_URL_PORT ) : '' );
	$year                   = (int) mysql2date( 'Y', $post->post_date ); // phpcs:ignore WordPress.WP.GlobalVariablesOverride
	$monthnum               = (int) mysql2date( 'n', $post->post_date ); // phpcs:ignore WordPress.WP.GlobalVariablesOverride
	$day                    = (int) mysql2date( 'j', $post->post_date ); // phpcs:ignore WordPress.WP.GlobalVariablesOverride
}

/** Renders the content of one post the way the single view does: inside the loop, the post set up as the queried object. */
function rwa_render_content( $post ) {
	rwa_as_request( $post );
	// a fresh store per post, so each post gets only its own layout rules
	if ( class_exists( 'WP_Style_Engine_CSS_Rules_Store' ) ) {
		WP_Style_Engine_CSS_Rules_Store::remove_all_stores();
	}
	global $wp_query, $wp_the_query, $pages, $page, $numpages, $multipage, $more;
	$q = new WP_Query(
		array(
			'p'           => $post->ID,
			'post_type'   => $post->post_type,
			'post_status' => $post->post_status,
		)
	);
	$wp_query     = $q; // phpcs:ignore WordPress.WP.GlobalVariablesOverride
	$wp_the_query = $q; // phpcs:ignore WordPress.WP.GlobalVariablesOverride
	$parts        = array();
	while ( $q->have_posts() ) {
		$q->the_post();
		// the document title of the single view, as wp_get_document_title() writes it (it texturizes the joined title)
		$GLOBALS['rwa_doc_title'][ $post->ID ] = wp_get_document_title();
		$more = 1; // phpcs:ignore WordPress.WP.GlobalVariablesOverride
		$n    = max( 1, (int) $numpages );
		for ( $i = 1; $i <= $n; $i++ ) {
			$page = $i; // phpcs:ignore WordPress.WP.GlobalVariablesOverride
			ob_start();
			the_content();
			$parts[] = rwa_rel( ob_get_clean() );
			// the layout rules WordPress generated for this page's blocks (wp-container-* classes), printed in its <head>
			$GLOBALS['rwa_block_css'][ $post->ID ] = wp_style_engine_get_stylesheet_from_context( 'block-supports', array( 'prettify' => false ) );
		}
	}
	wp_reset_postdata();
	return $parts;
}

/** The content as an index or archive shows it: cut at <!--more--> (first page only), with the theme's "Continue reading" link. */
function rwa_render_teaser( $post ) {
	global $wp_query, $wp_the_query, $more;
	$q            = new WP_Query( array( 'p' => $post->ID, 'post_type' => $post->post_type, 'post_status' => $post->post_status ) );
	$wp_query     = $q; // phpcs:ignore WordPress.WP.GlobalVariablesOverride
	$wp_the_query = $q; // phpcs:ignore WordPress.WP.GlobalVariablesOverride
	$out          = '';
	while ( $q->have_posts() ) {
		$q->the_post();
		$more = 0; // phpcs:ignore WordPress.WP.GlobalVariablesOverride
		$q->is_single   = false;
		$q->is_singular = false;
		$q->is_home     = true;
		ob_start();
		the_content();
		$out = rwa_rel( ob_get_clean() );
	}
	wp_reset_postdata();
	return $out;
}

/**
 * The first instances of the blocks a listing may show instead of the excerpt (a theme's per-format excerpt), each run through
 * the_content as WordPress does: key "<block name>:<count>", a name ending in * matches by prefix. Core functions only.
 */
function rwa_first_blocks( $post ) {
	$out = array();
	foreach ( array( 'core/gallery:1', 'core/image:1', 'core/paragraph:1', 'core/paragraph:2', 'core/quote:1', 'core/pullquote:1', 'core/audio:1', 'core/video:1', 'core/embed:1', 'core-embed/*:1' ) as $key ) {
		list( $name, $n ) = explode( ':', $key );
		$html  = '';
		$count = 0;
		foreach ( parse_blocks( $post->post_content ) as $block ) {
			if ( empty( $block['blockName'] ) ) {
				continue;
			}
			$match = '*' === substr( $name, -1 ) ? 0 === strpos( $block['blockName'], rtrim( $name, '*' ) ) : $name === $block['blockName'];
			if ( $match ) {
				$html .= render_block( $block );
				if ( ++$count >= (int) $n ) {
					break;
				}
			}
		}
		if ( '' !== $html ) {
			$GLOBALS['post'] = $post; // phpcs:ignore WordPress.WP.GlobalVariablesOverride
			setup_postdata( $post );
			$out[ $key ] = rwa_rel( apply_filters( 'the_content', $html ) );
			wp_reset_postdata();
		}
	}
	return $out;
}

/** What the RSS 2 feed shows for a post: content:encoded (the_content_feed) and description (the_excerpt_rss). */
/**
 * Blocks that write what the request is (an archive's title, a term's description): rendered alone, a post is a single
 * view and they write nothing. In a feed text they leave a marker with their attributes, for the new application to fill
 * in per feed: <!--rwa:core/query-title {"type":"archive"}-->.
 */
function rwa_request_block_marker( $content, $block ) {
	return '<!--rwa:' . $block['blockName'] . ' ' . wp_json_encode( (object) $block['attrs'] ) . '-->';
}

function rwa_render_feed( $post ) {
	global $wp_query, $more;
	add_filter( 'render_block_core/query-title', 'rwa_request_block_marker', 99, 2 );
	add_filter( 'render_block_core/term-description', 'rwa_request_block_marker', 99, 2 );
	$q        = new WP_Query( array( 'p' => $post->ID, 'post_type' => $post->post_type, 'post_status' => $post->post_status ) );
	$wp_query = $q; // phpcs:ignore WordPress.WP.GlobalVariablesOverride
	$q->is_feed = true;
	$out      = array();
	while ( $q->have_posts() ) {
		$q->the_post();
		$more = 1; // phpcs:ignore WordPress.WP.GlobalVariablesOverride
		// the order of feed-rss2.php: the description (the excerpt) first, then the content
		ob_start();
		the_excerpt_rss();
		$out['description'] = rwa_rel( ob_get_clean() );
		$out['content']     = rwa_rel( get_the_content_feed( 'rss2' ) );
		ob_start();
		the_category_rss( 'rss2' );
		$out['categories'] = ob_get_clean();
	}
	wp_reset_postdata();
	remove_filter( 'render_block_core/query-title', 'rwa_request_block_marker', 99 );
	remove_filter( 'render_block_core/term-description', 'rwa_request_block_marker', 99 );
	return $out;
}

function rwa_excerpt( $post ) {
	global $more, $wp_query, $wp_the_query;
	// a listing, not a single view: get_the_content() recomputes $more from the main query when it is given the post
	$wp_query     = new WP_Query(); // phpcs:ignore WordPress.WP.GlobalVariablesOverride
	$wp_the_query = $wp_query; // phpcs:ignore WordPress.WP.GlobalVariablesOverride
	setup_postdata( $post );
	$GLOBALS['post'] = $post; // phpcs:ignore WordPress.WP.GlobalVariablesOverride
	// a listing: the excerpt stops at <!--more--> (setup_postdata() sets $more itself, so after it)
	$more = 0; // phpcs:ignore WordPress.WP.GlobalVariablesOverride
	ob_start();
	the_excerpt();
	$html = ob_get_clean();
	wp_reset_postdata();
	return rwa_rel( $html );
}

if ( $rwa_feeds_pass ) {
	// one post per process (the post id follows the word feeds): every counter of a request (image loading, wp_unique_id(), the
	// Search block, galleries) starts afresh, so the new application can number them per feed
	$rwa_only  = isset( $args[2] ) ? (int) $args[2] : 0;
	$rwa_after = isset( $args[3] ) && 'after-blocks' === $args[3];
	$rwa_done  = json_decode( file_get_contents( $rwa_out ), true );
	if ( $rwa_after ) {
		// The order of the_content's filters changes for the rest of a request once a post with blocks went through it:
		// do_blocks() takes wpautop() off and _restore_wpautop_hook() puts it back at the same priority, now after
		// shortcode_unautop(), so a shortcode alone in a paragraph keeps its <p> in every later classic post of a feed.
		// One block first, then the post: the text a classic post has after a post with blocks.
		apply_filters( 'the_content', "<!-- wp:paragraph -->\n<p>.</p>\n<!-- /wp:paragraph -->" );
	}
	foreach ( $rwa_done['posts'] as $i => $rwa_p ) {
		if ( 'publish' !== $rwa_p['status'] || ( $rwa_only && $rwa_only !== (int) $rwa_p['id'] ) ) {
			continue;
		}
		$rwa_post = get_post( $rwa_p['id'] );
		if ( ! $rwa_after ) {
			$rwa_done['posts'][ $i ]['feed'] = rwa_render_feed( $rwa_post );
		} elseif ( ! has_blocks( $rwa_post->post_content ) && ! post_password_required( $rwa_post ) ) {
			$rwa_feed = rwa_render_feed( $rwa_post );
			// kept only where it differs from the text of the post rendered first
			if ( isset( $rwa_done['posts'][ $i ]['feed']['content'] ) && $rwa_feed['content'] !== $rwa_done['posts'][ $i ]['feed']['content'] ) {
				$rwa_done['posts'][ $i ]['feed']['contentAfterBlocks'] = $rwa_feed['content'];
			}
		}
	}
	file_put_contents( $rwa_out, wp_json_encode( $rwa_done, JSON_PRETTY_PRINT | JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE ) . "\n" );
	WP_CLI::success( 'feeds added to ' . $rwa_out );
	return;
}

$rwa = array(
	'schema' => 'rewrite-anything/wordpress-export@0',
	'site'   => array(
		'name'        => get_bloginfo( 'name' ),
		'description' => get_bloginfo( 'description' ),
		'origin'      => untrailingslashit( home_url() ),
		'language'    => get_bloginfo( 'language' ),
		'charset'     => get_bloginfo( 'charset' ),
		'version'     => get_bloginfo( 'version' ),
		'options'     => array(),
	),
);
foreach ( array( 'posts_per_page', 'date_format', 'time_format', 'permalink_structure', 'category_base', 'tag_base', 'posts_per_rss', 'rss_use_excerpt', 'show_on_front', 'page_on_front', 'page_for_posts', 'page_comments', 'comments_per_page', 'thread_comments', 'thread_comments_depth', 'default_comments_page', 'comment_order', 'timezone_string', 'gmt_offset', 'start_of_week', 'blog_public', 'wp_attachment_pages_enabled', 'sticky_posts', 'default_category', 'show_avatars', 'stylesheet', 'template', 'site_icon' ) as $o ) {
	$rwa['site']['options'][ $o ] = get_option( $o );
}

// Authors -----------------------------------------------------------------------------------------------------------------
$rwa['authors'] = array();
foreach ( get_users( array( 'orderby' => 'ID' ) ) as $u ) {
	$rwa['authors'][] = array(
		'id'          => $u->ID,
		'login'       => $u->user_login,
		'nicename'    => $u->user_nicename,
		'displayName' => $u->display_name,
		'description' => get_the_author_meta( 'description', $u->ID ),
		'url'         => $u->user_url,
		'path'        => rwa_path( get_author_posts_url( $u->ID ) ),
		'posts'       => (int) count_user_posts( $u->ID, 'post', true ),
	);
}

// Terms -------------------------------------------------------------------------------------------------------------------
$rwa['terms'] = array();
foreach ( array( 'category', 'post_tag', 'post_format' ) as $tax ) {
	foreach ( get_terms( array( 'taxonomy' => $tax, 'hide_empty' => false, 'orderby' => 'term_id' ) ) as $t ) {
		$rwa['terms'][] = array(
			'id'          => $t->term_id,
			'taxonomy'    => $tax,
			'slug'        => $t->slug,
			'name'        => $t->name,
			'description' => $t->description,
			'parent'      => $t->parent,
			'count'       => $t->count,
			'path'        => rwa_path( get_term_link( $t ) ),
		);
	}
}

// Posts and pages -----------------------------------------------------------------------------------------------------------
$rwa['posts'] = array();
$all          = get_posts(
	array(
		'post_type'        => array( 'post', 'page' ),
		'post_status'      => array( 'publish', 'future', 'draft', 'private', 'pending' ),
		'posts_per_page'   => -1,
		'orderby'          => 'ID',
		'order'            => 'ASC',
		'suppress_filters' => false,
	)
);
foreach ( $all as $p ) {
	$GLOBALS['post'] = $p; // phpcs:ignore WordPress.WP.GlobalVariablesOverride
	$thumb           = get_post_thumbnail_id( $p );
	$rwa['posts'][]  = array(
		'id'            => $p->ID,
		'type'          => $p->post_type,
		'status'        => $p->post_status,
		'slug'          => $p->post_name,
		'path'          => 'publish' === $p->post_status ? rwa_path( get_permalink( $p ) ) : null,
		'title'         => get_the_title( $p ),
		'titleRaw'      => $p->post_title,
		'titleFeed'     => apply_filters( 'the_title_rss', $p->post_title ),
		'date'          => $p->post_date,
		'dateGmt'       => $p->post_date_gmt,
		'modified'      => $p->post_modified,
		'modifiedGmt'   => $p->post_modified_gmt,
		'author'        => (int) $p->post_author,
		'parent'        => $p->post_parent,
		'menuOrder'     => $p->menu_order,
		'template'      => get_page_template_slug( $p ),
		'sticky'        => is_sticky( $p->ID ),
		'format'        => get_post_format( $p ) ? get_post_format( $p ) : 'standard',
		'protected'     => post_password_required( $p ),
		'commentStatus' => $p->comment_status,
		'commentCount'  => (int) get_comments_number( $p ),
		'categories'    => wp_get_post_categories( $p->ID ),
		'tags'          => wp_get_post_tags( $p->ID, array( 'fields' => 'ids' ) ),
		'featured'      => $thumb ? (int) $thumb : null,
		'guid'          => $p->guid,
		'enclosure'     => get_post_meta( $p->ID, 'enclosure' ),
		'passwordForm'  => '' !== $p->post_password ? rwa_rel( get_the_password_form( $p ) ) : '',
		'pages'         => 'publish' === $p->post_status ? rwa_render_content( $p ) : array(),
		'teaser'        => 'publish' === $p->post_status ? rwa_render_teaser( $p ) : '',
		'blockCss'      => isset( $GLOBALS['rwa_block_css'][ $p->ID ] ) ? $GLOBALS['rwa_block_css'][ $p->ID ] : '',
		'blocks'        => 'publish' === $p->post_status ? rwa_first_blocks( $p ) : array(),
		// what WordPress's search reads: the stored title, excerpt and content (block comments and shortcodes included)
		'search'        => array( 'title' => $p->post_title, 'excerpt' => $p->post_excerpt, 'content' => $p->post_content, 'password' => '' !== $p->post_password ),
		'feed'          => null,
		// the document title (wp_get_document_title() for the single view): the stored title through single_post_title
		'titleDoc'      => isset( $GLOBALS['rwa_doc_title'][ $p->ID ] ) ? $GLOBALS['rwa_doc_title'][ $p->ID ] : '',
		'excerpt'       => 'publish' === $p->post_status ? rwa_excerpt( $p ) : '',
		'bodyClass'     => array(),
	);
}

// Attachments ---------------------------------------------------------------------------------------------------------------
$rwa['attachments'] = array();
foreach ( get_posts( array( 'post_type' => 'attachment', 'post_status' => 'inherit', 'posts_per_page' => -1, 'orderby' => 'ID', 'order' => 'ASC' ) ) as $a ) {
	$meta                 = wp_get_attachment_metadata( $a->ID );
	$rwa['attachments'][] = array(
		'id'       => $a->ID,
		'parent'   => $a->post_parent,
		'slug'     => $a->post_name,
		'title'    => get_the_title( $a ),
		'caption'  => $a->post_excerpt,
		'alt'      => get_post_meta( $a->ID, '_wp_attachment_image_alt', true ),
		'mime'     => $a->post_mime_type,
		'url'      => rwa_rel( wp_get_attachment_url( $a->ID ) ),
		'path'     => rwa_path( get_permalink( $a ) ),
		'date'     => $a->post_date,
		'meta'     => $meta,
	);
}

// Comments (approved only) --------------------------------------------------------------------------------------------------
$rwa['comments'] = array();
foreach ( get_comments( array( 'status' => 'approve', 'orderby' => 'comment_ID', 'order' => 'ASC' ) ) as $c ) {
	$rwa['comments'][] = array(
		'id'        => (int) $c->comment_ID,
		'post'      => (int) $c->comment_post_ID,
		'parent'    => (int) $c->comment_parent,
		'author'    => $c->comment_author,
		'authorUrl' => $c->comment_author_url,
		'userId'    => (int) $c->user_id,
		'date'      => $c->comment_date,
		'dateGmt'   => $c->comment_date_gmt,
		'type'      => $c->comment_type,
		'content'   => rwa_rel( apply_filters( 'comment_text', get_comment_text( $c ), $c, array() ) ),
		'contentRss' => apply_filters( 'comment_text_rss', $c->comment_content ),
	);
}

// Menus ---------------------------------------------------------------------------------------------------------------------
$rwa['menus'] = array(
	'locations' => get_nav_menu_locations(),
	'menus'     => array(),
);
foreach ( wp_get_nav_menus() as $m ) {
	$items = array();
	foreach ( wp_get_nav_menu_items( $m->term_id ) as $it ) {
		$items[] = array(
			'id'          => $it->ID,
			'parent'      => (int) $it->menu_item_parent,
			'order'       => $it->menu_order,
			'title'       => $it->title,
			'url'         => rwa_rel( $it->url ),
			'attrTitle'   => $it->attr_title,
			'target'      => $it->target,
			'classes'     => array_values( array_filter( (array) $it->classes ) ),
			'xfn'         => $it->xfn,
			'description' => $it->description,
			'type'        => $it->type,
			'object'      => $it->object,
			'objectId'    => (int) $it->object_id,
			// the menu item's own post_parent: WordPress marks a parent item "current-page-parent" from it
			'postParent'  => (int) $it->post_parent,
		);
	}
	$rwa['menus']['menus'][] = array(
		'id'    => $m->term_id,
		'name'  => $m->name,
		'slug'  => $m->slug,
		'items' => $items,
	);
}

// Widgets: the block markup of each widget area, rendered by the new application ------------------------------------------------
$rwa['widgets'] = array();
$areas          = wp_get_sidebars_widgets();
$blocks         = get_option( 'widget_block', array() );
foreach ( $areas as $area => $ids ) {
	if ( 'wp_inactive_widgets' === $area || ! is_array( $ids ) ) {
		continue;
	}
	foreach ( $ids as $wid ) {
		if ( preg_match( '/^block-(\d+)$/', $wid, $mm ) && isset( $blocks[ (int) $mm[1] ]['content'] ) ) {
			$rwa['widgets'][ $area ][] = array(
				'id'     => $wid,
				'blocks' => parse_blocks( $blocks[ (int) $mm[1] ]['content'] ),
			);
		} else {
			$rwa['widgets'][ $area ][] = array( 'id' => $wid, 'unsupported' => true );
		}
	}
}

// Styles: what WordPress enqueues for a page of the site (handle, file, inline CSS), and the global stylesheet for every block.
// The new application loads the same CSS; a block style that matches nothing on a page changes nothing there.
do_action( 'wp_enqueue_scripts' );
$rwa['styles'] = array(
	'global'  => wp_get_global_stylesheet(),
	'handles' => array(),
);
// Global style rules WordPress adds to a page for each block it renders there (wp_add_global_styles_for_blocks).
$rwa['styles']['blocks'] = array();
$rwa_tree                = WP_Theme_JSON_Resolver::get_merged_data();
foreach ( $rwa_tree->get_styles_block_nodes() as $rwa_node ) {
	$rwa_css = $rwa_tree->get_styles_for_block( $rwa_node );
	if ( '' !== $rwa_css && isset( $rwa_node['name'] ) ) {
		$rwa['styles']['blocks'][] = array( 'name' => $rwa_node['name'], 'path' => implode( '.', $rwa_node['path'] ), 'css' => $rwa_css );
	}
}
foreach ( wp_styles()->queue as $handle ) {
	$dep                                = wp_styles()->registered[ $handle ];
	$rwa['styles']['handles'][ $handle ] = array(
		'src'    => $dep->src ? rwa_rel( (string) $dep->src ) : '',
		'ver'    => $dep->ver,
		'media'  => isset( $dep->args ) ? $dep->args : 'all',
		'inline' => isset( $dep->extra['after'] ) ? implode( "\n", (array) $dep->extra['after'] ) : '',
	);
}

file_put_contents( $rwa_out, wp_json_encode( $rwa, JSON_PRETTY_PRINT | JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE ) . "\n" );
WP_CLI::success( sprintf( 'exported %d posts and pages, %d attachments, %d comments, %d terms to %s', count( $rwa['posts'] ), count( $rwa['attachments'] ), count( $rwa['comments'] ), count( $rwa['terms'] ), $rwa_out ) );

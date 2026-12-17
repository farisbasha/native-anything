<?php
/**
 * The old-address variants of a WordPress site that a crawl cannot find (nothing links to them, but visitors, bookmarks and
 * other sites use them): ?p=, ?page_id=, ?cat=, ?tag=, ?author=, ?m=, ?attachment_id=, ?feed=, addresses without the trailing
 * slash, a post by its slug alone, other feed formats, search, pagination past the end and unknown addresses.
 * Usage: wp eval-file variants.php <out.json>. Reads only. MIT.
 */
$out = array();
$add = function ( $p ) use ( &$out ) {
	$out[] = $p;
};
$path = function ( $url ) {
	$u = wp_parse_url( $url );
	return $u['path'] . ( isset( $u['query'] ) ? '?' . $u['query'] : '' );
};
$posts = get_posts( array( 'post_type' => array( 'post', 'page' ), 'post_status' => 'publish', 'posts_per_page' => -1, 'orderby' => 'ID', 'order' => 'ASC' ) );
foreach ( $posts as $p ) {
	$perma = $path( get_permalink( $p ) );
	$add( 'page' === $p->post_type ? '/?page_id=' . $p->ID : '/?p=' . $p->ID );
	$add( untrailingslashit( $perma ) );
	if ( 'post' === $p->post_type ) {
		$add( '/' . $p->post_name . '/' );
		$add( '/2000/01/01/' . $p->post_name . '/' );
	}
}
foreach ( get_terms( array( 'taxonomy' => 'category', 'hide_empty' => false ) ) as $t ) {
	$add( '/?cat=' . $t->term_id );
}
foreach ( get_terms( array( 'taxonomy' => 'post_tag', 'hide_empty' => false ) ) as $t ) {
	$add( '/?tag=' . $t->slug );
}
foreach ( get_terms( array( 'taxonomy' => 'post_format', 'hide_empty' => false ) ) as $t ) {
	$add( '/?post_format=' . str_replace( 'post-format-', '', $t->slug ) );
}
foreach ( get_users() as $u ) {
	$add( '/?author=' . $u->ID );
}
foreach ( get_posts( array( 'post_type' => 'attachment', 'post_status' => 'inherit', 'posts_per_page' => -1, 'orderby' => 'ID', 'order' => 'ASC' ) ) as $a ) {
	$add( '/?attachment_id=' . $a->ID );
}
foreach ( array( '/?m=2010', '/?m=201008', '/?m=20100808', '/?year=2012', '/?year=2012&monthnum=1', '/2012/01', '/2012/01/08',
	'/?feed=rss2', '/?feed=atom', '/?feed=comments-rss2', '/feed/rss2/', '/feed/rss/', '/feed/rdf/', '/feed/atom/', '/comments/feed/atom/', '/feed',
	'/category/markup/feed/atom/', '/tag/content-2/feed/atom/',
	'/?s=lorem', '/?s=Lorem+ipsum', '/?s=zzzzzz', '/?s=', '/search/lorem/', '/search/lorem/page/2/', '/?s=lorem&paged=2', '/search/lorem/feed/rss2/',
	'/page/1/', '/page/7/', '/page/99/', '/?paged=2', '/?paged=99', '/category/classic/page/1/', '/category/classic/page/99/', '/tag/content-2/page/99/',
	'/2012/page/2/', '/author/themedemos/page/2/', '/2099/', '/2099/01/01/nothing/',
	'/no-such-page/', '/level-3/', '/About/', '/index.php', '/sitemap.xml', '/wp-sitemap.xsl', '/wp-sitemap-index.xsl',
	'/wp-sitemap-posts-post-2.xml', '/wp-sitemap-nothing-1.xml' ) as $p ) {
	$add( $p );
}
file_put_contents( $args[0], wp_json_encode( array_values( array_unique( $out ) ), JSON_PRETTY_PRINT | JSON_UNESCAPED_SLASHES ) . "\n" );
WP_CLI::success( count( $out ) . ' variants' );

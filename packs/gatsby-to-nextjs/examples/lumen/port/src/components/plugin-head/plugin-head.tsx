// What the original's plugins put in <head> and at the start of <body> (their onRenderBody hooks), as the same elements:
// gatsby-plugin-feed, gatsby-remark-autolink-headers, gatsby-plugin-google-gtag, gatsby-plugin-sitemap, gatsby-plugin-manifest,
// gatsby-plugin-image, and lumen's own onRenderBody (the theme script, `lang="en"` on <html>). The strings are the plugins'.
import { site } from '@/lib/site';

const AUTOLINK_STYLE =
  '\n    .anchor.before {\n      position: absolute;\n      top: 0;\n      left: 0;\n      transform: translateX(-100%);\n      padding-right: 4px;\n    }\n    .anchor.after {\n      display: inline-block;\n      padding-left: 4px;\n    }\n    h1 .anchor svg,\n    h2 .anchor svg,\n    h3 .anchor svg,\n    h4 .anchor svg,\n    h5 .anchor svg,\n    h6 .anchor svg {\n      visibility: hidden;\n    }\n    h1:hover .anchor svg,\n    h2:hover .anchor svg,\n    h3:hover .anchor svg,\n    h4:hover .anchor svg,\n    h5:hover .anchor svg,\n    h6:hover .anchor svg,\n    h1 .anchor:focus svg,\n    h2 .anchor:focus svg,\n    h3 .anchor:focus svg,\n    h4 .anchor:focus svg,\n    h5 .anchor:focus svg,\n    h6 .anchor:focus svg {\n      visibility: visible;\n    }\n  ';
const AUTOLINK_SCRIPT =
  "\n    document.addEventListener(\"DOMContentLoaded\", function(event) {\n      var hash = window.decodeURI(location.hash.replace('#', ''))\n      if (hash !== '') {\n        var element = document.getElementById(hash)\n        if (element) {\n          var scrollTop = window.pageYOffset || document.documentElement.scrollTop || document.body.scrollTop\n          var clientTop = document.documentElement.clientTop || document.body.clientTop || 0\n          var offset = element.getBoundingClientRect().top + scrollTop - clientTop\n          // Wait for the browser to finish rendering before scrolling.\n          setTimeout((function() {\n            window.scrollTo(0, offset - 0)\n          }), 0)\n        }\n      }\n    })\n  ";
const IMAGE_STYLE =
  '.gatsby-image-wrapper{position:relative;overflow:hidden}.gatsby-image-wrapper picture.object-fit-polyfill{position:static!important}.gatsby-image-wrapper img{bottom:0;height:100%;left:0;margin:0;max-width:none;padding:0;position:absolute;right:0;top:0;width:100%;object-fit:cover}.gatsby-image-wrapper [data-main-image]{opacity:0;transform:translateZ(0);transition:opacity .25s linear;will-change:opacity}.gatsby-image-wrapper-constrained{display:inline-block;vertical-align:top}';
const IMAGE_NOSCRIPT =
  '<style>.gatsby-image-wrapper noscript [data-main-image]{opacity:1!important}.gatsby-image-wrapper [data-placeholder-image]{opacity:0!important}</style>';
const IMAGE_SCRIPT =
  'const e="undefined"!=typeof HTMLImageElement&&"loading"in HTMLImageElement.prototype;e&&document.body.addEventListener("load",(function(e){const t=e.target;if(void 0===t.dataset.mainImage)return;if(void 0===t.dataset.gatsbyImageSsr)return;let a=null,n=t;for(;null===a&&n;)void 0!==n.parentNode.dataset.gatsbyImageWrapper&&(a=n.parentNode),n=n.parentNode;const o=a.querySelector("[data-placeholder-image]"),r=new Image;r.src=t.currentSrc,r.decode().catch((()=>{})).then((()=>{t.style.opacity=1,o&&(o.style.opacity=0,o.style.transition="opacity 500ms linear")}))}),!0);';
const gtag = (id: string) =>
  `\n      \n      \n      if(true) {\n        window.dataLayer = window.dataLayer || [];\n        function gtag(){dataLayer.push(arguments);}\n        gtag('js', new Date());\n\n        gtag('config', '${id}', {"send_page_view":false});\n      }\n      `;

export const THEME_SCRIPT = (key: string) => `
          void function() {
            var cachedMode;

            try {
              var preferredTheme = JSON.parse(localStorage.getItem("${key}"));

              if (preferredTheme && preferredTheme.mode) {
                cachedMode = preferredTheme.mode;
              }
            } catch (err) { }

            function setTheme(newTheme) {
              document.documentElement.className = newTheme;
            }

            var darkQuery = window.matchMedia("(prefers-color-scheme: dark)");

            setTheme(cachedMode || (darkQuery.matches ? "dark" : "light"));
          }()
        `;

export function PluginHead() {
  const s = site();
  const { title, googleAnalyticsId } = s.site;
  const v = s.iconDigest;
  const sizes = [48, 72, 96, 144, 192, 256, 384, 512];
  return (
    <>
      <meta httpEquiv="x-ua-compatible" content="ie=edge" />
      <meta name="theme-color" content="hsl(31, 92%, 62%)" />
      <link rel="alternate" type="application/rss+xml" title={title} href="/rss.xml" />
      <style type="text/css">{AUTOLINK_STYLE}</style>
      {/* biome-ignore lint/security/noDangerouslySetInnerHtml: gatsby-remark-autolink-headers' own script */}
      <script dangerouslySetInnerHTML={{ __html: AUTOLINK_SCRIPT }} />
      <link rel="preconnect" href="https://www.googletagmanager.com" />
      <link rel="dns-prefetch" href="https://www.googletagmanager.com" />
      <script async src={`https://www.googletagmanager.com/gtag/js?id=${googleAnalyticsId}`} />
      {/* biome-ignore lint/security/noDangerouslySetInnerHtml: gatsby-plugin-google-gtag's own script */}
      <script dangerouslySetInnerHTML={{ __html: gtag(googleAnalyticsId) }} />
      <link rel="sitemap" type="application/xml" href="/sitemap-index.xml" />
      <link rel="icon" href={`/favicon-32x32.png?v=${v}`} type="image/png" />
      <link rel="manifest" href="/manifest.webmanifest" crossOrigin="anonymous" />
      {sizes.map((n) => (
        <link key={n} rel="apple-touch-icon" sizes={`${n}x${n}`} href={`/icons/icon-${n}x${n}.png?v=${v}`} />
      ))}
      <style>{IMAGE_STYLE}</style>
      {/* biome-ignore lint/security/noDangerouslySetInnerHtml: gatsby-plugin-image's own noscript style */}
      <noscript dangerouslySetInnerHTML={{ __html: IMAGE_NOSCRIPT }} />
      {/* biome-ignore lint/security/noDangerouslySetInnerHtml: gatsby-plugin-image's own script */}
      <script type="module" dangerouslySetInnerHTML={{ __html: IMAGE_SCRIPT }} />
    </>
  );
}

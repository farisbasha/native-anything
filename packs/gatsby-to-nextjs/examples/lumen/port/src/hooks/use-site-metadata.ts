import { site } from '@/lib/site';

/** The `SiteMetaData` static query: siteMetadata of gatsby-config, which reads content/config.json. */
const useSiteMetadata = () => site().site;

export { useSiteMetadata };

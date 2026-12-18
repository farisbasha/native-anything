// The eight page templates of lumen (src/templates/*-template.tsx), each with its GraphQL page query replaced by a read of the
// content file and its `Head` export rendered as <Meta> (React 19 moves <title> and <meta> into <head>, where Gatsby's Head API
// put them). A template gets the route's pageContext, as createPages gave it.
import { Feed } from '@/components/feed';
import { Layout } from '@/components/layout';
import { Link } from '@/components/link';
import { Meta } from '@/components/meta';
import { Page } from '@/components/page';
import { Pagination } from '@/components/pagination';
import { Post } from '@/components/post';
import { Sidebar } from '@/components/sidebar';
import { useCategoriesList } from '@/hooks/use-categories-list';
import { useSiteMetadata } from '@/hooks/use-site-metadata';
import { useTagsList } from '@/hooks/use-tags-list';
import { nodeBySlug, postsOf, type Route } from '@/lib/site';
import { toKebabCase } from '@/utils/to-kebab-case';

type Ctx = Route['context'];
const pagination = (ctx: Ctx) => ctx.pagination ?? { currentPage: 0, prevPagePath: '/', nextPagePath: '/', hasNextPage: false, hasPrevPage: false };

function IndexTemplate({ ctx }: { ctx: Ctx }) {
  const { title, description } = useSiteMetadata();
  const p = pagination(ctx);
  return (
    <>
      <Meta title={p.currentPage > 0 ? `Posts - Page ${p.currentPage} - ${title}` : title} description={description} />
      <Layout>
        <Sidebar isHome />
        <Page>
          <Feed edges={postsOf(ctx)} />
          <Pagination prevPagePath={p.prevPagePath} nextPagePath={p.nextPagePath} hasPrevPage={p.hasPrevPage} hasNextPage={p.hasNextPage} />
        </Page>
      </Layout>
    </>
  );
}

function GroupTemplate({ ctx, by }: { ctx: Ctx; by: 'tags' | 'category' }) {
  const { title, description } = useSiteMetadata();
  const p = pagination(ctx);
  const group = ctx.group ?? '';
  return (
    <>
      <Meta title={p.currentPage > 0 ? `${group} - Page ${p.currentPage} - ${title}` : `${group} - ${title}`} description={description} />
      <Layout>
        <Sidebar />
        <Page title={group}>
          <Feed edges={postsOf(ctx, by)} />
          <Pagination prevPagePath={p.prevPagePath} nextPagePath={p.nextPagePath} hasPrevPage={p.hasPrevPage} hasNextPage={p.hasNextPage} />
        </Page>
      </Layout>
    </>
  );
}

function PostTemplate({ ctx }: { ctx: Ctx }) {
  const { title, description, url } = useSiteMetadata();
  const node = nodeBySlug(ctx.slug ?? '');
  if (!node) return null;
  const { title: postTitle, description: postDescription = description || '', socialImage } = node.frontmatter;
  const image = socialImage?.publicURL && url.concat(socialImage.publicURL);
  return (
    <>
      <Meta title={`${postTitle} - ${title}`} description={postDescription} image={image} />
      <Layout>
        <Post post={node} />
      </Layout>
    </>
  );
}

function PageTemplate({ ctx }: { ctx: Ctx }) {
  const { title, url } = useSiteMetadata();
  const node = nodeBySlug(ctx.slug ?? '');
  if (!node) return null;
  const { title: pageTitle, socialImage } = node.frontmatter;
  // The page query asks for `description`; a page without one gets null from GraphQL, so the default value of the original's
  // destructuring never applies and the meta tags carry no content (pack rule data.03).
  const pageDescription = node.frontmatter.description ?? undefined;
  const image = socialImage?.publicURL && url.concat(socialImage.publicURL);
  return (
    <>
      <Meta title={`${pageTitle} - ${title}`} description={pageDescription as string} image={image} />
      <Layout>
        <Sidebar />
        <Page title={pageTitle}>
          {/* biome-ignore lint/security/noDangerouslySetInnerHtml: the page's own markdown, rendered at build time */}
          <div dangerouslySetInnerHTML={{ __html: node.html }} />
        </Page>
      </Layout>
    </>
  );
}

function ListTemplate({ kind }: { kind: 'tags' | 'categories' }) {
  const { title, description } = useSiteMetadata();
  const list = kind === 'tags' ? useTagsList() : useCategoriesList();
  const base = kind === 'tags' ? '/tag/' : '/category/';
  const heading = kind === 'tags' ? 'Tags' : 'Categories';
  return (
    <>
      <Meta title={`${heading} - ${title}`} description={description} />
      <Layout>
        <Sidebar />
        <Page title={heading}>
          <ul>
            {list.map((item) => (
              <li key={item.fieldValue}>
                <Link to={`${base}${toKebabCase(item.fieldValue)}/`}>
                  {item.fieldValue} ({item.totalCount})
                </Link>
              </li>
            ))}
          </ul>
        </Page>
      </Layout>
    </>
  );
}

export function NotFoundTemplate() {
  const { title, description } = useSiteMetadata();
  return (
    <>
      <Meta title={`Not Found - ${title}`} description={description} />
      <Layout>
        <Sidebar />
        <Page title="NOT FOUND">
          <p>You just hit a route that doesn't exist... the sadness.</p>
        </Page>
      </Layout>
    </>
  );
}

export function RouteTemplate({ route }: { route: Route }) {
  switch (route.template) {
    case 'index':
      return <IndexTemplate ctx={route.context} />;
    case 'tag':
      return <GroupTemplate ctx={route.context} by="tags" />;
    case 'category':
      return <GroupTemplate ctx={route.context} by="category" />;
    case 'post':
      return <PostTemplate ctx={route.context} />;
    case 'page':
      return <PageTemplate ctx={route.context} />;
    case 'tags':
      return <ListTemplate kind="tags" />;
    case 'categories':
      return <ListTemplate kind="categories" />;
    default:
      return <NotFoundTemplate />;
  }
}

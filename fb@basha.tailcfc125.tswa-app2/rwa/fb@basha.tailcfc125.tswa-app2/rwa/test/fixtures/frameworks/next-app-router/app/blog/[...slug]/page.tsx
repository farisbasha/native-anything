import { prisma } from '@/lib/db';
export async function generateStaticParams() {
  return [];
}
export default async function Blog() {
  const posts = await prisma.post.findMany();
  const r = await fetch(`${process.env.NEXT_PUBLIC_SITE_URL}/x`, { next: { revalidate: 60 } });
  return <p>{posts.length}</p>;
}

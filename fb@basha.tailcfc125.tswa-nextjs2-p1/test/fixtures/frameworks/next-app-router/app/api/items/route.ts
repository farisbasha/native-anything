import { auth } from '@/auth';
export const runtime = 'edge';
export async function GET() {
  return Response.json([]);
}
export const POST = auth(async (req) => {
  return Response.json({ ok: true });
});

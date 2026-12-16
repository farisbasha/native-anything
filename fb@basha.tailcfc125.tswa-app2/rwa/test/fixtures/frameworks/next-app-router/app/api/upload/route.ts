export async function POST(req: Request) {
  const form = await req.formData();
  const file = form.get('file');
  return Response.json({ ok: file instanceof File, key: process.env.AUTH_SECRET });
}

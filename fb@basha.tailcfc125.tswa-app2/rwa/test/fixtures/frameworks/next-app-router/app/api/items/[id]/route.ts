export async function GET(_req: Request, { params }: { params: { id: string } }) {
  return Response.json(params.id);
}
export { GET as HEAD };
export async function DELETE() {
  return new Response(null, { status: 204 });
}

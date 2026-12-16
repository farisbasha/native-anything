import formidable from 'formidable';
export const config = { api: { bodyParser: false } };
export default async function handler(req: any, res: any) {
  if (req.method === 'POST') {
    const form = formidable({});
    await form.parse(req);
  }
  res.end();
}

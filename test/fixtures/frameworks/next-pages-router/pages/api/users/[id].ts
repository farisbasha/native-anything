export default function handler(req: any, res: any) {
  if (req.method !== 'DELETE') return res.status(405).end();
  if (!req.headers.authorization) return res.status(401).end();
  res.status(204).end();
}

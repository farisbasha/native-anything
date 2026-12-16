import type { NextApiRequest, NextApiResponse } from 'next';
import { supabase } from '../../lib/s';
export default function handler(req: NextApiRequest, res: NextApiResponse) {
  switch (req.method) {
    case 'GET':
      return res.json([]);
    case 'POST':
      return res.status(201).json({});
    default:
      return res.status(405).end();
  }
}

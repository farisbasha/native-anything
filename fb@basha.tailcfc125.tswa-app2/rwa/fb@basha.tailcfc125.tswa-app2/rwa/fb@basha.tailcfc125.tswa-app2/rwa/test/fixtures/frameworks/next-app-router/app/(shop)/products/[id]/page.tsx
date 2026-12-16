'use client';
import { useState } from 'react';
export default function Product() {
  const [n] = useState(0);
  return <p>{n}</p>;
}

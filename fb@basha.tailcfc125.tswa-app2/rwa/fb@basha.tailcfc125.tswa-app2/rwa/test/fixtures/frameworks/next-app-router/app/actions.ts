"use server";
import { revalidateTag } from 'next/cache';
export async function createPost(title: string) {
  revalidateTag('posts');
}
export const deletePost = async (id: number) => {
  return id;
};

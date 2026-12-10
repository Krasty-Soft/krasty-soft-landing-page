import { getAllPosts, type Post } from "@/lib/posts";
import { BlogClient } from "@/app/blog/client";

export const revalidate = 3600

export default async function BlogPage() {
  const posts = await getAllPosts();
  // Everything passed to the client component is serialized into the page
  // HTML. Full article bodies made /blog ~590 KB (SEO audit item 16), so send
  // only what the cards and the search box use.
  const list: Post[] = posts.map((post) => ({
    slug: post.slug,
    title: post.title,
    tags: post.tags,
    preview: post.preview,
    seoDescription: post.seoDescription,
    publishedAt: post.publishedAt,
    readingMinutes: post.readingMinutes,
    content: "",
  }));
  return <BlogClient posts={list} />;
}

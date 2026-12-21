import rss from '@astrojs/rss';
import { getCollection } from 'astro:content';
import type { APIContext } from 'astro';

export async function GET(context: APIContext) {
  const posts = (await getCollection('posts', ({ data }) => !data.draft)).sort(
    (a, b) => b.data.pubDate.valueOf() - a.data.pubDate.valueOf() || b.id.localeCompare(a.id)
  );

  return rss({
    title: 'RiffWave 个人技术中心',
    description: 'Rust + Tauri v2 打造 RiffWave 开发工作台的架构与工程连载',
    site: context.site ?? 'https://blog.riffwave.top',
    items: posts.map((post) => ({
      title: post.data.title,
      pubDate: post.data.pubDate,
      description: post.data.description,
      link: `/posts/${post.id}/`,
    })),
    customData: '<language>zh-cn</language>',
  });
}

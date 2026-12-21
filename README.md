# blog.riffwave.top

RiffWave 个人技术中心（Astro 5 + Content Collections + RSS），持续公开记录 RiffWave 的 Rust 架构演进、Git/SSH 工程实践与独立开发思考。

- 线上地址：[https://blog.riffwave.top](https://blog.riffwave.top)
- 产品官网：[https://riffwave.top](https://riffwave.top)

## 本地开发

```bash
pnpm install
pnpm dev      # http://localhost:4322
pnpm build    # 构建静态站点至 dist/
```

新增文章直接放在 `src/content/posts/` 目录下即可自动生成页面、目录与 RSS。

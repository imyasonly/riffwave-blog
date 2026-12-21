---
title: "不污染 Commit 历史：用 Git Shadow Ref 为 AI 编码打造无损防改炸快照"
description: "在 RiffWave 的 core-git 设计中，如何在每次 AI 修改代码前毫秒级生成可回滚快照，同时完全不干扰用户的正常分支与 Git 提交历史。"
pubDate: 2026-12-21
series: "RiffWave 架构连载"
tags: ["Rust", "Git", "core-git"]
---

## 一、AI 写代码最大的心理负担：一轮对话改炸 12 个文件

使用 Claude Code 或 Codex 做大范围重构时，最怕的不是 AI 写错代码，而是**你本机工作区里原本就有还没提交的改动**，结果 AI 又叠了一层修改，把工作区搅成一团麻。

常见的笨办法有两种，但都有明显缺陷：

- **`git stash`**：容易和用户自己手动存的 stash 混在一起，且默认不处理 untracked 文件，多轮操作极易冲突。
- **自动生成临时 `WIP commit`**：会把分支历史搞得满屏垃圾提交，还得逼用户回头 `reset` 或 `rebase`。

## 二、RiffWave 的解法：独立命名空间的 Shadow Checkpoint

Git 本质上是一个内容寻址对象库（Content-Addressable Storage）。我们完全可以在**不移动 `HEAD`、不修改当前索引（Index）、不污染 `refs/heads/*`** 的前提下，把当前工作区完整拍成一张快照，挂在专属引用命名空间下：

```text
refs/riffwave/checkpoints/<unix_timestamp>-<slug>
```

核心流程只需要三步：

1. 使用一个临时独立索引文件（环境变量 `GIT_INDEX_FILE` 指向临时路径），把工作区（包含新增的未跟踪文件、排除 `.gitignore` 规则）写入树对象 `git write-tree`。
2. 用 `git commit-tree <tree_oid> -p HEAD -m "<label>"` 生成一个孤立但携带完整父指针的快照提交对象。
3. 用 `git update-ref refs/riffwave/checkpoints/... <commit_oid>` 固定引用，防止被 `git gc` 回收。

## 三、在 `core-git` 中的结构约束

在 RiffWave 的 `crates/core-git` 里，所有自动快照都被严格隔离在同一前缀下：

```rust
pub const SHADOW_CHECKPOINT_PREFIX: &str = "refs/riffwave/checkpoints/";

pub fn checkpoint_ref_name(timestamp_unix: u64, slug: &str) -> String {
    let clean: String = slug
        .chars()
        .map(|c| if c.is_ascii_alphanumeric() { c.to_ascii_lowercase() } else { '-' })
        .collect();
    format!("{SHADOW_CHECKPOINT_PREFIX}{timestamp_unix}-{clean}")
}
```

这样做带来了三个直接好处：

- **零污染**：用户敲 `git log` 或 `git branch` 完全看不到这些快照，`git push` 也不会把它们推到远端仓库。
- **极速与省空间**：底层复用 Git 对象去重机制，哪怕每 5 分钟拍一次快照，也只存储发生变化的文件 Blob。
- **无损时光机**：AI 改崩后，RiffWave 只需将该 Snapshot Tree 精准还原回工作区，并保留本次失败记录方便对比 Diff。

下一篇将展开 **`core-git` 为什么采用 `gix`（纯 Rust 只读）+ 系统 `git` CLI（写入）的混合引擎架构**，以及如何支撑十万级 Commit Graph 流畅渲染。

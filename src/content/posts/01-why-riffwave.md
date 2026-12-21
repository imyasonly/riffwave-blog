---
title: "开坑 RiffWave：为什么我要用 Rust + Tauri v2 重构 Vibe Coder 的开发与上线工作台"
description: "从在 5 个臃肿客户端之间来回切换的真实痛点出发，拆解 RiffWave 的六大 Rust Workspace 内核设计、Tauri v2 选型考量，以及“专业级内核 × 友好交互”的双层架构。"
pubDate: 2026-12-21
series: "RiffWave 架构连载"
tags: ["Rust", "Tauri", "RiffWave", "架构设计"]
---

## 一、从“一天写出代码”到“卡死在上线前最后一公里”

用 Claude Code、Codex CLI 或 WorkBuddy 写代码已经非常顺滑了，但真正把一个项目**改稳、测通、发到自己的 VPS 上跑起来**，每天却依然要在五六个软件之间反复横跳：

1. 为了切换自定义供应商和模型路由，折腾本地代理和环境变量；
2. 想看 AI 到底改了哪几行、怕改炸回滚，得打开沉重的 IDE 和黑框终端；
3. 测试自己刚写的后端接口，开一个吃 1GB 内存还强制登录云账号的 API 工具；
4. 部署上服务器、传文件、看实时报错日志，再开一个 SSH 客户端；
5. **最割裂的一步**：线上报了红字错误，还得手动选中复制日志，切回本地粘贴给 AI 让它排查。

**RiffWave** 就是为了把这条断裂的链路重新焊死在一个原生、轻量的 Rust 桌面工作台里。

## 二、为什么坚持“专业级内核 × 渐进式交互”？

市面上不缺玩具级封装壳。我希望 RiffWave 从第一天起就按专业工具的标准立项——比如 Git 体验对标 **Rebased（JetBrains 级三方合并、拖拽式 Interactive Rebase、Changelist）** 与 **GitButler**，而不是简陋的几个按钮。

但同时，它必须对 AI 时代的半技术创作者（Vibe Coder）足够友好：

- **默认层（Vibe 视图）**：屏蔽令人焦虑的底层术语。AI 改代码前自动创建安全快照，改坏一键回滚；部署 VPS 只需点一次配方按钮；线上日志或 API 返回 500 时，一键打包上下文交给 AI 定位修复。
- **专业层（Pro 视图）**：随时展开完整的 Commit Graph、Hunk 级精准暂存、3-Way Merge 冲突解决器、多供应商故障转移与完整终端/SFTP 控制权。

## 三、架构选型：为什么是 Tauri v2 + 六大独立 Rust Crate？

我们把整套系统拆分为纯 Rust 的 Cargo Workspace（`crates/*`）与前端外壳（`apps/desktop`）：

```text
crates/
├── core-bridge   # 统一诊断上下文总线（Git冲突 / HTTP报错 / 线上日志 -> AI）
├── core-harness  # 轻量 Magpie 风格本地路由 + Claude/Codex/WorkBuddy 适配器
├── core-git      # gix 极速只读 + 系统 git 写入 + Shadow Checkpoint
├── core-code     # ignore 文件树 + 大文件流式窗口 + 词级精确 Diff
├── core-http     # reqwest / WebSocket 原生客户端 + Git 友好明文集合
└── core-ops      # 纯 Rust russh / russh-sftp + 无侵入远程监控探针
```

选择 **Tauri v2** 而非从零造纯 Rust UI 控件，是为了把精力全部聚焦在**真正有壁垒的 Rust 底层引擎与高密度专业交互**上：前端直接用 CodeMirror 6、xterm.js 和虚拟化 Canvas 支撑复杂视图，所有核心计算与网络/SSH/Git 逻辑保持 100% 纯 Rust。

## 四、接下来的公开连载计划

接下来我会按里程碑在这里持续更新硬核实战笔记：

1. **Stage 0（当前）**：上线 `riffwave.top` 官网与 `blog.riffwave.top` 技术中心，搭起 6C6G VPS 镜像基座与 Monorepo 骨架。
2. **Stage 1（v0.1）**：打透 `core-harness` + `core-git` + `core-code`，发布第一个可用桌面版本。
3. **Stage 2（v0.2）**：合入纯 Rust `core-ops`（SSH/SFTP 一键发布 + 实时监控日志）与 `core-bridge` 报错自动回传闭环。
4. **Stage 3（v0.3）**：补齐 `core-http` 轻量专业 API 调试面板，实现开发、测试、发布、运维一体化。

欢迎通过右上角 RSS 订阅本站，一起见证 RiffWave 从第 0 行代码成长为真正顺手的日常神兵。

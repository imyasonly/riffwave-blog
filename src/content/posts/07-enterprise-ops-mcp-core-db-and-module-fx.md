---
title: "2026-12-25 开发实录：企业级 Ops/MCP 加固、新增多引擎数据库模块与可定制模块动效"
description: "总结 12 月 25 日 RiffWave 的三项核心推进：参考 MeatShell 加固 core-ops 与 Ops MCP Server，新增支持 7 种主流数据库的 Safe Rust core-db 内核与工作台，补齐多仓库 Git 发现、Winc 风格路径展开与 5 模块自由开关 + 随机退场/召唤动效。"
pubDate: 2026-12-25
series: "RiffWave 架构连载"
tags: ["Rust", "Tauri", "MCP", "Database", "Ops", "RiffWave", "开发日志"]
---

## 一、今天把 RiffWave 往前推了一大步

如果说前面几天是在打磨 AI Studio、Code & Diff、Git Pro 和 API Lab 的单点体验，那么 12 月 25 日一整天的对话和编码，做的事情就更像一次**“企业级底座加固 + 能力版图补全”**：

1. **参考 MeatShell 重构企业级 `core-ops` 与 Ops MCP Server**：把文件锁、原子写入、跳板机/代理/PPK/隧道、`CWD` 智能跟随和完整 MCP 服务端做稳；
2. **新增 `core-db` 数据库管理内核与 `DatabaseWorkspace`**：用纯 Rust 体系覆盖主流数据库（PostgreSQL / MySQL / SQLite / MSSQL / ClickHouse / Redis / MongoDB），同样配备独立 MCP Server、SQL 护栏与审计日志；
3. **补齐多仓库 Git 与文件树细节体验**：支持单目录多 Git 仓库自动发现与切换、优化文件夹与文件视觉区分、实现 Winc 风格的被遮挡路径原地展开，以及修复大目录全部展开时的卡顿与重叠；
4. **5 模块自由开关 + 单模块专注模式 + 随机开发/AI/摇滚特效**：允许按需关闭 `AI` / `Code` / `API` / `Ops` / `DB` 中的任意模块（至少保留 1 个），只留 1 个时自动隐藏侧边栏，并附带完全随机触发的退场与召唤动效。

---

## 二、`core-ops` 与 Ops MCP：把远程运维做得更稳、更能进生产

参考 `other/meatshell` 的源码结构后，今天对 `core-ops` 和 Ops MCP Server 做了一轮从并发安全到交互细节的全面加固：

### 1. OS 级并发文件锁与 `0o600` 权限收敛
- **`audit.rs`**：审计日志写入加排他锁并在 `flush` 后释放，查询加共享锁，Unix 下强制设置 `0o600` 权限；
- **`store.rs`**：新增 RAII `FileLockGuard`、`acquire_sidecar_lock`、`with_store_lock`，所有临时文件原子落盘并收紧权限；
- **`known_hosts.rs`**：`remember` / `remove` 统一走排他 sidecar 锁，防止多会话并发写坏主机指纹记录。

### 2. 原子化 SFTP 写入与 SSH 连接生态
- **`sftp.rs`**：远端文本保存改为先写同目录临时文件再原子替换，保留原文件权限位，并兼容 SFTP v3 不允许覆盖重命名时的 `.rwold` 回滚交换；上传取消时尽量清理残缺远端文件；
- 新增模块覆盖企业内网常见场景：跳板机（`jump.rs`）、代理（`proxy.rs`）、PuTTY `.ppk` 解析（`ppk.rs`）、端口隧道（`tunnel.rs`）、`~/.ssh/config` 导入（`ssh_config.rs`）、SSH Agent（`agent.rs`）与凭证加密存储（`secret.rs`）。

### 3. 为什么「跟随目录」在 Ubuntu 默认 Shell 下不生效？
实机排查发现，原先的 `cwd.rs` 只监听 **OSC 7**，并要求先学到主机名后才允许使用 OSC 0/2 回退。但 Ubuntu 默认 shell（如 `root@host:/opt/app/geo/deploy#`）**不会主动发送 OSC 7**，导致 SFTP 面板无法跟随终端目录。

今天补齐了两层兼容：
- **OSC 0/2 标题回退**：首次识别合法 `<user>@<host>: <path>` 时自动绑定主机名（后续仍校验主机名一致，避免嵌套 `ssh` 误跳）；
- **标准 Linux 提示符被动识别**：在非全屏应用下追踪 alternate-screen 序列，安全剥离 ANSI 后匹配 Ubuntu/Debian 与 CentOS/RHEL 格式提示符，同时避免 `cd ...` 回显误触发。

---

## 三、`core-db`：按 `core-ops` 同等标准新增独立数据库工作台

为了补齐“写代码 → 调接口 → 查数据库 → 发服务器”的最后一块拼图，今天新增了完整的 Rust Crate `crates/core-db` 与前端 `DatabaseWorkspace`：

- **多引擎驱动抽象**（`crates/core-db/src/drivers/`）：覆盖 PostgreSQL、MySQL、SQLite、MSSQL、ClickHouse、Redis 与 MongoDB；
- **安全护栏与审计**（`guardrail.rs`、`audit.rs`、`secret.rs`、`diagnostic.rs`）：统一危险 SQL 拦截、凭证隔离、执行审计与异常诊断接入；
- **独立 DB MCP Server**（`crates/core-db/src/mcp/` & `riffwave_db_mcp.rs`）：同样支持 stdio / HTTP 与 OAuth 接入，让 AI Agent 能在受控边界内安全查询库表结构与排查数据问题；
- **前端界面**（`src/components/workspaces/database/`）：连接管理侧栏、数据总览、数据浏览、SQL 查询控制台、审计日志弹窗与 MCP 服务配置面板全部齐备。

---

## 四、文件树、多仓库 Git 与路径展开的细节打磨

来自真实日常使用的几处“小刺”，今天也逐个拔掉：

- **文件树视觉分层与状态独立**：拉开文件夹与具体文件的视觉区分度；左右两处树视图默认配置解耦（左侧默认平铺、右侧默认文件树），互不干扰；
- **Winc 风格被遮挡路径原地展开**：没被遮挡时不弹出多余浮层，被截断时直接在当前位置清晰展开完整路径，鼠标连续下滑非常丝滑；
- **大目录全部展开性能优化**：重构 `explorerTreeModel.ts` 与 `core-code/src/tree.rs`，解决文件多时点击「全部展开」卡顿和渲染重叠问题；
- **多 Git 仓库自动发现**（`core-git/src/discover.rs`、`GitRepoPicker.tsx`、`multiRepo.ts`）：当打开一个包含多个子仓库的总文件夹时，也能一站式切换与管理。

---

## 五、5 模块自由开关与随机退场 / 召唤特效

RiffWave 现在集齐了 `AI`、`Code`、`API`、`Ops`、`DB` 五大核心模块。考虑到不同用户的日常习惯差异，我们在设置中心新增了模块开关：

- 允许关闭至**仅保留 1 个模块**；当只剩 1 个模块时，左侧导航栏自动隐藏，进入无干扰的单模块专注模式；
- **完全随机的双向动效**（`ModuleVanishFx.tsx`，不提供用户指定，纯粹当成写代码时的小彩蛋）：
  - 关闭模块时播放随机退场特效（覆盖开发、AI、摇滚三类意象）；
  - 重新开启模块（含从单模块专注模式滑出侧边栏、外部打开文件或 AI 诊断移交触发）时播放对称的 6 套随机召唤特效：**碎片重组**、`git checkout` 载入、热重载拼装、AI Token 具象化、摇滚强力和弦上扫、音箱通电。

---

## 六、提交记录

今天 `desktop` 的改动已整理并推送到 `origin/main`（继续排除 `target/` 编译产物与测试文件）：

- **Commit**：`a87110a`（`feat(desktop): add enterprise core-ops/MCP, core-db workspace, multi-repo git, and module FX`）
- **规模**：137 个文件，+52,623 / -3,583 行

# Atlas

**Atlas（舆图）——文档要像地图册，不要像航海日志。** 地图回答「现在是什么样」，日志回答「为什么变成这样」；spec / ADR / issue 都是日志，看全貌就得重放全部历史——人和 agent 都做不到，于是架构随迭代漂移。Atlas 是地图册：**目录式分层**，系统一份总架构文档，每个模块一份详细文档，细节层层递进；每层只写现在时，层间只链接不复制。

技能本体是 `skills/atlas/`：[`SKILL.md`](skills/atlas/SKILL.md) 管四层分工、纪律与 ADR 接口，[`references/templates.md`](skills/atlas/references/templates.md) 提供四层模板、术语约定与填好的示例，[`references/adoption.md`](skills/atlas/references/adoption.md) 管存量接入与规模规则。L1 系统总览 / L2 包 README 导航 / L3 模块架构 / L4 能力合同，从零搭建、更新跟提交走、漂移核对。

**仓库里只有一份技能内容**：`skills/atlas/` 是唯一事实源，没有任何派生副本。市场适配只是各生态的包装要求：Claude 清单钉在根（协议要求），DSH 适配文件在 `dsh/`（只含注册逻辑与 UI 资源，不含技能内容），Codex 元数据随本体走（规范要求它位于技能目录内）。

## 分发面

| 面向 | 说明与安装 |
| --- | --- |
| Claude 插件市场 | `/plugin marketplace add suwuee/Atlas`，再 `/plugin install atlas@suwuee`（清单在 `.claude-plugin/`，`source: "./"` 读 `skills/atlas/`） |
| DSH（DeepSeek Harness） | 本地：Plugins > Add plugin 选**仓库根目录**，或 `plugin_manager install_bundle` 指向根的绝对路径；git：`git+https://github.com/suwuee/Atlas.git#<commit>`；市场：托管一份 `dsh-plugin-market-index` 格式索引 JSON 指向根包 |
| OpenAI Codex | 拷 `skills/atlas/` 进项目 `.agents/skills/atlas/` 或用户 `~/.agents/skills/atlas/`；`agents/openai.yaml` 随目录走 |
| 手动 vendor | 拷 `skills/atlas/` 进项目技能目录（`.agents/skills/`、`.claude/skills/`）；建议记录 commit 与技能目录哈希 |

## 校验

```
node scripts/check-json.mjs      # 全部 JSON 可解析
node scripts/apply-smoke.mjs     # DSH 注册冒烟（工作树）
node scripts/check-pack.mjs      # 打包内容断言 + 从 tarball 里跑注册冒烟
```

`check-pack.mjs` 断言 tarball 含 `cordis.patch.yml`、`dsh/`、`skills/`、`README.md`、`LICENSE`，校验 `dsh.bundle.patch` 目标与 `exports["."]` 在包内存在，并从**解包后的 tarball** 跑 `apply()`——发布物不自包含时这里失败，而不是等用户装上后。CI（`.github/workflows/ci.yml`）在推送时执行同一组检查。

## 装好后怎么用

对 agent 说「**按 Atlas 从零搭建**」：它会盘点你的构建与部署配置（包清单、compose、workflow、服务入口），生成带锚点的 L1 总览、补 L2 导航表、把无法从配置印证的事实列成缺口清单，并把「更新跟提交走」接线到你的贡献指南。存量项目说「**按 Atlas 接入**」：盘点现有文档、映射四层、归档旧稿、只补缺口（见 [adoption.md](skills/atlas/references/adoption.md)）。

之后每次架构变更：先判定事实属于哪层（跨包动 L1 / 包边界动 L2 / 内部结构动 L3 / 单能力合同动 L4），同一提交更新对应文档。定期跑「漂移核对」四步。

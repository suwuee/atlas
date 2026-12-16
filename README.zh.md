[English](README.md) | 简体中文

# Atlas — 软件架构文档与持续同步

Atlas 帮助开发者和 AI Agent 建立软件架构文档，并在代码演进时保持文档准确。它从仓库入口梳理系统如何运行，串联已有资料，再从每次变更追踪到受影响的架构视图、示例和导航。

Atlas 用四个范围组织信息，包括系统总览（L1）、包边界与导航（L2）、模块架构（L3）和接口契约（L4）。按读者需要和维护责任合并、内嵌或省略相应内容。单包小库通常只需一份 README。模板参照软件工程标准组织架构描述、可验证需求和产品质量术语。[ISO/IEC/IEEE 42010:2022](https://www.iso.org/standard/74393.html)、[ISO/IEC/IEEE 29148:2018](https://www.iso.org/standard/72089.html)、[ISO/IEC 25010:2023](https://www.iso.org/standard/78176.html)

从 [SKILL.md](skills/atlas/SKILL.md) 选择任务，按需查阅[建档与增量同步指南](skills/atlas/references/sync.md)、[单页与多文件示例](skills/atlas/references/templates.md)、[存量接入指南](skills/atlas/references/adoption.md)和[漂移核对与架构评审指南](skills/atlas/references/review.md)。

## 装好后怎么用

| 可以这样提问 | 预期结果 |
| --- | --- |
| 按 Atlas 从零搭建本项目的架构文档。 | 选择必要的章节，记录结构、公开约定、实现依据和验证缺口。 |
| 按 Atlas 接入现有文档，保留已有入口。 | 映射现有资料，合并重复说明，核对引用与迁移范围。 |
| 按 Atlas 根据这次 PR 同步架构文档，记得核对调用方。 | 追踪变更及引用，更新受影响的章节并验证导航。相同输入下再次同步，文件应保持不变。 |
| 按 Atlas 核对接口和架构文档的漂移。 | 从文档查证据，从实现反查遗漏，并区分文档漂移、实现缺陷、验证缺口和待确认的冲突。 |
| 按 Atlas 评审当前导出流程，用户能看到失败原因并重试吗？ | 沿客户端和任务执行路径核对可观察结果，区分已证实的缺陷与验证缺口，说明未核对的分支。 |
| 按 Atlas 评审这个 PR，哪些风险会阻止合并？ | 追踪调用方与依赖，评估兼容性、质量风险和生效要求，给出建议及复验条件。 |

建议在实现完成后请求同步，在合并前做只读核对。Atlas 按调用执行，安装后不会自动监听文件或配置 CI。实现违反生效契约时，保留原有承诺并报告偏差。

## 架构概览

开发者和 AI Agent 使用 Atlas 建立并同步架构文档。维护者在 `skills/atlas/` 集中维护技能指令和参考资料。宿主负责选择技能并执行工作流程，各平台的适配层负责发现和注册。

`SKILL.md` 与四份参考指南统一使用英文维护。Atlas 按用户指定的语言编写文档和评审报告，用户未指定时沿用项目惯例。

| 使用方 | 入口与职责 |
| --- | --- |
| Codex | 从安装目录读取 [SKILL.md](skills/atlas/SKILL.md) 及参考资料。[agents/openai.yaml](skills/atlas/agents/openai.yaml) 提供展示与调用设置。 |
| Claude | 仓库的 `.claude-plugin/marketplace.json` 指定插件根目录，`.claude-plugin/plugin.json` 标识分发同一技能目录的插件。 |
| DeepSeek Harness（DSH） | 读取 [package.json](package.json) 中的 `dsh.bundle.patch`。[根目录的 Cordis 补丁](cordis.patch.yml) 指向 `@suwuee/atlas`。加载器以补丁所在目录为基准解析 `exports["."]`，然后调用[适配器](dsh/index.js)的 `apply(ctx)`。 |

补丁放在包根目录，确保加载器与 Node 解析到同一入口。按当前导出配置，若把补丁移入 `dsh/`，加载器就会去查找 `dsh/dsh/index.js`。

DSH 适配器依赖 Node 内置模块和宿主的 `skills` 服务。开发校验使用 `yaml` 解析元数据、`marked` 提取 Markdown 链接、`github-slugger` 生成标题锚点。[package.json](package.json) 声明的兼容范围为 `engines.dsh` = `>=0.3.0-rc.1 <0.4.0-0`。宿主验证结论仅适用于实际核对过的 DSH 版本与交付包。

## 接口契约

| 边界 | 预期行为 | 验证方式 |
| --- | --- | --- |
| 技能 | `atlas` 按请求建立或更新文档，保留无关内容与生效要求。漂移核对和评审默认只读。 | 对照[技能规则](skills/atlas/SKILL.md)比较同步前后的文件，核实受影响的描述、导航和重复执行时文件是否保持不变。 |
| DSH 注册 | `inject` 包含 `skills`。每次 `apply(ctx)` 调用一次 `ctx.skills.register`，并返回其注销函数。注册内容包括 `name`、`description`、可选的 `whenToUse`、`source: 'bundled'`、Markdown 正文，以及指向包内技能目录的 `resourceBase`。 | `scripts/skill-contract.mjs` 的 `checkRegistration` 加载包的公开入口，通过模拟注册服务核对结果。 |
| 交付包 | `main` 和 `exports["."]` 指向同一适配器。`files` 包含根目录补丁、适配器、语言资源、图标、技能、各宿主插件清单、双语 README 和许可证。npm 清单、锁文件、Claude 插件与 Codex 插件的版本一致。 | `scripts/check-pack.mjs` 检查解包后的文件，并与源码中的元数据核对。 |
| DSH 市场 | 格式版本为 `1`。每个版本只对应一个来自包仓库 HTTPS 地址的非零、40 位或 64 位小写十六进制 Git SHA（SHA-1 或 SHA-256）。最新版本条目记录版本号、DSH 兼容范围、以 Unix 秒计的提交时间和双语元数据。 | `scripts/update-marketplace.mjs` 拒绝将已登记版本改指其他 SHA。`scripts/check-pack.mjs --release` 验证索引指向的提交及其打包结果。 |

`name`、`description` 和可选的 `whenToUse` 使用非空单行 YAML 字符串，可用纯文本或成对引号，避免转义序列。行尾注释前留空白。正文中需要保留空格紧跟 `#` 的内容时，请给整个字段值加引号。冒烟检查与打包校验均将注册值与标准 YAML 解析结果比对，并要求描述长度为 41–1024 个字符。

## 分发与安装

| 面向 | 说明与安装 |
| --- | --- |
| Claude 插件市场 | 仓库在 GitHub 可用后，依次执行 `/plugin marketplace add suwuee/atlas` 和 `/plugin install atlas@suwuee`。 |
| DSH | 本地安装时，在 Plugins > Add plugin 选择**仓库根目录**，或将其绝对路径传给 `plugin_manager install_bundle`。安装已推送的 Git 提交时使用 `git+https://github.com/suwuee/atlas.git#<commit>`。[市场索引地址](https://raw.githubusercontent.com/suwuee/atlas/main/marketplace/index.json)虽已发布，但 DSH `0.3.0-rc.2` 无法读取仓库的 64 位 SHA-256 提交；兼容性解决前请使用本地目录或 Git 安装。 |
| OpenAI Codex | 先执行 `codex plugin marketplace add suwuee/atlas` 添加仓库市场，再执行 `codex plugin add atlas@suwuee` 安装。若只引入技能，将完整 `skills/atlas/` 目录复制到项目的 `.agents/skills/atlas/` 或用户的 `~/.agents/skills/atlas/`。 |
| 手动引入 | 将 `skills/atlas/` 复制到项目技能目录（`.agents/skills/` 或 `.claude/skills/`），记录提交号和技能目录哈希。 |

### 刷新本地 DSH 注册内容

每次调用 `apply(ctx)` 时，适配器都会读取 `SKILL.md` 并注册当时的正文快照。若本地链接安装后修改了文件，加载的仍是旧指令，先核对实际加载目录，再比对已注册正文与工作树正文。`node scripts/apply-smoke.mjs` 输出三份本地 SHA-256 摘要。正文摘要排除文件头元数据并保留原始换行符。指令摘要覆盖完整的 `SKILL.md` 和四份指南，包含文件路径及原始字节。检查器摘要覆盖生成评测试验和判定评分表的脚本，换行符统一归一化。该命令不会读取当前 DSH 配置中的注册内容。

在开发用的独立配置中重新激活插件，触发重新注册，再加载 `atlas` 核对正文。若宿主未提供重载选项，可在该配置中重新安装本地插件。体验期间版本号固定，无法据此区分每次编辑。

## 校验

```
npm ci --ignore-scripts
node scripts/check-json.mjs
node scripts/apply-smoke.mjs
node --test scripts/skill-contract.test.mjs scripts/update-marketplace.test.mjs evals/review.test.mjs evals/sync.test.mjs
node scripts/check-pack.mjs
```

这些命令与 `.github/workflows/ci.yml` 一致。工作树和解包后的交付物都要检查主文件和四份指南是否保留标题与示例之外的正文、主文件是否直接链接四份指南，以及本地链接与锚点是否有效。打包校验还会比对指令摘要，检查包内两份 README 是否直接链接 `SKILL.md`，并将其中的 DSH 兼容范围与包清单逐一比对。

核对市场索引历史时请使用包含完整历史的 Git 检出。CI 还会对照 PR 基线或推送前的分支提交检查索引。首发前使用空索引，开发期间可以保留上一发布版本。回归测试覆盖包入口、可选与非法注册字段、重新注册、断链、兼容声明过期，以及临时 Git 远端的发布验证。

自动检查结果以目标提交对应的 CI 记录为准。本地验证需注明源码版本、未提交改动、环境与实际命令。宿主注册、线上市场安装和隔离发布演练分别记录。

### 技能行为验收

在源码仓库运行 `node evals/sync.mjs prepare`，验证小项目的首次建档、存在契约偏差时的增量同步和重复同步。运行 `node evals/sync.mjs workspace`，验证配置变化能否追踪到其他包的调用方。工具检查改动范围、文档入口和链接，评估者核对描述与实际行为。

运行 `node evals/review.mjs prepare` 生成独立的只读评审案例。源码仓库中的 `evals/README.md` 说明评测流程，`evals/results/README.md` 汇总各次评测。引用结果前，请比对 `apply-smoke.mjs` 输出的指令摘要、检查器摘要和实际受测输入；指令或检查器变化后，原记录不再匹配。CI 校验工具本身，模型行为需要单独实测。

## 发布

Atlas 在集中体验期间和每次发布时使用当前发布版本。改动统一记入 `CHANGELOG.md` 的“未发布”章节，后续发布再递增版本号。

发布前核对 `package.json`、`package-lock.json`、`.claude-plugin/plugin.json` 和 `.codex-plugin/plugin.json` 中的版本是否一致。源码提交需包含所有必要文件，首次发布时一并提交 `plugins` 为空数组的 `marketplace/index.json`。从干净检出的候选提交完成校验后，将源码推送到 `main`。只有目标 DSH 版本能够读取仓库的提交格式时才更新 DSH 市场索引；当前限制见“分发与安装”的 DSH 行。再将源码的完整提交 SHA 传给索引生成器。

```
node scripts/update-marketplace.mjs <40位或64位十六进制发布提交SHA>
node scripts/check-pack.mjs --release
```

两条命令都会获取远端 `main` 的完整历史，保留各版本的登记顺序和首次有效登记的 SHA，并对照源码提交核对仓库地址、DSH 兼容范围和提交时间。待发布索引仅允许在首位新增本次验证的版本。误填不存在的 SHA 时，校验会拒绝该条目，修正或移除后可重新验证。打包校验还会对照索引首个版本的源码核对双语名称和说明。发布模式从该提交打包。

校验通过后，单独提交并推送索引。确认已发布的索引指向验证过的 SHA，记录版本、SHA、环境和验证结果。已发布的内容发生变更时，用新版本登记新的 SHA。

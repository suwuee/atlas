# Changelog

## 0.2.0（2026-12-13）

- 触发面：description 中英双语、关键词前置、负向边界（Not for standalone ADR authoring / generated API reference）。
- 存量接入与规模规则：`references/adoption.md`（盘点 → 映射 → 去重 → 归档 → 只补缺口；小仓 / 大仓 / 多仓分层；不适用判定）。
- L1 同位主题：外部系统、NFR、约束、横切关注点明确排除并以链接登记；术语表建议必建。
- ADR 接口：位置、编号不可变、supersede、索引与引用规则写入 SKILL.md。
- 模板：顶部目录；锚点规则按层化（L1/L3 结构事实带锚点，L2/L4 用链接 / 命令 / 测试名）；L1–L4 统一 `owner / last-verified / status` 行；示例 api 锚点改为可印证来源（compose 端口映射）。
- 完成判据扩展：L3 扩展点指向代码入口、L4 验收齐全。
- 打包：LICENSE 随 dsh 包分发（npm 只自动收包根）；dsh/README 自包含不指包外；注册正文去除 frontmatter 后首空行。

## 0.1.0（2026-12-13）

- 首个版本：四层方法论、三条纪律、从零搭建与漂移核对、四层模板与 acme-orders 贯通示例、C4 消歧与术语约定、Claude / DSH 双市场打包、整树扇出与 CI 基础闭环。

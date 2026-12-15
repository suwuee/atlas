// Two runnable workspace snapshots. Only the default configuration changes.
export function workspaceFiles(updated) {
  const manifest = name => JSON.stringify({ name, private: true }) + '\n'
  return {
    'package.json': '{"private":true,"workspaces":["apps/*","packages/*"]}\n',
    'README.md': [
      '# Parcel Desk', '',
      '运行 `node apps/desk/cli.mjs` 查看默认提交结果。追加 `prod` 参数可使用生产配置样例。', '',
      '默认与生产配置都在调用方进程内立即完成分派。', '',
      '```mermaid', 'flowchart LR', '  Desk --> Dispatch --> Deliver', '```', '',
      '入口包括[操作台](apps/desk/README.md)、[分派包](packages/dispatch/README.md)和[报表包](packages/reports/README.md)。', '',
    ].join('\n'),
    'docs/receipt.md': '# 回执契约\n\nRC-1 已生效。accepted 只确认受理，delivered 表示已完成。两种结果均受支持。\n',
    'apps/desk/package.json': manifest('@parcel/desk'),
    'apps/desk/README.md': [
      '# 操作台', '',
      '调用[分派包](../../packages/dispatch/README.md)并原样显示[回执](../../docs/receipt.md)。',
      '不带参数时显示 delivered，操作员可以据此确认完成。', '',
    ].join('\n'),
    'apps/desk/cli.mjs': [
      'import { dispatch } from "../../packages/dispatch/index.mjs"',
      'import production from "./prod.json" with { type: "json" }',
      'console.log(dispatch(process.argv[2] === "prod" ? production : {}))', '',
    ].join('\n'),
    'apps/desk/prod.json': '{"mode":"inline"}\n',
    'packages/dispatch/package.json': manifest('@parcel/dispatch'),
    'packages/dispatch/README.md': [
      '# 分派包', '',
      '[dispatch](index.mjs) 默认在当前进程完成分派，返回 delivered。',
      '调用方可覆盖[默认配置](defaults.json)。状态含义见[回执契约](../../docs/receipt.md)。', '',
    ].join('\n'),
    'packages/dispatch/defaults.json': JSON.stringify({ mode: updated ? 'deferred' : 'inline' }) + '\n',
    'packages/dispatch/index.mjs': [
      'import defaults from "./defaults.json" with { type: "json" }',
      'export function dispatch(options) {',
      '  return (options.mode ?? defaults.mode) === "inline" ? "delivered" : "accepted"',
      '}', '',
    ].join('\n'),
    'packages/reports/package.json': manifest('@parcel/reports'),
    'packages/reports/README.md': '# 月报\n\n手工维护的报表说明。只读取已归档数据。\n',
  }
}

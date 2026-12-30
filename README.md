# 商业分析工具包（dsh-business-analysis-kit）

DSH 的商业分析插件（v0.3.0）：方法型 + 计算型 + 免费公开数据连接器 + Web 分析工作台 + 选中文本翻译 + 多格式报告导出。

## 包含内容

- **方法技能 `business-analysis`**：按需加载，定义分析流程、框架选择、工具用法、报告结构与质量规则。
- **六个确定性计算工具**（纯函数、不联网）：
  - `business_financial_ratios`：流动性、偿债能力、盈利能力、运营效率、成长性共 19 项财务比率。
  - `business_market_size`：自上而下估算 TAM / SAM / SOM，支持可选增长预测。
  - `business_scorecard`：加权评分卡，输出归一化权重、总分、评级、最强/最弱项。
  - `business_dcf_valuation`：DCF 估值，含终值、每股价值（可选）与 5×5 敏感性表。
  - `business_break_even`：盈亏平衡销量/收入、目标利润、预期利润与安全边际。
  - `business_unit_economics`：LTV、LTV/CAC、CAC 回收期（订阅型业务模型）。
- **世界银行开放数据连接器**：
  - `business_macro_data` 调用免费的 World Bank Open Data API（无需 API Key）。
  - 先用 `mode: "catalog"` 查看 16 个常用指标的别名与代码，再读取 1–5 个国家、1–5 个指标的观测值。
  - 结果包含来源、指标代码、获取日期、数据年份与单位提示。
- **报告导出工具 `business_report`**：把结构化报告写入当前会话工作区根目录，支持 Markdown、JSON、Word（.docx）、PowerPoint（.pptx）、Excel（.xlsx）。
- **Web 分析工作台**：在 DSH 左侧边栏点击 **商业分析 / Business analysis** 打开全局面板，包含：
  - 总览、财务比率、市场规模、评分卡、DCF 估值、盈亏平衡、单位经济、宏观数据、报告导出。
  - 表单输入、即时计算、KPI 卡片、表格、宏观数据条形图与报告预览。
  - 计算结果保存在浏览器 localStorage；报告可一键下载为 Markdown / Word / PowerPoint / Excel / JSON。
- **连接器扩展点**：Host 服务 `businessAnalysis`，内置 `worldbank` 提供方；其他连接器插件可继续注册。
- **选中文本翻译**：在 DSH 对话中选中英文单词、句子或段落，浮条里的 **翻译** 会通过本地 DSH Host 调用 Bing 匿名翻译；单词还会优先使用有道词典返回音标与更完整的词义。翻译中与失败均有可读状态，任意左键点击或按 `Esc` 关闭译文浮层。
- 中英文界面与插件标题/描述、原创图标。

## 截图与演示

![商业分析工作台演示（6 个真实界面画面）](docs/demo-workbench.gif)

以上动图约 18 秒，按顺序展示：总览 → 财务比率 → DCF 敏感性 → 世界银行宏观数据 → 报告导出 → 7 个模块计算完成。全部画面来自 v0.2.0 在真实 DSH 桌面窗口中运行的界面，仅添加了步骤字幕。

- 静态截图（共 11 张，均位于 `docs/screenshots/`）：[总览](docs/screenshots/01-overview.png)、[财务比率输入](docs/screenshots/02-finance-inputs.png)、[财务比率结果](docs/screenshots/03-finance-results.png)、[DCF 结果](docs/screenshots/04-dcf-inputs.png)、[DCF 5×5 敏感性表](docs/screenshots/05-dcf-sensitivity.png)、[世界银行宏观数据](docs/screenshots/06-macro-data.png)、[单位经济](docs/screenshots/08-unit-economics.png)、[7 个模块计算结果总览](docs/screenshots/09-overview-calculated.png)、[报告导出](docs/screenshots/10-report-export.png)、[报告生成与保存提示](docs/screenshots/11-report-downloaded.png)
- 演示视频（MP4）：[docs/demo-workbench.mp4](docs/demo-workbench.mp4)
- 示例报告：[docs/samples/business-analysis-demo-report.docx](docs/samples/business-analysis-demo-report.docx)（由工作台实际下载，包含 7 个分析模块、9 张表和世界银行数据）

## 适合谁

同一版本同时面向以下五类用户，不按用户类型设置功能门槛：

- **个人分析师 / 咨询顾问**：快速完成财务比率、市场规模、DCF、盈亏平衡、单位经济和评分卡，并导出报告初稿。
- **中小企业管理团队**：无需接入 ERP 或购买财务 SaaS，手动输入数据即可做经营分析、定价与方案比较。
- **DSH 生态开发者 / 重度用户**：把商业分析变成可重复的 Agent + Skill + Tool 工作流，并可继续扩展数据连接器。
- **普通 DSH 用户 / 泛知识工作者**：可按示例和模板完成轻量分析；涉及财务假设时需要先理解基本口径。
- **投资 / 并购 / 尽调团队**：适合早期筛选、定量假设检验和情景对比；正式尽调仍需要专业数据源、审计与合规流程。

## 安装

在 DSH 插件页添加本仓库，或在 DSH Market 收录后一键安装。也可以使用 DSH CLI：

```sh
npx @deepseek-ai/dsh plugin --profile web add github:gyf1995/dsh-business-analysis-kit
```

请将 `web` 替换为你实际使用的 DSH profile 名称。安装后确认「商业分析工具包」已启用；如页面已打开，刷新或重新启用插件以加载最新客户端。首次使用可从 **商业分析 → 总览 → 财务比率 → 载入示例** 开始。

## 使用

### 在对话中使用

安装后，在对话中直接描述需求即可，例如：

- “用商业分析插件评估一下某连锁咖啡市场，给出市场规模估算和进入建议。”
- “根据这些财务数据计算比率并解读：……（粘贴数据）”
- “用 10% 的 WACC、8% 的五年增长率和 2% 的永续增长率给这家公司做 DCF，并做敏感性分析。”
- “对比中国和美国的 GDP 增长率（2016–2024）。”
- “把以上分析整理成一份 Word 报告并保存到工作区。”

Agent 会按需加载 `business-analysis` 技能并调用对应工具。

### 在 Web 工作台中使用

1. 安装并启用本插件后，重新加载 DSH 页面（客户端模块热更新可用时无需手动重载）。
2. 在左侧边栏底部（「财务」「经营」旁边）点击 **商业分析** 图标，或在插件页确认「商业分析工具包」已启用。
3. 在左侧导航选择计算器，输入数据后点击 **计算**；每个页面提供 **载入示例** 方便试用。
4. 打开 **宏观数据**：输入 ISO3 国家代码与指标别名/代码，点击 **获取数据**。
5. 打开 **报告导出**：填写标题、摘要，选择格式后点击 **下载报告**。报告会包含所有已计算的模块。

### 翻译选中的文本

1. 在 DSH 对话中选中英文单词、整句或段落（行内代码也可以）；选区旁会浮现 **引用文本** 工具条。
2. 点击工具条中的 **翻译**。译文会显示在选区附近；翻译过程中显示加载状态。
3. 左键点击译文或页面其他位置，或按 `Esc`，浮层会自动消失。单词和句子分别以“词义”和“翻译”为标题展示。

## 数据、隐私与限制

- 手动计算只使用输入的数据，不联网、不上传。
- 宏观数据通过本地 DSH Host 访问 `https://api.worldbank.org/`；不发送用户输入之外的任何信息。World Bank 数据可能滞后 1–2 年，且不做币种换算或通胀调整。
- 选中文本翻译仅在你点击 **翻译** 时，通过本地 DSH Host 发送选中的文本：整句/段落发送到 Bing 匿名翻译服务；英文单词还会先查询有道词典以返回音标和词义，查询失败时回退到 Bing。两项服务均不需要 API Key，也不会发送整页内容。
- 工作台结果保存在当前浏览器；在对话中调用工具产生的结果写入会话（取决于工具调用日志），不会自动出现在工作台表单中。
- DCF、市场规模、单位经济等结果依赖输入假设；请阅读工具/工作台给出的假设、敏感性表和免责声明。
- 当前确定性工具覆盖上述六类；PEST、波特五力、SWOT 等定性框架由 Agent 按技能中的方法完成。
- 输出为分析辅助，不构成投资、法律或审计意见。

## 连接器扩展点（给后续开发者）

连接器插件注入 `businessAnalysis` 服务并注册提供方元数据：

```js
export const inject = ['businessAnalysis']

export function apply(ctx) {
  ctx.effect(() => ctx.businessAnalysis.registerProvider({
    id: 'my-data-vendor',
    name: 'My data vendor',
    description: 'Company financial statements',
    capabilities: ['financials'],
  }))
  // 连接器自己负责凭据、请求，以及模型可见的工具（例如 MCP 工具或 defineTool 工具）。
}
```

当前内置提供方：`worldbank`。`listProviders()` 返回已注册提供方的元数据。

## 开发与测试

在包目录运行：

```sh
pnpm install
node tests/run.mjs
node build.mjs      # 重新生成 client.js（由 src/calc + src/format + src/client 拼接）
node --check client.js
```

依赖：`docx`、`pptxgenjs`、`exceljs`、`jszip`（Host 侧生成 Office 报告）。`pnpm-workspace.yaml` 设置 `nodeLinker: hoisted`，与 DSH desktop profile 的依赖布局一致。

## 作者与支持

- 作者：花云
- 联系邮箱：15033649604@163.com
- GitHub 仓库：<https://github.com/gyf1995/dsh-business-analysis-kit>
- 问题反馈：<https://github.com/gyf1995/dsh-business-analysis-kit/issues>

## 免费与开源

本插件采用 **MIT License**，见 [LICENSE](LICENSE)。作者花云承诺：本插件**永久免费、公开源代码**，不设付费版本或功能锁。MIT 允许在保留版权与许可声明的前提下使用、修改、再分发和商用，因此“永久免费”是项目层面的公开承诺，不是 MIT 许可证用来禁止他人收费的条款。DSH 运行环境本身的模型/账号费用由用户的 DSH 部署决定，与插件无关。

## 发布前

- 代码已推送到公开仓库 <https://github.com/gyf1995/dsh-business-analysis-kit>（`main` 分支）；仓库 About 已添加 `dsh-plugin`、`deepseek-harness`、`business-analysis`、`finance`、`world-bank` topics。
- 在 README 或仓库简介中补充作者背景简介（当前【待补充】）。
- 确认发布元数据：`license` 为 `MIT`、`author` 为 `花云`，根目录 `LICENSE` 已加入；如更换许可证，请同步更新 `LICENSE` 与 `package.json`。
- 确认 `client.js` 已重新构建并包含在 `files` 中。
- 确认 `engines.dsh` 与运行版本兼容（当前 `^0.4.0-rc.2`）。
- 生成插件索引 JSON 并托管到 https 静态主机。

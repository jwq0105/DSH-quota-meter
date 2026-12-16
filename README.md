# DSH-quota-meter
Add a line at the bottom of the Deepseek Harness window showing the current session's usage and the remaining balance.


# Session consumption and balance meter

Adds one reading to the composer statistics row below the message input in a DSH session:

- **Session ≈¥1.23** — estimated balance consumed by the current session. The figure comes from the session's provider-reported token usage priced with DeepSeek's official price list.
- **Balance ¥12.34** — actual remaining available DeepSeek account credit, summed per currency across topped-up wallets and positive granted wallets.

Click the reading to open a panel with the token breakdown behind the estimate, the pricing date, the available credit with topped-up and granted wallet rows, the last update time, a refresh action, and a link to the Platform usage page. The reading updates as steps settle. The balance refreshes after the session consumes tokens (throttled to at most one read every eight seconds), every 60 seconds while the page is open, and when the account UI reports a change or refresh. A failed refresh keeps the last known balance and marks it stale in the pill.

## How the estimate is calculated

The Host half registers the `quotaMeterCost` session projection (see [`cost.js`](cost.js)). It folds the session log's durable usage facts:

- `assistant/message` and `assistant/attempt` settlements carry provider-reported token usage and the provider/model route;
- `compaction/summary` contributes its logged summarisation usage;
- `llm/retry-started` ends the replacement scope so a retried attempt adds its own usage.

Each priced call uses its provider/model route and its settlement-time peak band. Only `deepseek-account` and `deepseek-official` routes with a known model id are priced; other routes or unknown model ids are counted as unpriced tokens and flagged in the panel instead of being silently treated as zero.

### Price card checked on 2026-12-16

Official list prices, currency units per 1M tokens (off-peak / peak):

| Model | Currency | Cache hit | Cache miss | Output |
|---|---|---|---|---|
| `deepseek-flash` | CNY | 0.02 / 0.04 | 1 / 2 | 4 / 8 |
| `deepseek-v4-pro` | CNY | 0.15 / 0.30 | 4.5 / 9 | 13.5 / 27 |
| `deepseek-flash` | USD | 0.003 / 0.006 | 0.15 / 0.30 | 0.60 / 1.20 |
| `deepseek-v4-pro` | USD | 0.022 / 0.044 | 0.66 / 1.32 | 1.98 / 3.96 |

Sources:

- <https://api-docs.deepseek.com/zh-cn/quick_start/pricing>
- <https://api-docs.deepseek.com/quick_start/pricing>

The legacy ids `deepseek-v4-flash` and `deepseek-v4-flash-vision-exp` use the Flash rates, matching the pricing page's note that they are served by the Flash model and billed at its price. Cache writes are priced at the cache-miss rate. When the account's wallet currency is known, the estimate uses that currency (the first positive wallet, otherwise the first wallet). While the currency is unknown — before the first balance read, when signed out, or when using an API key only — the reading shows both the CNY and USD estimates. The balance itself is always listed per wallet currency.

Peak time is Beijing time (UTC+8), Monday through Friday 09:00-12:00 and 14:00-18:00, excluding mainland China's announced public holidays. All other time, including weekends and holidays, is off-peak. Holiday periods for 2024-2027 are built in from the State Council announcements:

- <https://www.gov.cn/zhengce/content/202310/content_6911527.htm>
- <https://www.gov.cn/zhengce/content/202411/content_6986382.htm>
- <https://www.gov.cn/zhengce/zhengceku/202511/content_7047091.htm>
- <https://www.gov.cn/zhengce/zhengceku/202611/content_7085102.htm>

## Limitations

- **The session figure is an estimate, not a bill.** Actual charges follow the Platform. Price changes, promotions, model routing, rounding, and non-model charges can make the Platform bill differ.
- **Auxiliary calls without logged usage are excluded.** The session log records the route and request of session-title generation and DeepSeek web-search LLM requests but not their usage, so those costs are not included. Subagent child sessions have their own session logs and are not summed into the parent session. Non-model charges (for example direct Search/Fetch API calls, OCR, speech, or file parsing outside what is folded here) are not included.
- **Usage is per session.** Other sessions in the same workspace are not summed. A new session starts from zero.
- **Only known DeepSeek routes and model ids are priced.** Unknown routes or model ids are reported as unpriced tokens, and a session containing only unpriced usage shows `—` instead of a misleading zero amount.
- **The price card and holiday table are fixed at build time.** Prices were checked on 2026-12-16 and holiday periods cover 2024-2027. After those dates, weekday peak detection still works but unrecognised future holidays are treated as normal weekdays.
- **The balance needs a signed-in DeepSeek account.** API-key-only installations still show the session estimate but mark the balance as unavailable. Shared or non-owner views cannot read the account balance.
- **The Host projection is required for the estimate.** Without it, the reading shows `—` while the balance can still appear.

## Packaging and publishing

The bundle is installed from a local directory and keeps the local name `@local/quota-meter` with `private: true`. To publish it under your own package name, change the `name` in `package.json`, the loader `id` at the top of `client.js`, and the row `name` in `cordis.patch.yml`, then remove `private`. The session-projection key `quotaMeterCost` is independent of the package name.

## Installation Method
After extraction, you can install it by selecting the extracted folder in DSH under Plugins → Add Plugin. Versions already installed and enabled in the current profile will remain unaffected.

Licensed under the MIT License. See [LICENSE](LICENSE).

## 中文说明

在消息输入框下方的统计行增加一条实时读数：

- **本会话消耗 ≈¥1.23**：当前会话消耗余额的估算值，按会话日志中模型报告的 token 用量与 DeepSeek 官方价目表（含峰谷价）计算。
- **余额 ¥12.34**：DeepSeek 账户当前剩余的可用额度，按币种合并充值余额与正数的赠金余额。

点击读数可展开面板，查看估算所依据的 token 明细、价目日期、可用额度以及充值余额与赠金余额、最近更新时间、刷新按钮和平台用量页面链接。读数随每步结算更新。余额在会话产生 token 消耗后刷新（最多每 8 秒一次），页面打开期间每 60 秒刷新一次，并在账户界面发出变化或刷新事件时刷新。刷新失败时保留上次余额并在读数中标记为未更新。

账户币种未知时（尚未读取余额、未登录或仅使用 API Key），估算会同时显示人民币与美元金额；币种已知后只显示对应币种。余额始终按钱包币种分别显示。

估算口径：

- 计入会话日志中 `assistant/message`、`assistant/attempt` 的模型用量，以及 `compaction/summary` 的压缩摘要用量；`llm/retry-started` 之后的另一次尝试会单独累加。
- 按调用发生时的 provider/model 与北京时间峰谷档位计价。仅对 `deepseek-account`、`deepseek-official` 路由及已知模型 id 计价；其他路由或未知模型记为“未计价”，面板中会提示。
- 价目表核对于 2026-12-16，峰谷时段为北京时间周一至周五 9:00-12:00、14:00-18:00，周末与中国法定节假日为谷时；2024-2027 年节假日已内置，之后的未识别节假日按普通工作日处理。
- 官方价目表、峰谷规则与节假日来源见上文英文部分。

限制：本会话消耗是**估算而非账单**，实际扣费以平台为准；未记录用量的辅助调用（如会话标题生成、DeepSeek 网页搜索请求）、子代理子会话和非模型费用不计入；仅统计当前会话，不汇总同一工作区的其他会话；仅使用 API Key 时余额不可用；未知模型不会按 0 元伪报。

## 安装方式
解压后，在 DSH 的 插件 → 添加插件 中选择解压出来的目录即可安装。当前 profile 中已经安装并启用的版本不受影响。

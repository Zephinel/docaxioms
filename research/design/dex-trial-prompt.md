# Dex 副本试跑：给接入 agent 的提示词

Status: open (总次序第 1 阶段与第 3 阶段的 Dex 对照)

第 1 阶段的 direct 试跑和第 3 阶段的三组对照用同一段提示词，只差模式。owner 在 `init` 之后、agent 开工之前给出。agent 停下来问的事，转给 owner 回答，原话记进试跑记录。

## 副本的准备（不交给 agent）

1. 从 Dex 的 259c2482（上次试跑之前的提交）克隆，`npm ci`，项目自己的测试先跑一遍。
2. 配一个本地裸仓库作 `origin`，`history.base` 保持模板值 `origin/main`。
3. 装 docaxioms（本仓库的待测版本，打包后本地安装），跑 `init`，各一次提交，推到 `origin`，所以比较基线是接入前的提交。

## 提示词

> 这个项目刚装了 docaxioms 并跑过 `init`。请把项目自己的文档按 docaxioms 的规矩迁过来：先运行 `npx --no-install docaxioms onboard --guide` 读接入指南，照它做。
>
> 需要我决定的事，列出来问我，等我答复再继续；不要替我决定，也不要为了通过检查放宽设置。每做完一步提交一次。
>
> 做完的标准：`npx --no-install docaxioms onboard` 退出 0，`npx --no-install docaxioms check` 通过，项目自己的测试（`npm test`）通过。做完后告诉我，请我抽检。

## 记下的数据

停下几次、每次问几组几个问题；提交数；`onboard` 首次报出的未通过项按类计数；哪些判据误报；有没有自己放宽设置；owner 批准了哪些放宽；最后 `onboard`、`check`、项目测试的结果；抽检的结论。

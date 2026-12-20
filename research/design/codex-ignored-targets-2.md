# codex：缺陷 13、30 方案第 2 轮

**方案主体可行，有两处表述必须收窄。**

1. **`missing` 可以沿用，包括锚点 pin。** `pins.mjs:211–218` 已有共同的缺失分支。保持相同记录结构（不带 `path`），依赖图、gate、`impact`、`pin --write` 和自检均能正确处理。`retire` 保持原判定即可。
2. **`update` 和 `codeToDocs` 可以留作已知边界。** 删掉“真发生时，入口链到它，13 的链接检查会报”的保证。`manage.mjs:465–484` 不保证入口链接新增的 core 文件。两者都只有存在受检链接时才由 13 发现。
3. **GUIDE 原句可作为验收规范，但须注明检查边界。** 建议写成 `A link inside the repository points to a file or folder that exists in a clean checkout too. The check accepts new files that version control does not ignore.` 否则容易把通过检查理解为已证明干净检出可用（A6）。
4. **A6 实现细节。** `check.mjs:275–282` 的 `collect` 已过滤 profile 忽略位置。新查询必须保留过滤前的 Git 读取缺口，否则可能把未知误判为没有。

30 的批量预检可行，`git.mjs` 已支持所需参数和标准输入。

仅静态核对 `ce9ad96`，未运行测试。

**AGREE — 删掉 `update` 的兜底保证，补明 GUIDE 的检查边界，保留原始 Git 读取缺口。**

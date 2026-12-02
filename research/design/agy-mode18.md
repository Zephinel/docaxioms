已读 `mode-brief17.md`、`agy-mode17.md`、`pi-mode17.md`、`mode-brief18.md` 与 `mode-agreed.md`，并对照 `main` 分支源码（重点核对了 `src/profile.mjs:116-149`）检查完毕。**§3 与 §5 全部同意**；在 **“有没有基线”第 1–2 条（`usableProfile()` 对坏字段返回删键对象而非 `undefined`）** 和 **§2 第 3 条（删改作用域若溢出到“有基线 profile”分支会放行 `agent` 推翻直管期存量 owner 决定）** 上各抓出一处具体失败输入。

---

## 逐节核对

- **有没有基线**：**第 3、4 条同意**（第 3 条按 id 字面匹配时加词边界 `\b<id>\b`，避免 `D-1` 误中 `D-10`）；**第 1–2 条用 `usableProfile()` 判“是否可用”在 `src/profile.mjs` 下不会对字段类型错返回假值**：
  - **失败输入**：看 `src/profile.mjs:125-149`——`usableProfile(profile)` **只在根值不是对象时才返回 `undefined`**；当 `main` 被误推了 `{"autonomy": "delegated", "budgets": "docs"}`（或 `{"autonomy": 123}`）时，`usableProfile()` 会静默删掉坏键并返回 `{ autonomy: "delegated" }`（真值对象）！结果它被当成“可用”，**根本不进第 2 条的 `git log` 往回找**，而清洗后的基线对象里 `budgets` 已变成 `undefined`（或 `autonomy` 变成缺省 `direct`）→ 下一批把 `budgets` 上限改成 `99999` 或删光预算会被底线 2 静默放过，或离开委托漏检。
  - **修法**：判某次提交的 `docaxioms.json` “可用”写准为 **`isObject(parsed) && profileProblems(parsed).length === 0`**（通过后再调 `usableProfile(parsed)` 去 `null` 键）；凡 JSON 解析失败、非对象或 `profileProblems(parsed).length > 0`，都视为不可用并沿 `git log --format=%H <base> -- ./docaxioms.json` 往回找最近一份零问题的版本（仅当历史里一份零问题的都没有时，若 `<base>` 为对象可用 `usableProfile(parsed)` 兜底防 `TypeError`，否则按没有基线 profile 处理）。
- **§2**：**第 1、2、4 条同意；第 3 条须写明仅作用于“没有基线 profile”那一支**：
  - **失败输入**：项目在直管期已有 5 格存量决定 `D-1..D-10`（空 `By`），后切入 `delegated`（`D-11` 显式写 `By: owner`）并合入 `main`。下一批（**有基线 profile**），agent 新增 `D-12`（`By: agent (D-11)`）并把基线里的 `D-2`（直管期 owner 决定，空 `By`）标为 `superseded by D-12`。在有基线 profile 分支下，新行 `D-12` 本来就必填 `By`（不存在无基线时“留空反而放过”的问题）；若第 3 条“只留：取代显式 `By: owner` 的行必须显式写 `By: owner`”变成全局规则，因 `D-2` 在基线里是空 `By` 而非字面 `"owner"`，`By: agent (D-11)` 就能合法推翻直管期的全部存量 owner 决定。
  - **修法**：明确第 3 条只在**没有基线 profile** 时删去那半句；**有基线 profile** 时照旧按 `mode-agreed.md` §2 执行——基线已有的空 `By` 行算 `owner` 行，本批把它新标为 `superseded` 的行必须显式写 `By: owner`（不许是 `By: agent`）。
- **§3**：**同意**。
- **§5**：**同意**。

结论：有条件一致（条件：① “有没有基线”第 1–2 条按 `isObject(parsed) && profileProblems(parsed).length === 0` 判基线 `docaxioms.json` 可用（而非只看 `usableProfile()` 返回值，因为 `usableProfile` 对 `"budgets": "docs"` 返回删键后的真值对象，会跳过 `git log` 回退并清空该字段底线锁）；② §2 第 3 条限定在“没有基线 profile”分支，有基线 profile 时基线空 `By` 旧行仍算 `owner`、本批新取代它的行必须显式写 `By: owner`）

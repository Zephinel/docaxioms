我已对照 `src/git.mjs`、`src/check.mjs`、`src/pins.mjs`、`src/floors.mjs`、`src/manage.mjs`、`src/impact.mjs`、`src/start.mjs`、`src/garden.mjs`、`src/onboard.mjs` 逐条核过：

- 第 1 节：默认严格覆盖 `status`、`diff`、`ls-files`、`blame`、`hash-object --stdin-paths`、`check-ignore`；无害表含新旧 CRLF 措辞、重命名检测跳过及 renameLimit 配套行、shared index；清除 `GIT_TRACE*`；ignore/attributes/index 失败不算无害。已定位的缺口只归到所点文件；ignore 文件失败归到它决定的目录；其余缺口不定位到具体文件，查询时按“未知”处理。覆盖了 Pi 的 (a) 与 codex 对无害表和缺口类型的意见。
- 第 2 节：列表去重；当前 `ignore` 排出的位置不作为普通清单缺口，基线保护另有规则；单路径判定顺序完整，先已排除，再在清单，再缺口导致未知，最后非当前；`inspectAnchor` 与 `pin --file/--pin` 共用同一判定，`unsearched` 移除，新产生的未知缺口会进入命令列出的缺口。覆盖 codex 对父目录、同级文件和两类忽略范围的关切。
- 第 3 节：在首个检查前通过现有 `hiddenIn` 缓存完成依赖遍历，保留无基线提前返回；其他可能在检查内首次加入缺口的入口（如 `logFiles` 的 `seen`）按规则前移；说明文字不再事后补写。满足 Pi 对懒加载的追问。
- 第 4 节：用路径本身的 `lstat` 加 `inside()` 区分不存在、可读、存在但不可读（越界链接、坏链接、目录、拒绝读取）；后者并入已有的“无法读取”列表，任一入口命中命令时保持不输出；不读项目外内容。
- 小项：`baseOnly` 保留，JSON 在仅缺基线时也带 `reason`，两个文本路径按 `baseOnly` 维持原输出，包括多个基线不同的映射各自产生说明的情况。满足 Pi 的 (b)。
- 测试：每个根因独立测试，覆盖真实拒绝或伪造 git 文本、无法定位警告、同级文件不受牵连、当前 `ignore` 与基线保护并存、CRLF 警告不误报，并锁定可读环境下的旧输出差异。

AGREE

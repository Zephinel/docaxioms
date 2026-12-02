复审固定在 `f058e84`，全程只读，工作区保持干净。**规范轴无发现；需求轴有 1 项 P2。**

**P2：变更清单的可达性说明仍漏掉嵌套文档目录。**

位置：[src/onboarding.md:49](/Users/rexxin/Development/docaxioms/src/onboarding.md:49)。

这里仅要求“文档目录”里的变更清单被入口链接，而第 5 行将该目录定义为 `init.docs`。但默认 [`reachable`](/Users/rexxin/Development/docaxioms/templates/docaxioms.json:3) 同时覆盖嵌套的 `sub/docs/`；[可达性检查](/Users/rexxin/Development/docaxioms/src/check.mjs:753) 不排除 `log` 文件。

内存探针复现：默认配置下，将 `sub/docs/CHANGELOG.md` 与原日志并列加入 `log`，仍报 `unreachable`；补上入口可达的链接后清除。自定义文档目录时也存在同类情况。

**改法**：按实际 `reachable` 范围表述，例如：

> A change list matched by `reachable` must also be reachable from an entry. This includes change lists in nested documents folders. (A3)

首轮其余实质问题已关闭：所有位置的变更清单并列配置；缺失基线时回退 HEAD；普通旧文档归入受守卫覆盖的 `onboarding/`；README 改名避开豁免；既有 history 文件继续保留问 owner 的边界。AD-13 针对未来 `retire` 命令，无须为本次接入路径修改。其余遗留 P3 未发现本轮必须处理的遗漏，全页未发现其他 P1/P2。

验证：只读自检 **1/1 通过**；内存探针通过；`check --report` 退出 **0**，有 GUIDE、README 两条映射 aid。未跑全量 `npm run check`，因为其测试需要写临时夹具，当前沙箱只读。

结论：没有 P1。
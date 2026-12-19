**P0/P1：无。** 二轮的两条 P1 均已解决。

- 自动链接保留可见地址，同意。第 6 节样本与第 9 节同步正确。
- relocate 要求基线和当前摘要均按位置唯一，同意。
- 命名块内的 pin 计入状态，环内互不等待、环外依赖仍须等待，同意。

**GUIDE 有两处措辞需收窄：**

- `After a heading is renamed, the pin still needs the new anchor.` 仅当原锚点失效时才需要改指，显式锚点可能保持不变。
- `a pin whose upstream still waits is refreshed after it.` 应说明环内例外，且等待机制随第 2 步实现，第 1 步合入时不能写成已有保证。

结论：同意
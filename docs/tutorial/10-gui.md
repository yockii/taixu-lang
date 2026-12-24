# 10 GUI 入门

**本章说明**：用随附 GUI 库写一个桌面小工具——配置、建项目、运行、用描述树写界面、发布，以及怎样用重放脚本做
不看屏幕的确定性测试。（样例 [samples/10-ui.tx](samples/10-ui.tx)）

GUI 在太虚里是**外部库**，不进语言核心；它的引擎（像素面、文字排版与光栅、窗口与事件）全部用太虚写成，经外部函数接口
调用操作系统。目前各平台的状况：

| 平台 | 真窗 | 无头运行与重放 |
|---|---|---|
| Windows | 有 | 有 |
| Linux | 有，需要 X 服务器 | 有 |
| macOS | 有，需要图形登录会话 | 有 |

## 取得 GUI 库

发布包与源码仓随附 `gui/src`，与当前编译器版本匹配。发布包中它位于编译器旁，会被自动发现；源码布局也可自动发现。
自定义安装位置时，将 `TAIXU_GUI_ROOT` 设为库的 `src` 绝对路径（设为库所在目录或其仓根时自动改用其下的 `src`）。库说明见 [GUI README](../../gui/README.md)。

程序里以 `gui/` 前缀导入它的模块，例如 `import { appNew } from "gui/app";`。

## 建项目、运行

```sh
taixu init gui mytool
cd mytool
taixu run main.tx
```

`taixu init gui` 写出四个文件：`main.tx`（窗口、文字、按钮与点击计数）、`pkg.tx`（包清单）、`replay.txt`（重放脚本）、
`expected.out`（重放的期望输出）。`taixu run main.tx` 打开一个窗口：点按钮计数加一，关窗后程序打印点击次数。

## 程序的骨架

`main.tx` 的主循环是所有 GUI 程序的样子：

```tx
const app = appNew(defaultSpec("mytool", 240, 140));
onClick(app, BTN, (rec: EventRecord): void => {
        m.count = m.count + 1;
    });
while (app.running) {
    const live: bool = pump(app, 16);
    if (app.dirty) {
        const cv = textCanvasK(m.surface, app.w, app.h, font.handle, 14, app.k);
        render(cv, app.w, app.h, m);
        hitZone(app, BTN, m.btn.x, m.btn.y, m.btn.w, m.btn.h);
        windowPresent(app.hwnd, m.surface);
        app.dirty = false;
    }
    if (!live) {
        break;
    }
}
```

- `appNew` 开窗；没有窗口系统或处于重放时自动改用脚本窗，程序不用分支。
- `pump` 取一条事件并分发给订阅者（`onClick`、`onResize` 等，订阅机制同第 7 章的 `std/events`），至多等 16 毫秒；关窗后
  返回 false。`onClick` 在组件被按下时调用。
- 有变化（`app.dirty`）才重画：画到像素面上，用 `hitZone` 登记按钮当前的位置（真窗的鼠标坐标靠它换成组件），再
  `windowPresent` 交给窗口。
- 坐标与尺寸用与设备无关的像素（DIP）；`app.k` 是窗口的缩放（100 即 100%），绘制面按它开成物理像素。
- 键盘：焦点在输入框等组件上时由它们处理；应用级快捷键用 `onHotkey(app, 修饰键, 键, 回调)`，如
  `onHotkey(app, 0, 'C', …)`，焦点在文字输入组件上时这类可打印键不触发。
- 圆、圆角矩形、多边形、曲线等抗锯齿图形在 `gui/shapes`。

## 用描述树写界面（gui/ui）

上面的写法自己算坐标、自己决定何时重画。组件多了以后，可以改用 `gui/ui`：界面写成一棵描述树，会变的数据放在取值表里，
用户的操作作为动作取出来处理；排版由库完成，每帧只重排、重画有变化的部分。下面是样例 10-ui 的主要部分：

```tx
function view(): Ref<UiNode> {
    return padAll(col([label("点击次数：{n}", 0xC0C8E0), mt(push(BTN, "点我", "add"), 12)]), 16, 16, 16, 16);
}

const vals = valuesNew();
const n = valInt(vals, "n", 0);              // 声明名字，得槽位号
const win = uiOpen("计数器", 240, 140, view(), vals, 0x202040, font.handle, 14)?;
const add = uiActionId(win.ui, "add");
while (win.app.running) {
    const live = pump(win.app, 16);
    while (uiPoll(win.ui)) {                 // 逐个取出动作
        if (uiAct(win.ui) == add) {
            count = count + 1;
            setInt(vals, n, count);          // 只有用到 n 的那行文字会重画
        }
    }
    if (!live) { break; }
    if (win.app.dirty) { uiShow(win); }
}
```

- `{n}` 引用取值表里的名字；名字没有声明、交互组件缺编号或编号重复时，`uiOpen` 返回错误并指出它在树里的位置。
- 节点有 `col`／`row`（排列）、`label`、`push`（按钮）、`field`（输入框）、`check`、`bar`（进度条）、`rule`（分隔线）；`mt`、
  `padAll`、`gap`、`grow`、`showIf` 等函数给节点加样式与显示条件。
- 用前面模板里的 `replay.txt` 重放这个样例，输出是 `点击了 2 次`。

## 发布

```sh
taixu build main.tx --out dist --subsystem=windows
```

`--subsystem=windows` 让 Windows 产物以 GUI 子系统启动，不带出控制台窗口；这样的程序没有继承到标准输出时 `print` 不输出
（父进程交下了输出句柄时照常写出）。它只用于 Windows 目标。

## 确定性测试：重放与定格

GUI 程序可以不看屏幕地测试：用重放脚本代替鼠标与键盘，比对程序输出与画面。

```sh
TAIXU_REPLAY=replay.txt taixu run main.tx                                # 输出应与 expected.out 相同
TAIXU_REPLAY=replay.txt TAIXU_FRAME=2 TAIXU_OUT_DIR=out taixu run main.tx  # 另把第 2 帧存为 out/replay-f2.bmp 等
```

`replay.txt` 每行“帧号 kind target x y”：`1 3 1 0 0` 表示第 1 帧时按下组件 1，`3 6 0 0 0` 表示第 3 帧关窗。kind 的取值即
`gui/components` 的 `EV_*` 常量（1、2 键按下与抬起，3、4 鼠标按下与抬起，6 关窗，7 改变大小，8 输入字符）；只为在输入框
里打字时写字符行即可。帧号是程序 `windowPresent` 的次数。`TAIXU_FRAME=N` 在第 N 帧把画面存成三个文件：`.bmp`（像素）、`.sha256`（像素哈希）、`.txt`
（绘制记录），可以逐字节与预先存好的结果比对。重放时一律用脚本窗与库里嵌入的字体，结果在三个平台上逐字节相同。
设 `TAIXU_SCALE=125`（100..1000）可以按别的缩放重放，不必改脚本。

更多组件（输入框、下拉框、表格、多行文本等）在 `gui/components`，装配事件的函数在 `gui/app`；另见
[五分钟 GUI](../../gui/docs/five-minute-gui.md)。

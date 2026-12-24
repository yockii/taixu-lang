# 更新历史

太虚（Taixu）编程语言、工具链、标准库、GUI 库与编辑器扩展的版本变化，新版在前。每个版本按“不兼容变更、新增、变更、优化、修复、
作废与移除、安全”分类，条目前缀标明所属部分：语言、工具链、运行时、标准库、GUI、编辑器扩展、文档。

- 不兼容变更逐条给出迁移写法；括注里的编号（如 `std.net-async`）是变更注册表的条目，`taixu changes` 可查，全文见
  [docs/ai/toolchain-changes.md](docs/ai/toolchain-changes.md)。兼容承诺见[兼容与弃用政策](docs/compatibility.md)。
- 性能数字都写明机器与口径：“指令数”是退休指令数，不等于耗时；不同机器、不同次运行的倍数不能直接相比。
- beta 阶段语言与工具链仍会变化；下载与各版发布说明见 [GitHub Releases](https://github.com/yockii/taixu-lang/releases)。

## 0.3.0-beta.4 — 2026-12-24

### 不兼容变更

- 标准库：`std/fs` 的 `fsRename` 在 Windows 上目标已存在时改为原子覆盖，与 Linux、macOS 一致，不再返回 `Error`；要保留“已存在即
  失败”，改名前先判断：`if (fsExists(path)) { return err("exists"); } fsRename(tmp, path) catch (e) { return e; };`。目标是目录、或被
  别的程序打开且未共享删除时仍得 `Error`。（`std.fs-rename-replace`）
- 工具链：`--toolchain` 构建（构建脚本与工具链脚本）不再接受 `listGet`／`listPop`／`byteAt` 带 `??`、`catch` 默认值或后缀 `?` 的旧
  写法，与普通构建一样报错并给出改写；可能越界处改用 Try 版，旧 `const c = byteAt(src, i) ?? 0;` 写成
  `const c = byteTryAt(src, i) ?? 0;`，下标确定在界内时去掉默认值。（`lang.list-index-trap` 的过渡期结束）
- 标准库：`std/compress` 的全部导出（`inflate`、`inflatePart`、`zlibDecompress`、`gzipDecompress`、`deflate`／`zlibCompress`／
  `gzipCompress` 及带级别与只写 stored 块的版本、`adler32`、`crc32`）与 `std/image` 的 `decodePng`、`encodePng`、`encodePngWith`
  改为收发 `Bytes`，`PngImage.pixels` 与 `InflatePart.data` 改为 `Bytes`（原先都是元素 0..255 的 `List<int>`）。旧 `const out = zlibDecompress(xs)?;`
  （`xs` 为 `List<int>`）写成 `const out = zlibDecompress(bytesFromInts(xs)?)?;`，仍要列表时用 `bytesToInts(out)`（`std/bytes`）；
  逐字节读写改用 `bytesGet`／`bytesSet`／`bytesLen`。（`std.compress-bytes`）
- 标准库：`std/hash` 的 `sha256Bytes` 改为返回 `Bytes`（原为 `List<int>`）；要列表写 `bytesToInts(sha256Bytes(s))`。（`std.hash-sha256-bytes`）
- GUI：三个后端对产生字符的键（字母、数字、空格、标点，不带 Ctrl／Alt）先发 `EV_KEY_DOWN`（x 为 VK 码），再发 `EV_TEXT`（x 为
  码位），原先只发字符。自己用 `onEvent` 写的文字输入控件改为只从 `EV_TEXT` 取字，并调用一次 `textInput(app, id)` 声明
  （`inputOnKeys`、`taOnKeys` 已自动声明），否则同一次按键会被处理两次；在 `EV_KEY_DOWN` 里处理可打印键的应用级逻辑改用
  `onHotkey`（没有焦点时键事件不再路由给任何控件）。重放脚本里在输入框打字的可打印键按下行改写为字符行。（`gui.text-key-events`）
- GUI：`gui/image` 的 `tryImageFromPixels` 改收 `Bytes`，与 `PngImage.pixels` 一致：`tryImageFromPixels(img.pixels, img.width,
  img.height, x, y)` 照旧可写，自己拼的 `List<int>` 先经 `bytesFromInts` 转换。（`gui.image-pixels-bytes`）

### 新增

- 语言：初值为字面量的模块级 `const`（整数、浮点、布尔、字符串字面量与 `int`／`float` 的负字面量）是编译期常量，任何时刻、跨模块
  导入时读到的都是它的值，不再受模块初始化顺序影响；初值为数值、布尔字面量的模块级 `let` 在初始化开始时即有初值。规范新增
  “模块级绑定的初始化”一条：被导入的模块先初始化，其余模块级绑定按声明顺序赋值。（`lang.const-literal-compile-time`）
- 标准库：`std/fetch` 支持带请求体的请求——`FetchRequest`、`fetchPost`、`fetchPostText` 与 `fetchRequestWith`／`fetchRequestUntil`
  及异步版，跟随重定向时按状态码处理方法与正文；另有阻塞版流式取 `fetchOpen`／`fetchRead`／`fetchClose` 与带截止的
  `fetchOpenUntil`、`fetchOpenAsyncUntil`。协议层 `std/http_client` 相应新增 `httpRequestBytesFor`。
- 标准库：新增 `std/fetch_download`，`fetchDownload`／`fetchDownloadUntil` 及异步版把正文下载到文件，中断后再次调用按 HTTP Range
  断点续传、完成后原子改名；新增 `std/http_range` 处理 Range、If-Range 与 Content-Range。
- 标准库：`std/channel` 新增选择器 `selectNew`、`selectRecv`、`selectOnClosed`、`selectTry`、`selectWait`、`selectWaitUntil`、
  `selectLive`，可同时等多个通道的接收（只有接收分支）；`channelPendingWaits` 查看本线程挂在某通道上的等待数。用法见教程第 08 章。
- 标准库：`std/file` 新增 `fileSync`、`fileDataSync`（刷盘）、`fileTruncate`、`fileLock`／`fileTryLock`／`fileUnlock`（文件锁）
  与读写打开方式 `FILE_READ_WRITE`，`std/fs` 新增目录刷盘 `fsSyncDir`。
- 标准库：`std/compress` 新增 DEFLATE 压缩器 `deflate`、`zlibCompress`、`gzipCompress` 及带级别（0～9）的 `deflateLevel` 等；
  `std/image` 新增 PNG 编码 `encodePng`／`encodePngWith`；新增 `std/half`，提供 f16、bf16 与 f32 之间的位转换。
- 标准库：新增 `std/crypto/sha512`（SHA-512）与 `std/crypto/ed25519`（RFC 8032 的公钥导出、签名与验签）；新增 ChaCha20-Poly1305
  （`std/crypto/chacha20_poly1305` 等，RFC 8439），TLS 1.3 客户端支持 `TLS_CHACHA20_POLY1305_SHA256` 套件。
- GUI：新增 `gui/ui`，由界面描述树生成组件，每帧只重排、重画有变化的部分，描述有误（名字缺失、编号重复等）时挂载即报错并指出树内
  位置；另有增量 flex 布局 `gui/ui_flex`，示例 `login-ui`、`flex-ui`。
- 标准库：`std/bytes` 新增 `bytesToInts`、`bytesFromInts`、`strToInts`、`strFromInts`，在 `Bytes`／`string` 与 `List<int>` 之间
  互转；元素不在 0..255、或不是良构 UTF-8 时返回 `Error`。
- 工具链：库根环境变量 `TAIXU_STDLIB`、`TAIXU_GUI_ROOT` 指向包目录或库的仓根（目录下除
  `verify.tx` 外没有 `.tx`、`src/` 下有）时自动改用 `<值>/src`；库根
  取自环境变量时，找不到模块的 3008 附上变量名、值与解析出的目录。
- GUI：新增 `gui/shapes`：抗锯齿的圆、椭圆、椭圆环、圆角矩形与圆角框、多边形、折线、线段、锥形线段与路径（直线、二次与三次
  贝塞尔），填充（非零、奇偶规则）与描边（端帽、连接）各有带透明度版与画布版；坐标与线宽按 DIP 换算，各平台逐像素一致。示例
  `examples/pelican.tx`。
- GUI：`onHotkey` 可登记不带 Ctrl／Alt 的可打印键（如 `onHotkey(app, 0, 'C', …)`），焦点在文字输入控件上时不触发；新增
  `keyMakesText`（判定一次按键是否产生字符）与 `textInput`（声明文字输入控件）。
- GUI：新增 `surfaceFillRectDip`、`surfaceFillRectADip`，四条边各自换算到物理像素，相邻的 DIP 矩形在任何缩放下都恰好拼接。
- GUI：重放时环境变量 `TAIXU_SCALE`（100..1000）盖过脚本里的 `scale` 行，不改脚本即可按别的缩放重放；`verify.tx` 新增缩放矩阵，
  五个重放例在 100／125／150／175／200 各定格对照。
- 文档：新增更新历史 `CHANGELOG.md`（本文件），随公开仓与发布包提供。

### 变更

- 语言：值类型（struct、enum、定长数组）的值语义不变，只省掉看不出差别的拷贝；嵌套超过 1024 层的值改为在被拷贝或比较时才报
  4007，原先在逐层构造途中就报 4007 的程序现在可能构造成功。已有程序无须改写。（`lang.value-copy-elision`）
- 标准库：TLS 1.3 客户端缺省先提供 ChaCha20-Poly1305，再提供 AES-128-GCM（后者始终一并提供）。
- 工具链：从源码构建编译器须以 0.3.0-beta.3 或更新的发布包作种子（此前为 beta.2）。
- 文档：官网改为 taixu.dev，各仓说明与示例里的链接同步更新（含 GUI 浏览器示例首页与编辑器扩展的说明）。
- 工具链：服务模式（MCP）下 `TAIXU_STDLIB`／`TAIXU_GUI_ROOT` 所指目录未获授权时，改用编译器旁已授权的库根，并在 stderr 告警写明
  变量、值、原因与改用的路径（原先直接失败）；拒绝库根时写明原因；工作区挂载类型不可信时写明类型、`--allow-mount-type` 接受哪些
  类型，并建议移到本地盘。授权规则不变。
- 工具链：`taixu init` 的控制台模板 `main` 返回 `int | Error` 并注明 `?` 的用法；`main` 返回 `int` 却用 `?` 传播 `Error` 时，3006
  追加改法提示，`taixu explain 3006` 同步。
- GUI：画布的裁剪与描边、`gui/ui` 的重画区预测改为按边换算，描边线宽为 max(1, round(k/100))；125%、150%、175% 下的画面随之
  略有变化，100% 不变。`dipToPxK` 对负数同样四舍五入（恰在一半时向大取）。

### 优化

- 运行速度（Windows x86_64，Intel i7-11800H，九项负载同一次运行里交错测量，各取 11 次进程周期数的中位数）：对 C 的几何平均由
  beta.3 的 4.06 倍降到 1.48 倍，对 Go 由 2.62 倍降到 0.95 倍，对 Rust 由 3.40 倍降到 1.24 倍；单项对 C 为 matmul 60.4 → 1.81 倍、
  nbody 13.6 → 2.01 倍、sieve 4.28 → 1.91 倍、qsort 3.97 → 1.42 倍、json-roundtrip 3.41 → 1.50 倍、mandelbrot 2.33 → 1.05 倍、
  fib-rec 1.95 → 1.73 倍。以下各条是其中的分项。
- 代码生成：读字段、下标读、调用返回值与模块全局读按静态类型认定结果，省去运行期检查——mac M1 指令数 nbody −28.5%、
  matmul −32.9%、qsort −12.1%，编译器编自身 −13.1%。
- 代码生成：字面量 `const` 在使用处直接发常量（同模块与跨模块导入）——mac M1 指令数 matmul −18.1%、nbody −5.5%，编译器编自身
  再 −7.2%。
- 代码生成：列表与字节访问的取视图在调用处就地展开、查界并成一次比较——mac M1 指令数九项几何平均 −5.6%（qsort −17.5%、
  sieve −13.2%、matmul −9.4%），编译器编自身 −4.7%。
- 代码生成：值类型 struct 按值传递与返回不再整体深拷贝，小 struct 拆成多个槽、按字段传参与多槽返回，分配与释放走快路径——
  mac M1 上 10 字段 struct 传入并返回每次由 9,995 条指令降到 374 条；本机 Windows 原生同类写法拆槽一步快 2.9～7.8 倍。
- 代码生成：容器取值的只读借用、返回时只释放可能持有堆值的帧槽——mac M1 指令数 GUI 手写界面基准 −11.1%，Ed25519 签名
  −22.3%、验签 −24.0%，X25519 −25.3%。
- 代码生成：循环里的 int、float 标量常驻被调方保存寄存器（aarch64、riscv64、loongarch64，随后 x86_64）——mac M1 指令数九项几何
  平均 −5.0%（mandelbrot −20.5%）；循环内列表访问在环前取一次视图等一批再使 mac M1 九项几何平均 −8.4%（matmul −23.8%、
  sieve −21.4%、qsort −22.6%）。
- 编译速度：源码只词法一次、解析器按记号表取记号——mac M1 上编译器编自身指令数 −3.1%，墙钟 79.2 → 76.1 秒。
- 标准库：AES-GCM 改为位切片实现、X25519 改用 10 分量域运算，Ed25519 倍点表压缩存放、取表读次数减半。
- GUI：字形混合按纯色底缓存合成块、排版结果按字体、字号与文本缓存，三通道混合并算。
- 代码生成：循环里 `listTryGet(…) catch 常量` 读、`listSet` 写同一张列表（如矩阵乘的内层环）时，列表实参按借用传入、不再增减
  引用计数，读出的元素直接写进目标变量的寄存器，下标与写入值直接从寄存器取，并省掉跳到下一条的跳转——mac M1 指令数
  matmul −45.1%、qsort −27.3%、sieve −3.8%。
- 代码生成：同一临时槽在一段直线代码里先后装浮点与整数时按定义分段分配寄存器（原先整段落内存），叶内联另收带小循环的纯运算
  被调——mac M1 指令数 nbody −32.6%。以上两项合计：九项几何平均 −14.0%，编译器编自身 −2.1%。
- 代码生成：直线代码里的变量复制与临时结果直接写进目标、不再经中转，小整数常数改作立即数，`listSet(…); i = i + 1` 这类内建
  调用之后的整数运算并进寄存器直线段，整数溢出的报错块移到函数末尾，`a != b` 与 `catch` 取元素的判空直接融成比较转移，字段
  读写的对象取址跨过叶内联展开的小循环——mac M1 指令数 mandelbrot −41.6%、nbody −29.0%、matmul −28.5%、sieve −18.4%、
  qsort −7.6%、fib-rec −2.5%，九项几何平均 −15.8%，编译器编自身 −2.7%。
- 标准库与运行时：`std/json` 解析与序列化字符串时整段复制无需转义的部分、整数就地读字节；内建字符串拼接、`toStr`、
  `strSlice` 等不再为取实参与对象地址调用叶例程；`byteTryAt(s, i) catch 常量` 直接给出字节或常量——mac M1 指令数
  json-roundtrip −48.5%、string-build-find −15.1%。
- 代码生成：由常量起步、由 `<`／`<=` 比较守着的整数加减乘（环计数、下标 `i * N + j`）经区间分析判定不会溢出时不再发溢出检查；
  `listPush` 追加 int、float、bool 且容量够时就地写入，不再调运行时——mac M1 指令数 sieve −23.4%、matmul −21.8%、mandelbrot
  −7.2%、qsort −1.9%、nbody −1.7%。连同上一条，九项几何平均 −14.9%，编译器编自身 −3.3%。
- 运行时与代码生成：对象与字符串的分配、释放、引用计数改走短路径（小块按表一步取档、就地取还空闲块与对象表项，常见的小对象不再
  逐层调用），堆引用的计数加一就地完成；泄漏检查、堆检查与释放后打毒不变——mac M1 指令数 json-roundtrip −27.6%、
  string-build-find −18.6%、nbody −14.5%、qsort −1.9%，编译器编自身 −14.1%；Windows x86_64 进程周期数 json-roundtrip −8.7%、
  string-build-find −6.1%、nbody −3.4%。内存峰值不变，随产物带入的运行时略小。
- 代码生成：`listTryGet(…) catch 常量` 取出的值直接留在寄存器给后面的运算用，不再写内存再读回；循环里标量的 `listSet` 主路径只剩
  界检与一次存；整数乘小常数用立即数——Windows x86_64（Intel i7-11800H）耗时 matmul −54%（对 C 由约 4.5 倍降到约 2.1 倍）、
  qsort −16%；mac M1 指令数 matmul −48.0%、qsort −23.4%、sieve −16.7%。连同上一条，mac M1 九项几何平均 −18.3%，编译器编自身
  −14.7%；Windows x86_64 九项对 C 的几何平均由 1.92 倍降到 1.70 倍，对 Go 由 1.23 倍降到 1.09 倍，对 Rust 由 1.61 倍降到
  1.42 倍。编译器本身大 2.9%。
- 代码生成：循环里反复访问同一个对象的字段时，字段区的地址只取一次；`listTryGet(列表形参, i) catch 默认对象` 取出的对象只用来读写
  字段时不再增减引用计数；浮点常数改从常量池或立即数装入，x86_64 上整数转浮点不再依赖目标的旧值——mac M1 指令数
  nbody −33.5%、mandelbrot −8.0%，其余各项不变。
- 代码生成：循环里按“行 × 宽 ＋ 列”取存列表元素、且能证明下标不溢出时，不变的部分只在循环前算一次，循环内不再重做乘法与加法；下标与写入的常量不再
  经内存中转；整数、浮点的累加变量与比较密集的循环里的变量更多地留在寄存器；x86_64 上寄存器间的浮点复制不再依赖目标的旧值。越界、溢出、冻结的报错
  种类与位置不变——mac M1 指令数 matmul −48.4%、qsort −26.0%、sieve −16.3%、mandelbrot −7.9%。
  连同上一条，九项几何平均 −17.5%，编译器编自身 −1.1%；Windows x86_64（Intel i7-11800H）九项对 C 的几何平均由 1.71 倍降到 1.49 倍，
  对 Go 由 1.08 倍降到 0.94 倍，对 Rust 由 1.42 倍降到 1.24 倍，其中 mandelbrot 对 C 由 1.74 倍降到 1.04 倍、nbody 由 2.99 倍降到
  2.06 倍。编译器本身大 2.2%。

### 修复

**静默误编译**（编出的程序不报错但结果错；以下两处在 beta.2 与 beta.3 的发布包上都能重现，beta.1 没有核对。用 beta.3 及更早版本
编出的程序请升级后重编）：

- 代码生成：字符串拼接累加循环的条件出口不是紧邻分支的比较（如 `!=`、`!done`、布尔变量），或循环后紧跟数组、结构体、枚举、切片
  字面量时，循环之后变量丢失累加结果（例如 `while (q < 10) { s = s + "a"; q = q + 1; } const arr: [2]int = [1, 2];` 之后
  `len(s)` 为 0）。
- 运行时：前插的拼接累加循环（`s = d + s`）在结果超过初始容量、换更大的缓冲时拷错旧内容，结果长度正确但中间一段是错误的字节。

其他修复：

- 运行时：数值、布尔类型的模块级绑定在赋值之前被读时，原先可能经参数静默算出错误结果，现在在读取处报“模块全局 X 在初始化之前
  被读取”。
- 运行时：叶函数内联后，运行期报错（trap）的位置指到被调函数里出错的行，不再指向调用方里不相干的一行；`taixu disasm` 的行号随之
  正确。
- 运行时：挂起在 `taskAwaitAny` 或 `await` 上的任务被取消时，`defer` 里调用普通函数不再漏放引用（`--leak-check` 原先报出泄漏）。
- 工具链：空的类型实参表（`f<>(…)`、`S<>{…}`、`new S<>{…}`）原先使编译器中止，现在报 3020；语法树读入的形状检查失败时报一条
  内部错误诊断，不再中止进程。
- 标准库：反复“等空闲通道、输给别的分支后取消”的异步接收不再每轮留下一个等待登记（原先内存线性增长，10 万轮约 36 MB）。
- GUI：绘制记录在呈现之后与整面清除之前丢弃，长时间运行的程序常驻内存不再持续增长（实测由 206 → 629 MB 变为稳定在 60 MB）。
- 工具链：字节内建、`wrapTo` 与环绕运算、句柄与外部内存内建、`errAs`、结构体字面量与泛型实例化、约束、`#iface`、外部函数
  编组里的类型错误报在源码位置，原先次级诊断落在 0:0。
- 工具链：项目只有本地依赖时 `taixu pkg vendor` 不再因 `vendor/` 目录不存在而失败；此时只写空清单，本地依赖仍从 `replace` 给出的
  目录取。
- 工具链：对 `List` 写 `xs[i]` 时，3002 改为提示用 `listGet`／`listTryGet`（原先误说成字符串索引）。
- 工具链：`taixu explain 3022` 改按现行规则说明（`for-in` 对字符串逐字符产出码点，双变量也用于 `List`、数组、切片与字符串）；
  `taixu capabilities` 的目标清单补上 `aarch64-windows`（`target_preview` 另标明它是预览，文本输出也列出这一项）；帮助里 `disasm`
  一行不再写只支持 x86_64。
- `std/http_server`：`httpShutdown` 会切断正在写出的回应，客户端收到残缺正文；现在等回应写完（或到截止时刻）再断开。beta.3 受影响。
- 标准库：`toUpper`／`toLower` 对 Latin Extended-A（如 `ā`、`č`、`ź`、`ž`）的转换多数方向相反或不转换，词尾 `ς` 的大写得到未分配
  的码点，现在与 Unicode 简单映射逐码点一致；没有一对一映射的 `ß`、`ŉ`、`ĸ` 保持原样。
- 标准库：`format` 的类型字母与宽度、对齐同写时（如 `{:>8d}`），原先宽度与对齐不生效，现在生效。
- 编辑器扩展：语法高亮与片段跟上现行语言——补字符字面量、`yield`、`interface`、`defer`、`extends`、外部函数声明、定宽数值与
  `Bytes` 等类型名和全部内建函数，片段新增 for-in、`switch`、`interface` 与错误 enum；`#region` 折叠生效。
- 标准库：`parseInt` 接受前导 `+`，并能解析 i64 的最小值 `-9223372036854775808`（原先报溢出）。
- GUI：不带 Ctrl／Alt 的可打印键登记为快捷键时原先不触发，现在可用；输入框里字符的大小写与符号按真实键盘布局取（来自
  `EV_TEXT`）。
- GUI：125%、150%、175% 下分别换算起点与尺寸画相邻矩形，会漏一行或叠一行，逐行画圆出现横纹；画布与 `gui/ui` 改按边换算后消失。

### 安全

- 标准库：AES-128 改为位切片实现，加解密与密钥扩展不再有依赖密钥或数据的查表下标与分支；ChaCha20-Poly1305 与 Ed25519 同为常量
  时间实现。

## 0.3.0-beta.3 — 2026-12-13

第三个公测版：包管理试验版与依赖的能力声明、异步网络与最小 HTTP 服务端、线程间通道与线程级故障隔离。语言规范 D3 v0.64。

### 不兼容变更

- 标准库：`std/net` 删除阻塞接口，`tcpListen`／`tcpAccept`／`tcpRecv`／`tcpSend`／`tcpClose` 等改为异步、`int` 句柄改为
  `TcpConn`／`TcpListener`。旧 `const l = tcpListen(8080)?; const c = tcpAccept(l)?; const text = tcpRecv(c, 4096)?;`，新
  `const l = await listenTcp(":8080", 64) catch (e) { return e; }; const c = await accept(l, 0) catch (e) { return e; };
  const data = await read(c, 4096, 0) catch (e) { return e; }; const text = bytesToStr(data)?;`；`parseUrl` 改用 `std/url`，
  `buildHttpRequest`／`parseHttpResponse` 改用 `std/http_wire`，`httpGet`／`httpPost` 改用 `std/fetch`。（`std.net-async`）
- 标准库：`std/http_client` 的 `httpClientRequest` 改名为 `httpRequestBytes`（只返回 GET 请求报文的字节）；要直接取页用
  `import { fetch } from "std/fetch"; const page = fetch(url)?;`。（`std.http-request-bytes`）
- 语言：子线程里的运行期 trap 只结束该线程，`threadJoin` 得到 `Error`，应处理它：
  `const r = threadJoin(t) catch (e) { print(e.message); return 1; };`；要恢复“任一线程 trap 即结束进程”，设
  `TAIXU_TRAP=process` 或用 `taixu run --trap=process`。（`lang.thread-trap-isolated`）
- 语言：取消一个任务时，因此失去最后一个持有者的内层任务一并取消（执行已登记的 `defer`）；要让内层跑完，让别处持有它的
  `Future`，或用 `detach`。（`lang.cancel-cascade`）
- 语言：期望 `float`、成功侧为 `f32`、默认值是浮点字面量时，`catch`／`??` 的默认值按 `float` 取值，不再先舍入到 `f32`；要保留旧值
  写 `const d: f32 = 0.1; const v: float = bytesGetLE<f32>(b, 0) catch d;`。（`lang.catch-default-expected-type`）
- 语言：第一段含点的导入（如 `example.org/util/strs`）成为包路径，原先报 3008；在项目根运行 `taixu pkg init` 生成 `pkg.tx`，把依赖
  写进 `deps`、本地目录写进主项目的 `replace` 即可导入。（`lang.import-package-path`）
- 语言：`pkg.tx` 的 `deps` 可写版本标签（如 `version: "v1.1.0"`），原先报 3037；写了标签的依赖须先运行 `taixu pkg get`。
  （`lang.pkg-version-tag`）
- 语言：依赖包被引用到的函数用了读写文件、联网、环境变量、起进程、外部函数或外部内存区而 `pkg.tx` 没有声明时，构建报 3039 并给出
  调用链；由包作者在 `caps` 里补声明，如 `const pkg = { name: "example.org/util", caps: ["fs.read"] }`，使用方可先用 `replace`
  指向加了声明的本地副本。（`lang.pkg-capabilities`）
- 语言：新增预声明类型名 `SysHandle`；已有同名的用户类型照旧优先，无需改动。（`lang.syshandle`）

### 新增

- 工具链：包管理试验版（格式可能变、不承诺兼容）——项目根的 `pkg.tx` 声明包名、依赖与本地替代，`taixu pkg init`／`add`／`lock`／
  `verify` 维护清单与锁 `taixu.lock`；`taixu pkg get` 从 GitHub、GitLab、Bitbucket、Codeberg、Gitee 取包进本地缓存，先只取各版本
  的 `pkg.tx` 选版本、确认能力，再下载代码，多个包要求同一依赖的不同版本时取最高者，失败自动重试、断点续传、并发下载
  （`--jobs`）；锁记提交号与内容哈希，编译从不联网。`taixu init` 的各模板生成的项目带 `pkg.tx`；用法见教程第 06 章。
- 工具链：`taixu pkg get --offline`（只用本机缓存）、`taixu pkg vendor`（复制到 `vendor/`，之后从那里编译）、镜像
  `TAIXU_PKG_MIRROR`（只换下载地点，内容哈希仍须一致）、私有仓库与 Gitee 的令牌 `TAIXU_PKG_AUTH` 或 netrc（令牌不进清单、锁与
  输出），以及把本机缓存当镜像提供的 `taixu pkg serve`（缺省只听 `127.0.0.1:7070`）。
- 工具链：依赖的能力声明——库在 `pkg.tx` 的 `caps` 里声明敏感能力，编译器按程序实际引用到的依赖函数核对；引入或升级带敏感能力的
  依赖时 `taixu pkg get` 列出能力并停下，须逐项 `--allow <包路径>=<能力>` 确认（`--format=json` 给出待确认清单）；
  `taixu pkg report`、`taixu pkg why <能力> <入口.tx>` 与给库作者的 `taixu pkg audit` 辅助审计。这是审计手段，不是沙箱。
- 标准库：`std/fetch` 的同步 `fetch`（阻塞调用线程）与异步 `fetchAsync`／`fetchAsyncUntil`／`fetchAsyncWith`，跟随重定向、处理
  gzip 与 chunked、限制正文大小，`https` 经内置 TLS 1.3；`fetchOpenAsync`／`fetchReadAsync` 流式读正文；`std/dns`、`std/conn`、
  `std/conn_async` 负责解析与多地址连接；按 `https_proxy`／`http_proxy`／`no_proxy` 经 HTTP 代理（`std/proxy`，https 走 CONNECT
  隧道、TLS 仍端到端）。
- 标准库：`std/net` 的异步 TCP／UDP 在 Linux（epoll）、macOS（kqueue）与 Windows（IOCP＋AFD 轮询）上等待就绪时，调度泵照常运行
  别的任务；连接里放系统句柄对象 `SysHandle`，最后一个引用消失即关闭（`std/sys_handle`、`std/io_ready`）。
- 标准库：`std/http_server` 最小 HTTP/1.1 服务端——`httpListen`、`httpAccept`、`httpRespond`、`httpShutdown`，含 keep-alive、chunked
  请求正文、`Expect: 100-continue`、三种超时与大小上限，以及路由辅助 `httpRouter`／`httpRoute`／`httpMatch`。
- 标准库：`std/channel` 线程间有界通道（`channelNew`、`channelSend`、`channelRecv`、`channelClose` 等，发送即深拷贝，满与空时阻塞
  并可带截止），接收也可 `await`（`channelRecvAsync`、`channelRecvAsyncUntil`），空时只让出本线程的调度泵。
- 标准库：新增 `std/zip`，有界地读取 zip 归档。
- 工具链：`taixu run --trap=process|thread` 选择线程 trap 的处理方式，`taixu test` 缺省为 `process`。
- 文档：英文 README（`README.en.md`）与快速上手；`SECURITY.md` 写明漏洞私下报告流程；新增兼容与弃用政策
  （`docs/compatibility.md`）；教程第 08 章增网络一节。

### 变更

- 语言：`catch`／`??` 的默认值按所在位置的期望类型检查，`const v: int = bytesGetLE<u16>(b, 0) catch -1` 现在可写（原先报 3034）。
- 语言：线程 trap 的收尾同线程正常结束——撤掉该线程的 I/O 等待、关闭它持有的 `SysHandle`、放掉共享引用；用 pthread 的产物
  不再依赖 `libgcc_s.so.1`；外部回调里的 trap 仍结束整个进程。
- 语言：有活的 I/O 等待（含异步接收通道）时调度泵在 I/O 上等待，不判死锁。
- 工具链：诊断——`locked ?? listNew()` 一类缺元素类型的写法只在 `listNew` 处报一条并提示写出元素类型；`listGet(args, 0)` 的第一
  实参不是 List 时不再连带报错，并提示用下标取元素；挂载路径被拒时给出“放到本地盘”的指引。
- 工具链：`--toolchain` 构建里 `listGet`／`listPop`／`byteAt` 的新旧两种写法都收（过渡用）。
- 工具链：从源码构建编译器须以 0.3.0-beta.2 或更新的发布包作种子。
- 标准库：`httpGet`／`httpPost` 遇 `https://` 报错并指向 `std/fetch`。
- GUI：简易浏览器示例改用标准库 `std/fetch`，传输、连接与 DNS 模块移入标准库。
- 文档：公开的语言规范正文去掉版本括注，修订历史不再随规范提供。

### 优化

- 运行速度（GitHub Actions，AMD EPYC 9V74，九项负载各 11 个样本，同一次运行交错测量）：对 C 的几何平均由 beta.2 的 4.41 倍降到
  4.19 倍，对 Go 由 3.00 倍降到 2.84 倍，对 Rust 3.94 倍。
- 编译速度：运行时调用内联、引用计数削减与读字段按静态类型认定等，使编译器编自身的指令数由 229.0 亿降到 193.8 亿（−15.4%，
  有其他负载的机器上测得，是指令数而非耗时）；汇编器标号表、装配器与 PE 链接器的符号索引按需扩容。
- 工具链：语言服务带缓存的热检查由 7.7 秒降到 0.5 秒（同一驱动不再把每个被导入的模块多读、多解析一遍，普通编译同样受益）。

### 修复

- 标准库：`std/deadline` 在 macOS 上改用与运行时定时器相同的时钟（`CLOCK_UPTIME_RAW`），截止时间与定时器不再错位。

### 作废与移除

- 标准库：`std/net` 的阻塞接口删除（迁移见上）。
- 语言：`strSub`、`strIndexOf`、`strByteSub`、`strByteIndexOf` 不再是预声明标识符，`--toolchain` 构建也不再收；这四个名字可以自行
  定义，没有定义而调用时报 3001 并给出改写（`strSlice`／`strFind`，或 `std/utf8` 的 `slice`／`find`）。

### 安全

- 标准库：新增模糊测试，覆盖 X.509、HTTP、TLS 记录层、PNG、deflate、JSON 与 DNS 的解析器（`TAIXU_FUZZ_SCALE` 可放大轮数）。
- 标准库：密码库常量时间审查未发现高、中级时序问题；补上 GCM、HMAC、HKDF、TLS 1.3 密钥调度与记录层、X25519、随机源暂存与错误路径
  的缓冲清零。
- 工具链：依赖的能力声明与逐项授权（见“新增”），工具链自身的信任边界不由依赖放宽。

## 0.3.0-beta.2 — 2026-11-16

第二个公测版：可选 GUI 库、纯太虚的 TLS 1.3／HTTPS 客户端、循环标量寄存器分配与运行时按需链入。语言规范 D3 v0.54。
2026-11-17 修正浮点循环的代码生成后重新发布了同名的四个包（SHA-256 以发布页为准）。

### 不兼容变更

- 语言：`listGet`、`listPop`、`byteAt` 越界（空表）即 trap 4002；对结果写 `??`、`catch` 默认值或后缀 `?` 的旧写法编译报错并给出改写——
  可能越界时改用新增的 `listTryGet`／`listTryPop`／`byteTryAt`（与原先完全相同）：`const c = byteTryAt(src, pos) ?? 0;`，下标确定
  在界内就去掉默认值。（`lang.list-index-trap`）
- 语言：字符串的整数位置与长度一律按字节，`strSub`、`strIndexOf`、`strByteSub`、`strByteIndexOf` 移除并报 3001：按字节
  `strByteSub(s, a, n)` 改 `strSlice(s, a, a + n)`、`strByteIndexOf` 改 `strFind`；按码点 `strSub(s, a, n)` 改 `std/utf8` 的
  `slice(s, a, a + n)`、`strIndexOf` 改 `find`。（`lang.str-builtins-byte-names`）
- 语言：`for (c in s)` 改为逐字符产出码点（此前逐字节，ASCII 串不变）；要逐字节写 `while` 加 `byteAt`，要字符的位置用
  `for (i, c in s)`。（`lang.str-for-in-codepoint`）
- 语言：`a > b`、`a >= b` 改为先求值 `a`（此前先求值右侧）；要右侧先算就先存进局部：`const lim = limit(); if (next() > lim) { … }`。
  （`lang.compare-eval-order`）
- 语言：`x?.f` 成为可选链（`x` 为 None 时整个表达式得 None、继续执行）；原义“传播后取字段”写 `(x?).f`。（`lang.optional-chain`）
- 语言：判过 None 的区域里 `const` 局部与参数收窄为 `T`，由它推断的绑定也是 `T`，之后对它写 `?? d`、`== None` 报 3002；去掉多余的
  判空，或写明类型 `const y: T? = x;`。（`lang.none-narrowing`）
- 语言：太虚没有 `++`／`--`，零空白相邻的两个 `+` 或两个 `-` 一律报错（`--x` 原被当作两次取负）；自增写 `i += 1`，两次取负写
  `-(-x)`。`taixu fmt` 同样拒绝。（`lang.no-increment-decrement`）
- 语言：对 struct 拷贝的字段写入之后该变量再未被使用时报 3036（多是想改 List 或 Map 里的元素）；改完用 `listSet`／`mapSet` 写回：
  `let t = listGet(todos, i); t.done = true; listSet(todos, i, t);`，或把元素改存 `Ref<T>`。（`lang.dead-copy-write`）
- 语言：`main` 是纯入口，不能调用、取值或导入，`async function main` 报 3010；`main` 体内可直接 `await`：
  `function main(args: []string): int { const v = await load() catch 1; return v; }`。（`lang.main-entry`）
- 语言：入口（`main`、`test` 块、`threadSpawn` 实参位置的箭头）返回即取消未完成的任务，不再在 `main` 返回后跑完；要任务完成就在入口里
  `await` 它的 `Future`。（`lang.entry-await`）
- 语言：把 `Future` 当表达式语句丢掉是编译错误；发后即忘写 `detach job();`，要结果就 `await`。（`lang.future-discard`）
- 语言：嵌套在 async 函数里的普通箭头不再继承 `await` 资格；把箭头声明成 `async` 并 `await` 它的结果，或把 `await` 移到外层。
  （`lang.await-arrow-scope`）
- 语言：`main` 返回即结束进程，未 join 的线程随之终止；要线程跑完就 `threadJoin` 它。（`lang.threads-end-with-main`）
- 语言：修正三处原先放过的错误程序——`catch (e)` 块离开不再当作整条语句离开（漏写 `return` 现在报 3012，补上 `return`）；泛型函数体
  顶层的 `break`／`continue` 报错（删去）；块形 `catch (e)` 之后声明的名字不再逃出所在块（把声明挪到块外）。
  （`lang.catch-exit-not-stmt-exit`、`lang.generic-body-outside-loop`、`lang.catch-binding-scope`）
- 语言：`from syscall` 的数字写明是 x86_64 的系统调用号，编给其他架构时在普通文件里的数字声明报 3033；改写成名字
  `from syscall "socket"`，或把声明放进 `x_linux_<架构>.tx`。（`lang.syscall-number-x86_64`）
- 标准库：`std/task`、`std/pool` 对结果类型泛型，无参的 `taskGroupNew()`、`poolNew()` 推不出类型时报 3002，写
  `taskGroupNew<int>()`，签名里的 `Ref<TaskGroup>` 改 `Ref<TaskGroup<int>>`。（`std.task-generic`）
- 标准库：`std/map_set` 退役，改用 prelude 的 `Map<K, V>`、`Set<T>`；`objToMap`／`mapToObj` 移入 `std/json`：
  `import { objToMap, Json } from "std/json"; const m: Map<string, Ref<Json>> = mapNew();`。（`std.map-set-retire`）
- 运行时：x86_64-windows 产物开启 DEP 与 ASLR；经外部函数调用的库若把可写内存当代码执行会访问违例，须由该库自己取得可执行页；
  回调与数据指针每次运行不同，不能保存成常量。（`runtime.windows-pe-hardening`）
- 运行时：macOS 上单次申请超过物理内存 4 倍的内存立即报“内存不足”、退出 3（原先映射成功后被系统杀掉）；需要更大缓冲的程序改为分块
  申请。（`runtime.macos-alloc-cap`）
- 工具链：链接映射与产物符号表只列实际链入的运行时函数，读它们的工具改为按函数名查找；x86_64-macos 的链接映射升为
  `link-map/7`。（`runtime.on-demand-link`）
- 工具链：`taixu capabilities` 不再输出 `version_gate`（按 `toolchain_version` 判断版本），`retired` 列表改为
  `bytecode,vm,gui-host`。（`tool.capabilities-no-version-gate`、`tool.capabilities-retired-list`）

### 新增

- GUI：可选 GUI 库随发布包提供，`taixu init gui mytool` 创建窗口程序，用 `gui/` 导入；纯太虚引擎（像素绘制、TrueType／CFF 字体与
  连字、字距），组件、flex 布局、键盘鼠标与输入法、无头重放；Windows、Linux（X11 线协议）与 macOS（AppKit）真窗，三端剪贴板，
  打开与保存文件对话框（`dialogOpenFile`、`dialogSaveFile`，过滤器为结构化的 `FileFilter`）；示例含简易浏览器
  （`gui/examples/browser`）。
- 语言：复合赋值 `+= -= *= /= %= &= |= ^=`；返回 `void | Error` 的函数 `return;` 与走到末尾即成功；`catch` 块里可 `break`／
  `continue` 外层循环；switch 臂按期望类型检查。
- 语言：三元表达式 `c ? a : b`、可选链 `a?.b`、None 收窄。
- 语言：struct 更新表达式 `{ ...t, f: v }`；`for (i, x in xs)` 与 `for (i in range(n))`（不分配）；期望 `List<T>` 时数组字面量
  构造 List；`import { a as b }`；`Map<K, V?>` 与缺键即 trap 的 `mapAt`。
- 语言：`strSlice`、`strFind`、`strCompare`，`string` 的 `< <= > >=` 按字节字典序；字符字面量可为任一单个字符（`'太'` 即 22826）。
- 语言：`detach` 语句；async 函数与线程函数声明 `T | Error` 时得 `Future<T>`／`Thread<T>`。
- 语言：外部函数接口——外部结构体可含回调、`string`、`wstr`（仅 Windows）与 `Bytes` 字段，可按值传与返回（按目标 C 调用约定）；
  `from syscall "名字"` 按目标架构查系统调用号；受检的外部内存区 `FfiMem` 与 `ffiMem`、`ffiMemOf`、`ffiMemGet`、`ffiMemSet` 等
  （创建时核验地址、之后按大小查界，越界报运行期码 4025）。
- 工具链：可交叉编译到 aarch64-linux、loongarch64-linux、riscv64-linux 与 aarch64-windows，共八个产物目标；按目标的汇编清单
  （`disasm --target`）、编译画像与链接映射。
- 工具链：`taixu build --subsystem=windows` 生成不带控制台窗口的 Windows 程序。
- 工具链：循环中的标量局部变量使用持久寄存器（缺省开启），`--regalloc=on|off` 可成对比较。
- 工具链：工具链脚本内建 `procCloseStream`、`procPid`（`--toolchain`）。
- 标准库：纯太虚 TLS 1.3 客户端（`std/tls13_client`，按平台信任库验证证书）、HTTP/1.1 客户端协议层（`std/http_client`）、非阻塞
  套接字（`std/net_socket`）与截止时间（`std/deadline`）；URL、DNS 报文与配置、X.509，`std/crypto/` 下的 AES-GCM、HMAC、HKDF、
  SHA-384、X25519、P-256／P-384、RSA。
- 标准库：`std/hash` 增 Bytes 版 SHA-256（`sha256Sum`／`sha256SumHex`）；`std/image` 增 BMP 读写（`decodeBmp`、`encodeBmp`）；
  `std/utf8` 增按码点的 `slice`、`find`；`std/text` 增按显示列宽计算（Unicode 17.0）。
- 编辑器扩展：语法高亮补 `listTryGet`、`listTryPop`、`byteTryAt`、`range` 与 `detach`。

### 变更

- 运行时：x86_64-windows 产物带展开信息（`.pdata`／`.xdata`），Windows 产物多一个声明可复现构建的调试目录（REPRO）；Linux 文档写明
  最低内核版本。
- 标准库：`std/fmt` 的宽度对齐改按显示列宽。
- 工具链：从源码构建与验证只需种子 `taixu` 与一个 C 编译器，门不再需要 Python 3.12+。

### 优化

- 产物体积：运行时按需链入，只带程序用到的部分；hello 在 x86_64-windows、x86_64-linux、aarch64-macos 上由 168,448、194,608、
  239,696 字节降到 53,248、59,720、89,584 字节，Windows hello 的导入由 40 个减到 14 个。
- 运行速度（GitHub Actions，AMD EPYC 9V74，九项负载各 11 个样本，同一次运行交错测量）：beta.2 对 beta.1 mandelbrot −34.3%、nbody
  −9.4%、matmul −3.5%，对 C 的几何平均由 4.69 倍降到 4.39 倍。
- 代码生成：两侧都是 `float` 的除法直接发浮点除。

### 修复

- 语言：泛型集合在闭包中实例化时的捕获分析与顶层类型检查漏报；泛型函数实例的签名改在声明它的模块里解析（调用方没导入签名里的
  类型时原先失败）；有返回值的函数以两支都 `return` 的 `if`／`else` 结尾时链接失败。
- 标准库：`std/text`、`std/net` 字节与码点混用，含中文即越界 trap；`std/csv` 把非 ASCII 逐字节重编成乱码，`std/base64` 与十六进制
  解码拒收中文。
- 工具链：调试适配器（`taixu dap`）两处字节与码点混用。
- 代码生成：浮点循环的代码生成在 AMD 上使 mandelbrot 比 beta.1 慢 14%，已修正（随 11-17 的重新发布提供）。

### 作废与移除

- 语言：`strSub`、`strIndexOf`、`strByteSub`、`strByteIndexOf` 移除（改写见上）。
- 标准库：`std/map_set` 退役（改写见上）。
- 工具链：`taixu capabilities` 的 `version_gate` 移除。

### 安全

- 运行时：x86_64-windows 产物开启 DEP（`NX_COMPAT`）与 ASLR（`DYNAMIC_BASE`、`HIGH_ENTROPY_VA`），与主流工具链的缺省一致
  （迁移见“不兼容变更”）。

## 更早

0.3.0-beta.1（2026-10-26）是首次公测版，内容见 [GitHub Releases](https://github.com/yockii/taixu-lang/releases)。

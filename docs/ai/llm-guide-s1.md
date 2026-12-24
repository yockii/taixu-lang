# 太虚 S1 面向大模型的代码生成指南

**v0.34 FFI 借用（2026-10-23）**：`Bytes`（含经 `bytesAsList`／`listAsBytes` 的 `List<u8>` 别名）交给外部函数的借用期内，任何改变长度的操作（`bytesPush`、非空的 `bytesAppend`、`listPush`、`listInsert`、非空表的 `listPop`、`listRemoveAt`）一律 trap 4024，与当时的容量无关；原地读写（`bytesGet`／`bytesSet`／`listGet`／`listSet`）、空追加与空表弹出照常。取代 v0.33 按容量的判定（同 Python `bytearray` 存在导出时拒绝改长）。

**v0.33 安全边界（2026-10-23）**：新增工具链专用 `procTryWrite(int, int, Bytes): int`：单次非阻塞、每次最多 4096 字节、可部分写，暂不可写／中断或模式暂不可切换得 0，关闭／错误得 −1（得 −1 时该流已关闭，此后恒为 −1）；保留 `procWrite` 写满语义。FFI 借用 Bytes 期间，别名（含 List<u8>）可原地读写，不能请求超出当前容量、会迁移数据区的增长（trap 4024；v0.34 收紧为借用期内任何改变长度的操作）；嵌套与重复实参正确解除借用，正常返回后可增长。冻结 Bytes 仍在交给 C 前 trap 4022。C 保留返回后指针或外部 longjmp 不受保护。RC 最高位为永生，Windows 回调保存完整 XMM6–15。

**v0.32 工具链原语（2026-10-23）**：新增 `procSpawnLimited(exe, args, cwd, opts, memoryBytes, cpuSeconds): int | Error`、`readLocalFileBytes(root, relative, maxBytes): Bytes | Error`、`localEntryKind(root, relative): int` 和 `localFileSize(root, relative): int | Error`，均仅 `--toolchain`。进程限额须在执行前成功设置；Windows Job 总提交／累计用户态 CPU（内核态时间不计）与 Linux 继承的逐进程 AS／CPU 硬限额（每个后代各一份，不限进程数，后代可用 setsid 脱离进程组清理）作用范围不同，均不是不可信代码沙箱。文件原语按同一已核验句柄读取／查询，拒绝符号链接与重解析点、绝对或 .. 相对路径，超限或无法验证即拒绝；Windows 原语只接受盘符映射到本地硬盘卷的根（网络映射盘、SUBST 拒绝），Linux 原语本身不查文件系统类型、根内不跨挂载点，网络／FUSE 挂载由服务层启动时按挂载表拒绝；硬链接不检测。显式根授权由服务启动策略落实。二进制读取返回 Bytes，源码自行严格转 UTF-8。普通应用生成代码不调用这些原语。

**v0.31 现行边界（2026-10-21）**：编译器、运行时和 CLI 全部由太虚原生实现，直接生成原生可执行文件。模块级 `declare function` 必须有 `from "库"` 或 `from syscall 编号`；无 `from` 的宿主 extern 报 3033，即使未调用也报错。接口内的方法签名不是宿主 extern，不受影响。带 `from` 的既有 FFI、类型和 ABI 不变。GUI 由随附的可选库 gui/ 提供（纯太虚实现），核心不内置 GUI 宿主；`taixu init gui` 生成用它的模板。原生 `build/run/test`、格式化、调试、DAP、LSP、MCP 与源码汇编清单保留；`build --bytecode` 报用法错误 64。

**对应规范：** D3 v0.65（v0.65 模块级绑定的初始化：字面量初值的 const 是编译期常量，其余按声明顺序赋值、被导入的模块先初始化，数值与布尔类型的绑定在赋值之前被读到时读取处报错，2026-12-16；v0.64 std/channel 的异步接收：await 时只让出本线程的调度泵，等通道来值按活的 I/O 等待不判死锁，2026-11-27；v0.63 线程间传值用标准库 std/channel 的有界通道，通道元素类型的 3035 报在 channelNew／channelSend 调用处，2026-11-27；v0.62 子线程 trap 收尾同正常结束：关闭它的套接字等系统句柄、放掉共享区引用，外部回调里的 trap 仍终止进程，2026-11-27；v0.61 线程级故障隔离：子线程的运行期 trap 只结束该线程、threadJoin 得 Error，TAIXU_TRAP=process 恢复原行为，2026-11-26；v0.60 调度泵接入 I/O 等待：本线程有活的 I/O 等待时不判死锁、阻塞等外部事件，I/O 等待的截止时间与定时器同序收割，2026-11-26；v0.59 取消向嵌套任务级联：被取消任务帧里再没人持有的 Future 所属的任务一并取消，2026-11-26；v0.58 系统句柄对象 `SysHandle`：引用计数、最后一个引用释放即关闭、不可发送，2026-11-26；v0.57 pkg.tx 的 deps 可写版本标签，taixu pkg get 联网取包进本地缓存、编译按锁里的版本解析；v0.56 第一段含点的导入说明符是包路径，按项目 pkg.tx 解析（包管理试验版：本地依赖）；v0.55 `catch`／`??` 默认值按期望类型取型；v0.54 工具链内建 `procCloseStream`、`procPid`；v0.53 main 体内与 test 块可直接 await、入口返回即取消未完成的任务、`detach` 发后即忘与丢弃 Future 报错、main 不能调用或导入、`Future<T>`／`Thread<T>` 句柄归一、std/task 泛型与 std/map_set 退役，2026-11-05；v0.52 字符串的整数位置与长度一律按字节——`strSlice`／`strFind` 取代 `strSub`／`strIndexOf`／`strByteSub`／`strByteIndexOf`、for-in 逐字符产出码点、码点字符字面量、`string` 的大小比较与 `strCompare`，2026-11-04；v0.51 越界即 trap 的 listGet／listPop／byteAt 与 Try 版、`List<T?>`、struct 更新 `{ ...t, f: v }`、对拷贝的无效写入报错、双变量 for-in 与 `range`、List 字面量、导入改名，2026-11-04；v0.50 None 收窄、三元 `c ? a : b`、可选链 `a?.b`，2026-11-03；v0.49 复合赋值、`void | Error` 的成功出口、catch 块里 continue／break、switch 臂合成，2026-11-03；v0.48 外部内存区 `FfiMem`，2026-11-02；v0.47 `from syscall "名字"`，2026-10-27；v0.46 外部结构体的 `Bytes` 字段，2026-10-26；v0.45 外部结构体按值传与返回，2026-10-26；v0.44 字符串的字节面 `strByteSub`／`strByteIndexOf`，2026-10-26；v0.43 外部结构体的字段可放回调与 `string`/`wstr`，2026-10-26；v0.42 工具链内建 `setEnv`，2026-10-26；v0.41 命令行参数须为合法 UTF-8，2026-10-25；v0.40 工具链子进程只继承标准三件，2026-10-25；v0.39 工具链子进程继承当前环境，2026-10-25；v0.38 同一 `Future` 多次 `await` 得同一结果，2026-10-24；v0.37 `Bytes` 批量操作 `bytesCopy`/`bytesFill`/`bytesGetLE`/`bytesGetBE`/`bytesSetLE`/`bytesSetBE`，2026-10-24；v0.36 外部函数签名里的 `string` 即 C 串、`cstr` 退场，C 变参参数 `...名: 类型`，任何 NaN 打印 `nan`，2026-10-24；v0.35 按目标选文件增 `x_<系统>_<架构>`、`x_unix` 两档，导入写法须与磁盘逐字节一致（3008），`from syscall` 等目标检查提前到语义分析，工具链内建 `hostArch`，2026-10-23；补记：macOS 的 `from "库"` 写 dylib 安装名，2026-10-24；补记：工具链例程在 macOS 可用，内存限额为看守线程事后整组 SIGKILL，类 Unix `tempDir` 去掉末尾 `/`，2026-10-24；补记：`taixu lsp`／`taixu mcp` 在 macOS 可用，`procSpawnLimited` 的子进程环境带回收 cookie，2026-10-24；补记：macOS 上可 `--debug` 构建与 `taixu dap`，2026-10-24；v0.34 FFI 借用期内改变 `Bytes` 长度一律 trap 4024，2026-10-23；v0.33 工具链 `procTryWrite`、FFI 调用期间 `Bytes` 迁移性增长 trap 4024、冻结 `Bytes` 交给 C 前 trap 4022，2026-10-23；v0.32 工具链原语 `procSpawnLimited`/`readLocalFileBytes`/`localEntryKind`/`localFileSize`，仅 `--toolchain`，2026-10-23；v0.31 早期实现、公开 VM 与无 `from` 的宿主 extern 退场（3033），2026-10-21；v0.30 补记通用内建 `eprint`、`listDir`、`entryKind`，语义不变，2026-10-19；v0.29 工具链内建 `fileSize`，仅 `--toolchain`，2026-10-19；v0.28 工具链内建 `currentDir`，仅 `--toolchain`，2026-10-18；v0.27 工具链进程与标准输入内建 `stdinRead`/`stdoutWrite`/`procSpawn` 等九个，仅 `--toolchain`，2026-10-18；v0.26 定宽数值第二步：定宽值的算术、位运算与移位按公共类型、溢出 trap 4004，`wrapAdd`/`wrapSub`/`wrapMul`，`f32` 运算与 `toStr(f32)`，字面量左右对称取型，`u64` 大字面量，窄元素 `List` 紧凑存放与 `bytesAsList`/`listAsBytes`，定宽整数作 Map/Set 键，2026-10-18；v0.25 线程、发送与共享：`threadSpawn`/`threadJoin`、可发送判定、`Shared<T>`、`Atomic<int>`，2026-10-17；v0.24 实现限制附录：原生链字段 32767、模块顶层绑定 32768、外部函数 61440、单函数常量 2^32 与跳转 ±2^31，泛型实例化嵌套 256 层＋单实例类型规模 2^20，2026-10-16；v0.23 定宽数值第一步 `i8`…`u64`、`isize`/`usize`、`f32` 与 `as`/`wrapTo`，FFI `declare function … from "库"`／`from syscall`、`declare type`／`declare struct`、按目标文件 `x_windows.tx`/`x_linux.tx`，`floatToBits`/`floatFromBits`，2026-10-15；v0.22 生成器 `function*`／`yield`／`Gen<T>`，2026-10-15；v0.21 原生异步与 async 中的 defer、原生 run/test/fmt、工具链系统内建，2026-10-14；v0.20 接口与泛型约束、List 值类型元素、编译器自带泛型 Map/Set，2026-10-14；v0.19 defer 与结构化错误：错误 enum、`T | E`、errAs/errWrap，2026-10-14；v0.18 Bytes 类型与编译期嵌入 embedBytes，2026-10-13；v0.17 目录创建 makeDir 与工具链专用 writeExecutable，2026-10-13；v0.16 二进制字节写出内建 writeFileBytes，2026-10-03；v0.15 字符字面量，2026-09-24；v0.9（定时器面与库层超时，2026-09-10；v0.8 异步与任务运行时；v0.7 闭包与函数类型；v0.6 语法糖三件；v0.5 List\<T\>；v0.4 declare function；v0.2 Weak\<T\>；v0.1 于 2026-09-03 评审通过）· **本文件为 D3 的 AI 消费版派生文档，D3 修订必须同步本文件**
**使用方式：** 作为系统提示或检索知识注入。组织假设：你已熟练 TypeScript，并了解 Rust 的 `?` 与显式内存概念——以下只讲差异与铁律，不教编程。

## 1. 一句话定位

TS 的皮（function/let/const/import/花括号）、静态类型朴实子集、**值语义显式**（struct 拷贝、堆引用要 `new`）、**错误是值不是异常**（`T | Error` 联合 + `?` 传播）。源文件扩展名 `.tx`。

## 2. 十条铁律（违反即编译错误或语义错误）

1. **强制分号**；块用 `{}`，4 空格缩进，字符串一律双引号；
2. 无 `var` / `this` / 原型链 / `==` 隐式转换（`==` 只用于同类型）；
3. **无异常**：可失败函数返回 `T | Error`，调用处用 `?` 传播或 `catch` 处理；
4. `switch` 是**表达式**、**无穿透**（无 break）、对 enum **必须穷尽**或含 `else =>` 臂；
5. 堆分配只有 `new`，类型写 `Ref<T>`；`p.x` 自动解引用；
6. `T?`（缺失，值 `None`）与 `T | Error`（故障，`err("msg")`）**是两个类型、不隐式互转**，跨通道用 `catch` 显式桥接；
7. `int`（64 位）与 `float`（f64）不隐式转换，用 `as`；v0.23 的定宽类型（`i32`、`u8`…）只往无损方向自动扩宽，收窄用 `as`（越界 trap）；v0.26 起定宽算术越界即 trap（环绕要显式写 `wrapAdd` 等）——计数、下标、累加一律用 `int`；
8. **失败值不得丢弃**：`readFile(p);` 裸写是编译错误，必须 `?`/`catch`/绑定/传参；Future 同样不得丢弃（v0.53），发后即忘写 `detach job();`；
9. `const` 对值类型**深层冻结**（字段不可改）；唯一例外 `Ref`：const 只锁重绑，对象字段可改（同 TS const object）；
10. 对象字面量 `{ x: 1 }` 需上下文类型（`const p: Point = { x: 1 }`），无上下文写 `Point { x: 1 }`。

## 3. 与 TS 差异速查表

| 主题 | TypeScript | 太虚 S1 | 备注 |
|---|---|---|---|
| 函数 | `function f(a: number): number {}` | `function f(a: int): int {}` | 形式几乎相同 |
| 数字 | `number` | `int` / `float` 分离；v0.23 另有定宽 `i8`…`u64`、`isize`/`usize`、`f32` | 互转必须 `as`——它是数值转换（越界 trap），不是 TS 的类型断言 |
| 空 | `null` / `undefined` 无处不在 | `T?` 是唯一入口，`None` 是唯一空值 | 非可选类型保证非空 |
| 错误 | `throw` + `try/catch` 语句 | `T \| Error` + `?` / `catch` **表达式** | 见 §4 |
| 空值合并 | `a ?? b` | `a ?? b`（v0.12 起＝catch 同构糖，None/Error 均合并） | 同形 |
| switch | 语句、fallthrough、break | 表达式、`case Pat =>`、穷尽检查 | 仅限 enum scrutinee |
| 对象 | 引用语义 | struct **值语义**；`Ref<T>` 才是引用 | `new` 产生 `Ref` |
| 相等 | 原始按值、对象按引用 | 值类型按内容；`Ref`/切片按同一性 | 心智一致 |
| 数组 | `Array` 引用 | `[N]T` 值拷贝；`[]T` 切片共享；`List<T>` 动态序列（无 `[]` 索引语法） | 字面量 `[1, 2, 3]`；List 经 `listNew/listPush/listPop/listGet/listSet/listLen`，也可方法语法 `l.push(v)`（§4.1） |
| 导入 | `from "pkg"` | `from "./相对路径"`；`from "std/模块"`（标准库）、`from "gui/模块"`（官方 GUI）；`from "github.com/名字/库/模块"`（包路径，v0.56：项目根要有 `pkg.tx`） | 扩展名省略；包路径第一段含点 |
| 枚举 | enum 无载荷 / 判别联合 | enum 变体**可带字段**（和类型） | 构造 `Expr.Add(l, r)`，模式 `case Add(l, r)` |

**联网取页**：`import { fetch } from "std/fetch"; const page = fetch("https://example.com/")?;`——同步、阻塞调用线程（界面程序放进工作线程，`fetchWith` 可传取消回调）；TLS 1.3、跟随跳转、chunked、gzip 由标准库处理。异步版 `const page = (await fetchAsync(url, fetchDefaults()))?;` 等网络时只让出本线程的调度泵（界面线程、异步服务端用它），取消就取消外层任务（`timeout` 或 `taskCancel`），连接随之关闭；名字解析仍是阻塞调用。发 POST 用 `fetchRequestWith(url, fetchPostText(文本, listNew()), fetchDefaults(), (): bool => false)`（二进制正文用 `fetchPost`，异步版 `fetchRequestAsync`）；大文件用 `std/fetch_download` 的 `fetchDownload(url, 路径, fetchDownloadDefaults(), (): bool => false)`（或 `fetchDownloadAsync`），中断后再次调用从断点续传。

**二进制数据一律用 `Bytes`**：`std/compress`（`zlibCompress`／`zlibDecompress`、`gzipCompress`／`gzipDecompress`、`deflate`／`inflate`）、`std/image`（`decodePng`／`encodePng`，`PngImage.pixels`）都收发 `Bytes`，不收 `List<int>`；`std/hash` 对 `Bytes` 求摘要用 `sha256Sum`（得 `Bytes`）或 `sha256SumHex`，`sha256Bytes`／`sha256Hex` 收的是 `string`；手上是 `List<int>` 时用 `std/bytes` 的 `bytesFromInts(xs)?`／`bytesToInts(b)` 转换。

**HTTP 服务端**（std/http_server，拉取式——太虚的函数值不能 await，所以不注册处理函数）：`const srv = (await httpListen("127.0.0.1:8080", httpServerDefaults()))?;` 然后 `while (true) { const req = (await httpAccept(srv)) catch (e) { break; }; detach handle(req); }`，`handle` 是普通 async 函数，里面可以 await，最后 `(await httpRespond(req, HttpResponse { status: 200, headers: listNew(), body: bytesFromStr("ok") }))?;`（每个请求恰一次；Content-Length、Date 由服务端补）。路由用 `httpRouter()`／`httpRoute(r, "GET", "/users/{id}", "user")`／`httpMatch(r, req)` 取路由名与参数，再 `switch` 分派；`httpShutdown(srv, 截止)` 优雅关闭。

**包路径导入（v0.57，包管理试验版）**：第一段含点的导入说明符是包路径，按编译入口向上最近的 `pkg.tx` 解析。

```tx
// app/pkg.tx —— 受限数据方言：只有这一条 const，字段表由工具链规定，不写类型
const pkg = {
    name: "github.com/me/app",
    deps: [{ path: "example.org/util", version: "local" }],      // local：由下面的 replace 给本地目录；或写版本标签如 "v1.2.3"
    replace: [{ path: "example.org/util", dir: "../util" }],     // 只在主项目里生效；依赖的依赖也写在这里
};
// app/main.tx
import { shout } from "example.org/util/strs";   // 包路径＋包里的模块；只能导入本包 deps 里声明过的包
```
`taixu pkg init`／`add <路径> --dir <目录>`／`get [<路径>@<版本>]`／`lock`／`verify` 维护清单与锁 `taixu.lock`；写版本标签的依赖用 `taixu pkg get` 联网取进本地缓存（GitHub、GitLab、Bitbucket、Codeberg、Gitee；先只取各版本的 pkg.tx、能力确认后才下载代码，失败自动重试、断点续传；私有仓库与 Gitee 的令牌设 `TAIXU_PKG_AUTH="主机=[用户:]令牌,…"` 或写进 netrc；`TAIXU_PKG_MIRROR` 配镜像，`taixu pkg serve` 把本机缓存当镜像提供、缺的按需回源，`--offline` 只用本机缓存，`taixu pkg vendor` 复制进 vendor/ 后编译从那里取；内容哈希与锁不符即拒绝），编译不联网、按锁里的版本从缓存解析；清单错误 3037，包图错误 3038（缓存里没有、缺本地来源、目录里的 `name` 不符），库在清单 `caps` 里声明用到的敏感能力（`fs.read` `fs.write` `net.connect` `net.listen` `env.read` `env.write` `proc.spawn` `ffi` `ffi.mem` 等），程序引用到的依赖函数用了未声明的能力报 3039（带调用链）；新依赖或升级带来的能力须 `taixu pkg get --allow <路径>=<能力>` 逐项确认、锁里记下（代理不能代为确认），`taixu pkg report <入口.tx>` 列出各依赖声明与实际用到的能力、`taixu pkg why <能力> <入口.tx>` 指出用到它的位置，包循环 3009。`std/`、`gui/` 随工具链，不写进清单。

## 4. 失败通道模型（模型最易错处，重点）

```text
function loadSource(path: string): string | Error {
    const text = readFile(path)?;          // ? = 解包或传播：失败则本函数立即返回该 Error
    if (len(text) == 0) { return err("empty source"); }
    return text;
}

// ? 的结果类型是成功侧 T —— const n: int = loadSource(p) catch 0;  n 是 int，不是 int?
// catch F 的 F 是"失败时顶上的值"，整体类型 = 成功侧 ∪ F 的类型：
//   risky() catch 0            → T          （默认值）
//   opt()    catch None        → T?         （缺失降级）
//   opt()    catch err("...")  → T | Error  （缺失升级）
// catch (e) { ... } 块：非 void 语境必须离开——return／panic，或在循环里 break／continue（块没有隐式返回值）
```

**禁止**：`try`/`throw`/`catch` 语句形式；`?` 结果标注为 `T?`；跨通道隐式转换。

**v0.49：复合赋值、`void | Error` 的成功出口、catch 块里 continue／break、switch 臂合成**：

```text
let total = 0;
for (line in lines) {
    const n: int = parse(line) catch (e) {   // 坏行跳过：catch 块在循环里可以 continue／break
        continue;
    };
    total += n;                              // 复合赋值 += -= *= /= %= &= |= ^=；没有 ++／--
}
function save(p: string, s: string): void | Error {
    writeFile(p, s)?;
}                                            // void | Error：走到末尾或 return; 即成功
function asText(j: J): string | Error {
    return switch (j) {                      // 臂按期望类型检查；无期望类型时 string 臂＋err 臂合成 string | Error
        case S(s) => s,
        else => err("不是串"),
    };
}
```

**v0.53：main 里直接 await、入口返回即取消任务、`detach`、句柄归一、std/task 泛型**：

```text
function main(args: []string): int {
    const f = fetch(1);                      // 调用即排队，f: Future<int>（async 函数写 T 或 T | Error 都得 Future<T>）
    const v = await f catch -1;              // main 体内直接 await：未完成时就地跑调度泵（v0.52 及以前 3024）
    detach log("done");                      // 发后即忘写 detach；裸写 log("done"); 报 3005（丢弃 Future）
    return 0;                                // 返回即取消仍未完成的任务（挂起中的先执行已登记的 defer）
}
test "能 await" { const v = await fetch(2) catch 0; assert(v > 0, "v"); }   // test 块同 main
const t = threadSpawn((): int | Error => await work());   // 只有直接写在实参里的箭头能 await；t: Thread<int>
// main 不能调用、取值、导入，不能写 async function main（3010／3008）；嵌套的普通箭头不继承外层的 await 资格（3024）
// main 返回即结束进程，未 join 的线程随之终止——要线程跑完就 threadJoin；无人 await 的失败任务静默
// std/task、std/pool 泛型：taskGroupNew<int>()、timeout<T>(f, ms)；std/map_set 退役：Map／Set 用 prelude，objToMap 在 std/json
```

**v0.52：字符串的整数位置一律按字节、for-in 逐字符、码点字面量、字符串比较**：

```text
const at = strFind(s, ":");                  // 字节下标，没有得 -1（取代 strByteIndexOf、strIndexOf）
const key = strSlice(s, 0, at);              // 字节区间 [0, at)；越界或切在字符中间 trap 4002（取代 strByteSub、strSub）
for (c in "太虚") { ... }                    // 逐字符：c 是码点 int（v0.51 及以前逐字节）
for (i, c in s) { ... }                      // i 是该字符首字节的字节偏移，可直接交给 strSlice
if (c == '太') { ... }                       // 字符字面量可为任一单个字符，值为码点（22826）
if (name < other) { ... }                    // string 按字节字典序（即码点序）比大小；strCompare(a, b) 得 -1／0／1
import { slice, find, count } from "std/utf8";   // 按“字”数的少数场合：码点版 slice／find／count（O(n)）
let i = 0; while (i < len(s)) { const b = byteAt(s, i); i += 1; }   // 逐字节
// strSub／strIndexOf／strByteSub／strByteIndexOf 已移除：报 3001，诊断给逐字等价的改写
// std/text：padStart／padEnd／truncate 按显示列宽（汉字 2 列），displayWidth(s)；按字节的是 …Bytes 版
```

**v0.51：越界即 trap、`List<T?>`、struct 更新、双变量 for-in、`range`、List 字面量、导入改名**：

```text
const x = listGet(xs, i);                  // 越界 trap 4002（同 listSet）；可能越界用 listTryGet(xs, i) ?? 默认值
const c = byteTryAt(src, pos) ?? 0;        // 扫到串尾的循环用 Try 版；byteAt 越界 trap
const top = listPop(stack);                // 空表 trap；可能为空用 listTryPop(stack)
const slots: List<int?> = [1, None, 3];    // 元素可为 T?；期望 List<T> 时数组字面量构造 List
if (mapHas(m, k)) { const v = mapAt(m, k); }   // Map<K, V?>：mapGet 定向拒绝，用 mapHas＋mapAt（缺键 trap）
const done = { ...todo, done: true };      // struct 更新：展开写在最前，其余字段从 todo 拷贝
for (i, name in names) { ... }             // List／数组／切片：（下标, 元素）
for (i in range(n)) { ... }                // range(n)／range(a, b)：计数循环、不分配，只用于 for-in
import { truncate as cut } from "std/text";    // 导入改名
let t = listGet(todos, i); t.done = true;  // ✗ 3036：t 是拷贝、写完再没读——改完 listSet(todos, i, t)，或存 Ref<Todo>
```

**v0.50：None 收窄、三元 `c ? a : b`、可选链 `a?.b`**：

```text
function city(u: Ref<User>?): string {
    if (u == None) { return "-"; }           // 之后 u 收窄为 Ref<User>（只对 const 局部与参数；let、字段不收窄）
    return u.name + (u.addr?.city ?? "");    // ?. 可选链：addr 为 None 时整条为 None，结果 string?
}
const label = score >= 60 ? "及格" : "不及格";   // 三元：最低一层、右结合；两支合成同 switch 臂
const n = x != None ? x * 2 : 0;               // 三元两支同 if 收窄
const v = c ? x? : 0;                          // then 支以传播结尾照常；条件以 ? 结尾要加括号 (x?) ? a : b
const f = (listTryGet(xs, 0)?).name;           // “传播后取字段”写 (x?).f——x?.f 已是可选链
```

**v0.19：defer 与结构化错误**：

```text
enum ConfigError extends Error {                        // 错误 enum：每个变体必须带消息
    Missing(path: string) = `找不到配置文件 ${path}`,   // 模板只能插值本变体字段
    Io(path: string, cause: Error) = `读取 ${path} 失败`, // 名为 cause 的 Error 字段＝原因
    Empty = "配置为空",
}

function load(path: string): Config | ConfigError {    // 失败侧可以是错误 enum
    const f = open(path) catch (e) { return ConfigError.Io(path, e); };
    defer { close(f); }                                 // 离开本块时执行（后进先出）
    if (empty(f)) { return ConfigError.Empty; }         // return 变体即失败；这里不能 return err(...)
    return parse(f);
}

// 调用方：catch (e) 中 e 是 ConfigError，可 switch 穷尽；? 只能同种传播或放宽成 Error
// errAs<ConfigError>(e) 从 Error 取回种类（得 ConfigError?）；errWrap(e, "上下文") 包一层；e.cause: Error?
// toStr(e) → "ConfigError.Missing: 找不到配置文件 a.conf"，有原因时追加 "；原因：…"
// main 可返回 int | Error：失败时 toStr(e) 写 stderr，退出码 1
```

- `defer` 是块作用域：循环体里的 `defer` 每一轮结束都会执行；体内不能 `return`、`?`、`await`，不能用 `break`/`continue` 跳出；`async` 函数内可用（v0.21，见下）。

**v0.20：接口、泛型约束、List 值类型元素与 Map/Set**：

```text
interface Shape {                        // 只有方法签名，不写接收者
    area(): float;
    name(): string;
}
struct Circle { r: float }
function circleArea(c: Circle): float { return 3.14 * c.r * c.r; }  // 约定名：类型名小写开头＋方法名
function circleName(c: Circle): string { return "circle"; }         // Circle 自动实现 Shape（不写 implements）

const shapes: List<Shape> = listNew();
listPush(shapes, Circle { r: 1.0 });     // 期望类型是接口时自动装入（值类型在装入时拷贝）
for (s in shapes) { print(s.name()); }   // 接口值调用＝动态分派

function maxOf<T extends Comparable<T>>(xs: List<T>, first: T): T { … }  // 每个类型参数至多一个接口约束
// 带约束的模板在定义处按约束检查：对 T 只能调用约束里的方法（及赋值、传参、存储、==），否则 3031

const ages: Map<string, int> = mapNew(); // 编译器自带 prelude：Map/Set，键须实现 Hashable
ages.set("li", 30);
const a = ages.get("li") catch 0;        // get 得 V?
for (k, v in ages) { … }                 // 插入序
const seen: Set<int> = setNew();
seen.add(3);                             // 得 bool：是否新加入
function pointHash(p: Point): int { return p.x * 31 + p.y; }        // 自定义键：写 xxxHash
```

- 接口值是共享句柄（同 `Ref`）：不能 `==`、不能 `switch`、不能取字段、不能再包 `Ref`；没有取回具体类型的手段。
- `List` 元素可以是 struct/enum/定长数组：存入、取出都拷贝；要原地修改就存 `Ref<T>`。
- `float` 不能作 Map 键（没有 `floatHash`）；函数值、接口值也不能作键。
- 实现函数写在类型声明所在的模块即可（不需要 export），泛型代码与其他模块都能找到。
- 跨错误种类不会隐式转换：`?` 从 `T | A` 传播到返回 `U | B` 的函数是编译错误，用 `catch` 显式转换或把失败侧改为 `Error`。

**v0.21：async 中的 defer、原生 run/test/fmt 与工具链系统内建**：

```text
async function copyOut(path: string): int {
    const f = open(path) catch (e) { return -1; };
    defer { close(f); }                  // 正常返回、错误返回、挂起中被取消，都会执行
    await sleepMs(0) catch (e) { return -1; };
    return 0;
}
```

- 任务挂起中（`await`、`taskAwaitAny` 未决）被 `taskCancel` 取消时，从挂起点按后进先出执行已登记的 `defer`，观察者得 `err("task cancelled")`；这时 `taskCancelled()` 为真。未启动就被取消的任务不执行任何 `defer`。`defer` 体内不能 `await`（3026）。
- 就绪队空、但还有未到期的定时器时，调度泵等到最早的定时器到期再继续，不判死锁（单任务 `await sleepMs(50)` 可以正常结束）。
- 等 I/O 不算死锁（v0.60）：有任务（或 main）在等套接字可读、可写、有连接进来时，调度泵阻塞在 I/O 上等外部事件，不 trap 4014——`main` 里 `await accept(l, 0)` 而一直没人连，程序就一直等。要限时，给 std/net 的操作传截止时间（std/deadline 的 `deadlineAfterMs`）或用 `timeout<T>`。
- 同一 `Future` 可以多次 `await`（v0.38），每次得同一结果（与 future 共享：列表、结构体等引用类型得同一对象）；已取消的每次得 `err("task cancelled")`。`threadJoin` 不同：每个线程只能 join 一次，第二次得 `Error`。
- `async` 函数的失败侧仍只能是 `Error`（错误 enum 失败侧 3028）。
- 原生 `taixu run <file.tx> [程序参数...]`：文件之后的参数全部交给程序；`taixu test` 每个 test 块一个进程；`taixu fmt [--write|--check]` 由原生实现，以冻结兼容夹具和幂等性检查验证；规范形里泛型尖括号紧贴（`List<int>`、`Map<string, List<int>>`、`wrapTo<i32>(x)`，2026-10-25 起，此前排成 `List< int>`），`??` 两侧一空格（`a ?? -1`，此前排成 `a?? - 1`）。
- `hostTarget` `getEnv` `setEnv`（v0.42） `runProcess` `tempDir` `removeFile` `selfExePath` `monoNs`，以及 v0.27 的进程与标准输入内建 `stdinRead` `stdoutWrite` `procSpawn` `procWrite` `procRead` `ioWait` `procKill` `procWait` `procClose`（v0.54 增 `procCloseStream` `procPid`）、v0.28 的 `currentDir`、v0.29 的 `fileSize`、v0.32 的 `procSpawnLimited` `readLocalFileBytes` `localEntryKind` `localFileSize`、v0.33 的 `procTryWrite` 与 v0.35 的 `hostArch` `localListDir`，是**工具链专用**内建（编译器自身使用，仅 `--toolchain` 构建可用，否则 3001）——生成应用代码时不要使用。
- 以 `__rt` 开头的名字是标准库的内部内建（D3 v0.24 §7），只有标准库模块能调用，用户代码调用报 3001——生成应用代码时不要使用。

**v0.22：生成器 `function*`／`yield`／`Gen<T>`**：

```text
function* range(from: int, to: int): int {   // 声明写元素类型 T；调用得 Gen<int>
    let i = from;
    while (i < to) {
        yield i;                              // 只作语句；暂停并产出 i
        i = i + 1;
    }
}                                             // 走到末尾或 return; 即结束

const g = range(0, 3);                        // 只建生成器，函数体一行都不执行
const a = genNext(g) catch -1;                // genNext(g)／g.next() 得 T?：这里是 0
for (x in g) {                                // 接着取 1、2；None 即结束
    if (x == 1) { break; }                    // 提前离开（break/return/?）即关闭生成器
}
print(toStr(genNext(g) catch -1));            // 已关闭：None → -1

interface Source { items(): Gen<int>; }       // 生成器函数的类型就是 (参数) => Gen<T>
const make: (int, int) => Gen<int> = range;   // 经函数值、接口调用同样只建生成器
```

- `genNext(g)` 得 `T?`，不是 TS 的 `{ value, done }`；取完之后恒为 `None`；不能给 `next` 传值；`yield` 只作语句（不能写 `const v = yield x;`）。
- `yield` 只能直接写在生成器函数体内（生成器里的箭头函数中不行）；生成器体内 `yield` 是关键字，不能作变量名（生成器之外仍是普通标识符）。
- 元素类型不能是 `void`、`T?`、`T | Error`、`Error` 或错误 enum（3032）——要产出错误就包进 struct 或 enum。
- 生成器体内不能 `?`（用 `catch` 就地处理）、`return` 不能带值（3032）、不能 `await`（3024）、不能 `defer`（3026）、不能直接调用 `taskAwaitAny`（3032）。
- `Gen<T>` 是句柄：赋值、传参、存进 struct 字段或 `List` 都共享同一个生成器与进度；不能 `==`（3032）；for-in 只收单变量。
- 生成器运行中再对它自身取值是运行期 trap（4017，退出码 3）。丢弃或关闭生成器不执行生成器体，只释放它持有的值。
- 每次取值整块搬移生成器的局部变量，适合一般用途；极热路径上的逐元素迭代仍宜手写循环。
- 没有 `async function*`、`yield*`、箭头生成器与自定义迭代器协议。

**v0.23：定宽数值（第一步）**：

```text
const port: u16 = 8080;                  // 字面量按期望类型取型；越界即编译错误 3034
const n: int = port;                     // 无损方向自动扩宽：u16 → int
const b: u8 = (n % 256) as u8;           // 收窄必须 as；越界运行期 trap 4018
const all: u64 = wrapTo<u64>(-1);        // 2^64−1：取低位重解释用 wrapTo，不检查
const hr: i32 = wrapTo<i32>(0x80004005); // Win32 HRESULT 一类位串
const next: int = port as int + 1;       // 计数、累加用 int：先转 int 再算
print(toStr(port) + " " + toStr(all));   // toStr 接受定宽整数（u64 按无符号）
```

- 类型名 `i8 i16 i32 u8 u16 u32 u64 isize usize f32`；`i64`/`f64` 就是 `int`/`float`。这些名字与 `i3`、`u128` 一类 `i`/`u`＋数字的名字不能再作 struct/enum/interface/类型参数名（3034）。
- 默认不变：字面量和未标注推断仍是 `int`/`float`。**计数、下标、累加用 `int`**；定宽只用于存储、外部函数签名与确实需要宽度的地方。
- 自动扩宽只在赋值类位置（带类型的绑定、赋值、实参、返回、字段、`List` 元素、`catch` 默认值）、只往无损方向（v0.55：`catch`／`??` 所在位置有更宽的期望类型时，默认值按它取型、整体得它，如 `const v: int = bytesGetLE<u16>(b, 0) catch -1`；不写类型则默认值须在成功侧类型范围内，否则 3034）：`u8→u16→u32→u64`、`i8→i16→i32→int`、`u32→int`、`f32→float` 等；`u64`/`usize` → `int` 要写 `as`；整数与浮点之间永远要 `as`。
- `as` 是**数值转换**，不是 TS 的类型断言：收窄越界 trap 4018；浮点转整数向零截断，越界与 NaN trap 4005。`as` 优先级高于一元负号：写 `(-3.9) as i8`，不要写 `-3.9 as i8`。
- `wrapTo<T>(x)` 取低位、不检查——只用于位串与常量，类型实参必须写出。
- `u64`/`usize` 与有符号类型不能直接比较（3034）。v0.23 禁止的定宽算术、位运算与移位、`toStr(f32)`、超过 i64 最大值的 `u64` 字面量，v0.26 起都可以写，见下文 v0.26 段。

**v0.23：FFI——调用系统库与系统调用**（原生编译器支持）。**应用代码不要手写绑定**：文件、目录、环境变量、网络、数学等标准库已覆盖的能力一律用标准库；签名写错（参数个数、宽度）会悄悄破坏内存、运行时查不出。外部声明只写在标准库与平台层模块里，写法见 §8.1。

**v0.25：线程、发送与共享**：

```text
struct Config { name: string, sizes: List<int> }
struct Stats { hits: Atomic<int>, best: Atomic<int> }

function work(cfg: Shared<Ref<Config>>, st: Shared<Ref<Stats>>, id: int): int {
    const c = sharedGet(cfg);                 // 冻结的只读对象图：读不加锁
    const s = sharedGet(st);
    atomicAdd(s.hits, listLen(c.sizes));      // 可变的共享状态只能放 Atomic<int>
    return id;
}

const cfg = sharedNew(new Config { name: "a", sizes: sizes });   // 深拷贝进共享区，原对象照常可写
const st = sharedNew(new Stats { hits: atomicNew(0), best: atomicNew(-1) });
const ts: List<Thread<int>> = listNew();
let i = 0;
while (i < 4) {
    const id = i;                             // 捕获在 threadSpawn 时深拷贝进新线程
    listPush(ts, threadSpawn((): int => work(cfg, st, id)));
    i = i + 1;
}
for (t in ts) { print(toStr(threadJoin(t) catch -1)); }        // join 得 T | Error
print(toStr(atomicLoad(sharedGet(st).hits)));
```

- **隔离**：每个线程有自己的对象图。`threadSpawn` 深拷贝函数的捕获，`threadJoin` 深拷贝回结果（图内共享与环保持）；之后双方改各自的那一份，互不可见。模块级 `let` 每线程一份，新线程从初值开始（模块初始化里的副作用每个线程各发生一次）。
- `threadSpawn` 收无参、非 `async`、非生成器的函数值；`threadJoin(t)` 得 `T | Error`——同一线程第二次 join、线程创建失败都得错误值；线程函数自己返回 `T | Error` 时错误原样带回。放掉 `Thread` 句柄线程照常跑完；但 `main` 返回即结束进程、未 join 的线程随之终止（v0.53）——要线程跑完就 `threadJoin`。
- **不可发送**（3035，指出成分与路径）：`Weak`、`Future`、`Gen`、`Thread`、`SysHandle`、`declare type` 句柄，以及 `Atomic<int>`（只能放进 `sharedNew`）。函数值、接口值静态放行，里面装的捕获或具体类型不可发送时在发送点 trap 4021。
- **`Shared<T>` 深度不可变**：从 `sharedGet` 取出的对象写字段、写下标、`listPush`/`listSet`/`listPop`/`listInsert`/`listRemoveAt`、`bytesSet`/`bytesPush`/`bytesAppend`，以及把冻结的 `Bytes` 或外部结构体 `Ref` 交给外部函数，都 trap 4022——要改就新建一份。`Shared` 句柄本身可以发送（不拷贝内容）、可以嵌进别的 `sharedNew`。
- 同一线程里句柄活着时 `sharedGet` 返回同一个根；根是 struct 值、enum 值、定长数组时交一份拷贝（可写，里面的 `Ref`/`List` 仍冻结）。大数据要零拷贝就用 `Shared<Ref<T>>` 或 `Shared<List<…>>`。
- `Atomic<int>` 只有 `atomicNew`/`atomicLoad`/`atomicStore`/`atomicAdd`（返回旧值，溢出 trap 4004）/`atomicCas`（返回是否换成），内存序都是 seqcst；`Atomic<float>` 等不存在（3020）。`sharedNew` 拷贝的是值单元的当前值：原对象里的 `Atomic` 与共享区里的是两个单元。
- `SysHandle`（v0.58）是标准库持有系统句柄（套接字、文件）的对象：最后一个引用释放即关闭（任务被取消时也一样），不用手写关闭；跨线程用标准库的 detach／adopt 交接一次性令牌。用户代码不能直接创建它（`__rt` 内建只供标准库）。
- `Thread`、`Shared`、`Atomic`、`SysHandle` 都不能 `==`（3002）、不能 `toStr`。线程里的 trap（v0.61）：子线程的运行期 trap（越界、溢出、`panic` 等）只结束该线程——不执行 `defer`、`threadJoin` 得到消息为诊断（位置、运行期码名、说明）的 `Error`，进程与其他线程照常；主线程 trap 仍终止进程（退出码 3）。环境变量 `TAIXU_TRAP=process`（`taixu run --trap=process`，`taixu test` 缺省如此）恢复“任一线程 trap 即终止进程”。可预见的失败仍让线程函数返回 `T | Error`；被 trap 结束的线程同正常结束一样，打开的套接字等句柄随即关闭、共享区引用随即放掉（v0.62）；外部回调里的 trap 仍终止进程；服务端由监督代码重起线程。
- 线程间传值（v0.63）：`std/channel` 的有界通道——`const ch: Channel<Job> = channelNew(64)`，`channelSend(ch, v)`（深拷贝，满时阻塞）、`channelRecv(ch)`（空时阻塞）、`channelRecvUntil`／`channelSendUntil`（std/deadline 的截止，到期 `ChannelError.TimedOut`）、`channelTryRecv`（不等，空得 None）、`channelClose`（之后发送得 `ChannelError.Closed`，接收取完余量后得 Closed）；元素类型须可发送（不可发送在 channelNew／channelSend 处报 3035），通道句柄可随捕获与消息发送；同步收发阻塞的是线程。异步接收（v0.64）：`await channelRecvAsync(ch)`／`channelRecvAsyncUntil(ch, 截止)`，空时只让出本线程的调度泵（失败侧是 Error，值为 ChannelError），等待期间不判死锁；要限时用 Until 变体，别在外面套 timeout。同时等几个通道用选择器：`const s: Ref<Select<Ev>> = selectNew();`，`selectRecv(s, ch, (v: T): Ev => …)` 逐个登记接收分支（返回分支号），`selectOnClosed(s, 分支号, (): Ev => …)` 给关闭的通道一个结果，再循环 `(await selectWait(s))?`（要限时用 `selectWaitUntil`，不等用 `selectTry`，得 `None` 表示没有就绪的）；只有接收分支，类型 `Select` 也要导入。
- 没有 `Mutex`、条件变量、线程池；`async`/`await` 只在本线程内调度，任务不跨线程。

**v0.26：定宽数值第二步——算术、位运算、`f32` 运算与紧凑存储**：

```text
const a: u8 = 200;
const b: u8 = 50;
const s = a + b;                          // u8 + u8 得 u8：250；超过 255 即 trap 4004「u8 加法溢出」
const w = wrapAdd(a, a);                  // 144：要环绕就显式写 wrapAdd/wrapSub/wrapMul
const total: int = a as int + 300;        // 计数、累加仍用 int
const i: i32 = -7;
const u: u32 = 3;
const mixed = i * u;                      // 按公共类型计算：i32 与 u32 得 int（-21）
const k = 1 + b;                          // 字面量取另一侧的类型（左右对称）：u8
const fnv: u64 = 14695981039346656037;    // 期望 u64/usize 时字面量可到 2^64−1
const hi = fnv >> 32;                     // 移位结果取左侧类型；无符号 >> 是逻辑右移
const f: f32 = 0.1;
print(toStr(f * 3.0));                    // f32 每步舍入到 f32；toStr(f32) 取最短往返：0.3
print(toStr(0.0 / 0.0));                  // 非有限值打印 inf、-inf、nan；任何 NaN 都是 nan（不带符号，v0.36）

const buf: List<u8> = listNew();          // 窄元素 List 每个元素占 1 字节，用法不变
listPush(buf, 0x7f);
const raw = listAsBytes(buf);             // 零拷贝：raw 与 buf 是同一个对象，改一边另一边可见
const seen: Set<u32> = setNew();          // 定宽整数可作 Map/Set 的键
```

- 算术 `+ - * / %` 与位运算 `& | ^` 按公共类型：一侧能无损扩宽到另一侧取较宽者，否则取两侧都能扩到的最小类型（`u8 + i8` 得 `i16`，`i32 + u32` 得 `int`）。`u64`/`usize` 与有符号类型、定宽整数与浮点之间没有公共类型（3034，先 `as`）。
- 整数越界一律 trap 4004（消息写明类型）；除零 4001；有符号最小值 / −1 trap，% −1 得 0；无符号用无符号除法。**没有静默环绕**——哈希、校验和、随机数一类要环绕的写 `wrapAdd`/`wrapSub`/`wrapMul`（类型实参可省，由两个实参推出；`wrapMul<int>` 即 `imul`）。
- 无符号值不能取负（3034）：要二补码写 `wrapSub<u32>(0, x)`。`~` 只用于整数，在类型宽度内取反。
- 移位结果取左侧类型，计数可为任一整数类型、须在 0..宽度−1（`u8` 为 0..7），否则 trap 4016；`<<` 舍去超出宽度的位；`>>` 对有符号是算术右移、对无符号是逻辑右移；`>>>` 在类型宽度内逻辑右移（`i8` 的 −1 >>> 1 得 127）。
- 字面量取另一侧的类型、左右对称：越出该类型的范围报 3034（`s + 300`、`300 < s`，`s: u8`）；与 `f32` 比较的浮点字面量按 f32 取值。`1 + x`（`x: float`）现在也合法。v0.23 写下的字面量在左的定宽比较因此有两处变化：`300 < s` 由合法变为 3034，`0.1 < f`（`f: f32` 由 `0.1` 初始化）由 `true` 变为 `false`——与右侧写字面量一致；要按更宽的类型比较就写 `300 < s as int`、`0.1 < f as float`。
- `f32` 运算每步舍入到 f32，溢出得 inf、不 trap；`f32` 与 `float` 都不支持 `%`（3002）。
- 期望类型为 `u64`/`usize` 时整数字面量可到 2^64−1（`0x`/`0o`/`0b` 也行）；其余位置超过 int 上限仍报 1004。
- `List<T>`（`T` 为 `i8`…`u32` 或 `f32`）按元素宽度紧凑存放，行为与其他 `List` 完全相同；大批字节、像素、样本用 `List<u8>`/`List<f32>`。
- `Bytes` 与 `List<u8>` 是两个类型（`bytesGet` 照旧得 `int?`）。`bytesAsList(b)`／`listAsBytes(l)` 零拷贝互转，**得到的是同一个对象**：改一边另一边可见（`listPop` 缩短长度也是）；要独立副本用 `bytesSlice(b, 0, len(b))`。只收 `Bytes` 的地方（`writeFileBytes`、外部函数）先 `listAsBytes`；`listAsBytes` 只收 `List<u8>`（`List<int>` 报 3002）；按 `u8` 遍历 `Bytes` 写 `for (x in bytesAsList(b))`。
- 定宽整数可作 `Map`/`Set` 的键（prelude 的 `i8Hash`…`usizeHash`，`x.hash()` 可用）；`f32` 同 `float`，不能作键（`Map<f32, V>` 报 3030）。
- 用法分工不变：**计数、下标、累加用 `int`**——`u8` 累加在 255 处就会 trap。

## 4.1 语法糖三件（v0.6；书写层面的糖，零新语义）

```text
// 1) 方法语法：recv.name(args) ≡ 约定函数调用（接收者作首参）
nums.push(v);                 // ≡ listPush(nums, v)    内建/库按 TypeName_method→驼峰约定
m.set(k, j); m.get(k);        // ≡ mapSet(m, k, j); mapGet(m, k)   （需 import）
p.magnitude();                // ≡ magnitude(p)         鸭子方法：首参为该类型的用户函数
// 解析序冻结：变体构造 Expr.Add(l,r) 优先 → 约定名（listPush…）→ 同名用户函数 → 否则编译错误。

// 2) for-in：for (x in iterable)——解糖为计数循环，迭代序＝容器迭代序
for (x in nums) { acc = acc + x; }        // List：元素（下标序）
for (c in "太虚") { ... }                 // string：v0.52 起逐字符，c 为码点（int）；for (i, c in s) 的 i 为字节偏移
for (v in arr)  { ... }                   // 数组 [N]T / 切片 []T：下标序
for (i, x in nums) { ... }                // v0.51：List／数组／切片的双变量为（下标, 元素）
for (i in range(n)) { ... }               // v0.51：range(n)／range(a, b) 计数循环、不分配
for (k, v in m) { ... }                   // Map（stdlib）：键、值——插入序红线；mapKeys/mapGet 需导入
// 可迭代面冻结于上述四类；`in` 是上下文关键字（其余场合可用作普通标识符）。

// 3) 字符串插值：`a=${expr} b` ≡ "a=" + toStr(expr) + " b"
print(`total=${total(nums)}!`);           // 段类型面＝toStr 之面：int/float/bool/string/Error（D3 v0.11 起 Error 值可读化）
let s = `a\tb\`q\${lit}$x`;               // 转义：\n\t\r\\\"\0\u{..} ＋ \` 与 \$；裸 $ 非段首为字面
// 4) 字符字面量（v0.15）：'a' ＝ int 码点（97），v0.52 起可为任一单个字符（'太' ＝ 22826）
let c = 'x', nl = '\n', q = '\'';          // 转义集 \n \t \r \\ \' \0；空/多字符/\u{..}（评估位）拒绝（1005）
```
注意：模板串**不支持嵌套**（段内再写反引号是编译错误）；段里 `Ref`/`List` 等值要先转 string（沿 toStr 诊断）。

## 4.15 语言核心回补（D3 v0.10；List 删除/插入＋子串与查找＋错误读取）

```text
// List 删除/插入（越界 trap；insert 的 i==len 即尾加）
listRemoveAt(xs, 2);                 // 索引删除——被删元素释放（void）
listInsert(xs, 0, 42);               // 头插；listInsert(xs, listLen(xs), v)＝尾加

// string 的整数位置与长度一律按字节（D3 v0.52；与 len、byteAt、Bytes 同一单位）
strSlice("ab太虚", 2, 5);            // "太"——字节区间 [2, 5)；越界、终点小于起点或切在字符中间 trap 4002
strFind("测试.tx", ".");             // 6（字节下标）；缺席 -1；空针 0；结果可直接交给 strSlice
strSplit("a,太,虚", ",");            // List<string>；空分隔符 trap；空片保留
// 按“字”的少数场合用 std/utf8：slice(s, from, to)／find(s, t)／count(s)（码点，O(n)）
// strSub／strIndexOf（v0.10 码点面）与 strByteSub／strByteIndexOf（v0.44）v0.52 移除，报 3001 并给改写

// 错误读取：e.message 是消息面；toStr(err) ⇒ "Error: <message>"（D3 v0.11 值级可读化）
const v = mayFail() catch (e) { print(e.message); return 1; };
```

## 4.16 用户泛型（v0.13；D3 v0.13——单态化）

```tx
// 函数泛型：型参推断（实参型）／期望型／显式三通道。
function id<T>(x: T): T { return x; }
const a = id(7);            // T=int（推断）
const b = id<int>(7);       // 显式类型实参
// struct 泛型：类型位带实参。
struct Pair<A, B> { first: A, second: B }
const p: Pair<int, string> = { first: 1, second: "x" };
const q = Pair<string, int> { first: "x", second: 1 };  // 名前缀字面量
// List<T> 形参推断：
function first<T>(xs: List<T>): T? { ... }
```

- **单态化语义**：每型参组合一个实例（`id#int`/`id#string`）——运行期零开销；同组合复用同一实例。
- 实例化后即普通函数：失败通道（`T?`/`T | Error`）、方法糖、闭包捕获全部同语义。
- 不可推断时报错：型参仅出现在返回位且无期望型→用显式 `f<int>(…)`。
- 泛型只到函数/struct；enum 泛型、泛型闭包、where 子句、多约束 `A & B` 不在 S1。v0.20 起类型参数可带一个接口约束 `T extends I`（见 §4 的 v0.20 段）。
- 实例化嵌套不超过 256 层、单个实例的类型参数规模不超过 2^20 个类型节点（v0.24；不限每程序实例总数）。其余容量上限见 D3 附录 A（原生链：struct 字段 32767、模块顶层绑定 32768、单函数寄存器 65535、函数参数 65534）。

## 4.17 位运算（v0.14；D3 v0.14/§6.13）

```tx
const a = 12 & 10;      // 8   位与
const b = 12 | 10;      // 14  位或
const c = 12 ^ 10;      // 6   位异或
const d = ~5;           // -6  位非（一元）
const e = 3 << 4;       // 48  左移
const f = -16 >> 2;     // -4  算术右移（符号扩展）
const g = -16 >>> 1;    // 逻辑右移（高位补零——hash/加密用例）
const w = imul(a, b);   // 64 位环绕乘（`*` 溢出 trap 的分立面）
```

- **操作数恒 int**（64 位二补码）——float/bool 结构化拒绝（3002），无隐式转换；v0.26 起也可为定宽整数（与或异或取公共类型、移位取左侧类型，见 §4 的 v0.26 段）；
- **移位计数须 0..63**（定宽整数为 0..宽度−1）：界外（含负数）运行期结构化 trap `shift_count`——非 JS 掩码，无 `x << (n & 63)` 隐藏控制流；
- **优先级 TS 同构**：`+ -` > 移位 > 比较 > `&` > `^` > `|` > `&&` > `||`；
- `>>`＝算术右移（`sar`）、`>>>`＝逻辑右移（`shr`）——两者并存，hash 场景用 `>>>`；
- `imul` 为内建函数（非运算符）：64 位环绕语义；与 `*`（溢出 trap）语义分立；
- 词法：`& ^ ~` 为 token；`<< >> >>>` 无独立 token——解析器按零空白邻接组合（`a > > b` 带空白形是错误非位移）。

## 4.2 闭包与函数类型（v0.7；§6.11）

```text
const add: (int, int) => int = (a: int, b: int): int => a + b;   // 参数/返回必须显式（唯一箭头形式）
function makeAdder(n: int): (int) => int {
    return (x: int): int => x + n;     // 捕获＝创建时值快照；闭包体内被捕获名只读
}
btn.onClick = (target: int): void => { ... };  // fn 类型字段直调（GUI 回调主用例）
```

- **捕获＝值快照**：值类型 clone 进闭包；句柄（`Ref`/string/`List`/函数）共享——要可变状态持 `Ref`；对捕获名赋值是编译错误（3023）；
- **双形态**：箭头字面量＝env 形态；具名函数值（`const f: (int) => int = helper;`）＝fnv 形态；两者同型调用，函数类型不可 `==`；
- 嵌套闭包＝再次捕获；自指（`const f: ... = (…) => f(…)`）不可见——递归走普通函数。

## 4.3 异步与任务运行时（v0.8；§6.12）

```text
async function fetchScore(id: int): int {      // 声明写成功侧 T（写 T | Error 同样得 Future<T>）
    if (id < 0) { return err("bad id"); }      // 体内 return err 合法
    return id * 10;
}
async function join(fut: Future<int>): int {
    const v = (await fut)?;                     // 产出 T | Error
    return v;
}
function main(args: []string): int {
    const fut = fetchScore(3);                  // 调用即排队（惰性入队），fut: Future<int>
    const v = await join(fut) catch -1;         // main 体内可直接 await：未完成时就地跑调度泵（v0.53）
    detach fetchScore(4);                       // 发后即忘；裸写 fetchScore(4); 是 3005
    return 0;                                   // 返回即取消仍未完成的任务
}
```

- **await 两条件**：写在 async 函数／async 箭头体内，或同步入口——`main`、`test` 块、直接写在 `threadSpawn(…)` 实参里的箭头（v0.53）——内；嵌套的普通箭头不继承外层，普通同步函数里报 3024（要等待就声明 async）；操作数须 `Future<T>`（3025）；结果接 `?`/`catch` 同普通联合；
- **全序确定**：调用 async 函数＝入 FIFO 就绪队即返回（调用＝排队，不急切执行）；入口里的 await 未完成时就地运行调度泵，按 FIFO 跑任务——启动序/完成序/唤醒序全部确定；唯一的例外是 I/O（v0.60）：数据何时到达、同一批里不同连接的先后取决于外部，用到网络的测试只断言与时序无关的结果；
- **I/O 等待（v0.60）**：泵每轮先收割到期定时器（含 I/O 截止时间），本线程有活的 I/O 等待且还有就绪任务时再零超时查一次 I/O，然后跑一轮任务；就绪队空时在 I/O 上等、最长到最早的定时器。**有活的 I/O 等待（有任务或入口在等它）时不判死锁**——等外部事件不是等待环，要限时就设截止时间或用 `timeout<T>`；
- **挂起**：await 未决时任务挂起，future 完成后从挂起点继续（单帧快照，模型无需理解帧细节）；
- **取消**：`taskCancel(fut)` 未决任务立即清理；await 被取消的 future 得 `err("task cancelled")`；任务体内 `taskCancelled()` 查协作旗标；
- **取消级联（v0.59）**：取消一个任务时，它正在 await 的任务、它帧里局部变量或列表里的 Future，若因此再没人持有，所属任务一并取消（逐层）；还被别处持有的、`detach` 的不受影响。所以 `timeout<T>(f, ms)` 到期时，f 里嵌套调用的 async 函数一起停下、它们持有的连接一起关闭。
- **入口返回即结束（v0.53）**：main（以及 test 块、线程入口箭头）返回时取消全部未完成的任务（挂起中的先执行已登记的 defer），main 随即结束进程、未 join 的线程一并终止——**要任务完成就在 main 里 await 它**，要线程跑完就 `threadJoin`；await 等待环（就绪队空、没有定时器、也没有活的 I/O 等待）→ trap 4014（退出码 3）；
- **丢弃 Future＝3005（v0.53）**：`job();` 裸写是编译错误，发后即忘写 `detach job();`（只用于结果是 Future 的调用）；无人 await 的失败任务静默，取消不算失败；
- **main 是纯入口（v0.53）**：不能调用、取值、导入 `main`，不能写 `async function main`（3010／3008）；
- `taixu build`/`run`/`test` 都支持异步；
- `Future` 不可 `==`、不可嵌套、句柄语义；`taskAwaitAny(List<Future<T>>)` 取插入序最先完成者下标；
- **定时器面（v0.9）**：`sleepMs(ms): Future<void>`——到期由调度泵置 done；**deadline 升序、同刻按登记序**（确定性红线时间维）；`await sleepMs(0)`＝下一调度轮到期；负值＝即 err future（"sleep ms < 0"）；只剩定时器时调度泵等到最早的到期（v0.21），不判死锁（有活的 I/O 等待时改在 I/O 上等，最长到最早的到期，v0.60）；**断言面只用 0ms/不到期两确定形态**（沿 nowMs 纪律从严）；
- **库层超时/组取消（v0.9；std/task 库面——语言核心零增量）**：`timeout<T>(f, ms)` 包装（v0.53 起泛型，`taskGroupNew<int>()` 等无参构造须写类型）——f 先完成透传、定时器先到期 taskCancel(f)→`err("timeout")`（失败者取消）；`taskGroupCancel(tg)` 登记序遍历逐 taskCancel——cancel 后 drain 必达零 pending；异构选择＝taskAwaitAny＋包装 runner 统一标记值菜谱（select 语法面维持排除）。**语言核心回补（D3 v0.10）**：`listRemoveAt(l, i)`/`listInsert(l, i, v)` 补 List 删除/插入（越界 trap；`i==len` 即尾加）；`strSplit(s, sep)` 切分字符串（取子串与查找用 `strSlice`／`strFind`，按字节）；错误消息读取＝`e.message` 字段访问（catch 绑定值——错误打印写作 `print(e.message)`；D3 v0.11 起 `toStr(err)` ⇒ `"Error: <message>"` 值级可读化）。

## 5. 内存与值语义（TS 心智映射）

| 太虚概念 | TS 对应物 | 行为 |
|---|---|---|
| struct 值（`Point`） | 原始类型 | 赋值拷贝、按内容比较、const 深冻结 |
| `Ref<T>`（`new` 产生） | object / class 实例 | 共享、字段可变、按同一性比较（=== 心智） |
| `Weak<T>`（`weak(r)` 产生） | （无对应；WeakRef 语义近似） | **不拥有目标**：`deref(w)` 得 `T?`（存活→值拷贝，已死→`None`）；按盒同一性比较；不延长生命周期 |
| `[N]T` 定宽数组 | （无对应，值语义元组） | 拷贝、按内容比较 |
| `[]T` 切片 | Array | 共享底层、按同一性比较 |
| `List<T>`（`listNew` 产生） | `Array` 动态序列 | 句柄共享、按同一性比较；操作经 `listPush`／`listGet` 等内建或方法语法（`xs.push(v)`、`xs.get(i)`），没有 `xs[i]`；越界读写都 trap，可能越界用 `listTryGet`；v0.20 起元素可为 struct/enum/定长数组（存取都拷贝） |
| 接口值（v0.20） | interface 类型的变量 | 共享句柄、动态分派；不可 `==` |
| `Map<K, V>`／`Set<T>`（v0.20，prelude） | `Map`／`Set` | 句柄共享；插入序迭代；键须实现 `Hashable` |
| `Gen<T>`（v0.22，`function*` 调用产生） | Generator 对象 | 句柄共享（同一进度）；不可 `==`；取完、关闭或丢弃时释放持有的值 |

- 递归类型必须经 `Ref` 间接：`enum Expr { Add(left: Ref<Expr>, right: Ref<Expr>) }`；
- `unref(r)` 从 `Ref` 整体取值拷贝；`Ref` 传给 `T` 形参**不会**自动解引用（防隐式深拷贝）；
- `weak(r)` 只接受 `Ref<T>`；`deref(w)` 是 **unref 或 None**（不产生新 `Ref`）——需要长期持有就直接持有 `Ref`，Weak 只做"目标还活着吗"的观察（D3 v0.2 §6.7）；
- enum 变体构造用**限定名** `Expr.Add(l, r)`（不要前导点）；switch 模式用**裸名** `case Add(l, r) =>`。
- 引用计数**不回收强引用环**（`Ref` 经字段或 `List` 指回自己、闭包捕获装着它自己的 `List`）：反向的引用（子指父、观察者指回主体）写成 `Weak<T>`。怀疑成环时用 `--leak-check` 构建运行（§9）。

## 6. S1 没有的东西（不要生成）

字符串索引（~~`?.` 可选链 v0.50 入 S1~~；~~`??` v0.12 入 S1~~；~~解构声明〔List 元组〕v0.12 入 S1~~——`const (a, b) = listExpr;` 元素型 `T?`）、类/继承/`this`/重载/`implements`（方法**书写语法** v0.6 已入，见 §4.1；v0.20 起 `interface` 与接口值的动态分派可用）、`is`、动态类型、嵌套模板串、跨行的模板串。用户泛型→S1 已承载（§4.16——函数/struct 单态化）。替代方案：动态序列→`List<T>`（元素可为函数类型，v0.7）；Map/Set→v0.20 起编译器自带 prelude 的 `Map<K, V>`/`Set<T>`（直接用；原 `std/map_set` 于 v0.53 退役）；多行模板→`+` 拼接。**闭包内排除（v0.7）**：引用捕获（by-ref）、被捕获名赋值、闭包相等、`function` 表达式、省类型箭头参数（§4.2）。**异步内排除（v0.8）**：`Future<Future<T>>` 嵌套、Future `==`、任务跨线程或抢占调度（要并行用 `threadSpawn`，v0.25）、async 函数类型的着色变体、TaskGroup/Pool 语言面（stdlib 库层）。**生成器内排除（v0.22）**：`async function*`、`yield*`、`yield` 作表达式与 `next(v)` 传值、生成器的 `throw()`/`return(v)`、箭头与函数表达式形式的生成器、自定义迭代器协议、生成器内的 `defer` 与 `?`。**定宽与 FFI 排除（v0.23）**：~~定宽值的算术与位运算~~（v0.26 已有）、`u3` 一类任意位宽、`i128`/`u128`、原始指针 `Ptr<T>` 与 `unsafe`、寄存器用尽要改走栈的按值结构体实参、联合与位域、调用处任意个数的 C 变参（变参须在声明里写成 `...名: 类型`）、闭包作回调、懒装载动态库。**线程内排除（v0.25）**：`Mutex`、条件变量、线程池、并行 map/reduce（线程间传值用 `std/channel`）；原子内存序参数；除 `Atomic<int>` 以外的共享可变状态。**定宽排除（v0.26）**：`float`/`f32` 的 `%`、饱和运算、SIMD 向量类型、`f16`/`bf16` 类型（与 `f32` 之间的位转换用 `std/half`）。

## 7. 常见生成错误自检清单

1. 写了 `try/catch` → 改 `?` / `catch` 表达式；
2. `?` 结果标注成 `T?` → 标 `T`；
3. `new Point(1, 2)` 构造器调用 → `new Point { x: 1, y: 2 }`；
4. `.Add(l, r)` 前导点 → `Expr.Add(l, r)`；
5. 字符串一律双引号；单引号是字符字面量（int 码点，如 'a'）——不能装字符串；
6. `var`、跨类型 `==`、`number` → `let/const`、同类型比较、`int/float`；
7. 丢弃失败值（`readFile(p);`）→ 必须 `?`/`catch`/绑定；
8. switch 漏变体且无 `else` → 穷尽检查会拒绝；
9. switch 臂里写语句块 → 臂只能是表达式，复杂逻辑拆辅助函数；
10. 忘分号、忘 `export`（默认模块私有，导入需导出方）；
11. 模板串里再写反引号/`${` → 转义 `` \` ``/`\$`，或改为段外拼接；
12. 双变量 for-in：List／数组／切片得（下标, 元素）（v0.51），string 得（字节偏移, 码点）（v0.52），Map 得（键, 值）；Set、生成器只收单变量。
16. （v0.25；13–15 见 §10 的增补）线程之间共享可变的东西（全局变量、同一个 `Ref`/`List`）→ 线程只拿到深拷贝，改动对方看不到；只读大数据用 `sharedNew`/`sharedGet`，计数一类的可变状态放 `Atomic<int>`；从 `sharedGet` 取出的对象不能写（trap 4022）。
17. （v0.26）在 `u8`/`u32` 等定宽值上写哈希、校验和、随机数，默认算术越界会 trap 4004 → 要环绕的地方写 `wrapAdd`/`wrapSub`/`wrapMul`；对无符号值取负 → `wrapSub<T>(0, x)`；计数与累加改用 `int`。
18. （v0.49）写 `i++`／`++i`／`--i` → 太虚没有自增自减，写 `i += 1`／`i -= 1`；返回 `void | Error` 的函数写 `return done();` 之类的绕法 → 直接 `return;` 或走到末尾；为“跳过这一行”把循环体拆成函数 → catch 块里直接 `continue`。
19. （v0.50）判过 `None` 还写 `x ?? 0`／`catch panic("不可达")` 取值 → `const` 与参数在判过的区域里已是 `T`，直接用（`let` 不收窄，能 `const` 就 `const`）；为条件取值先声明 `let` 再 `if` 赋值 → 写三元 `c ? a : b`；`x?.f` 表示可选链（`None` 则整条得 `None`），要“传播后取字段”写 `(x?).f`；三元的条件以后缀 `?` 结尾 → 加括号 `(x?) ? a : b`。
20. （v0.51）对 `listGet`／`listPop`／`byteAt` 的结果写 `?? 默认值`／`catch`／`?` → v0.51 起它们越界（空表）即 trap、直接得到元素：可能越界改用 `listTryGet`／`listTryPop`／`byteTryAt`，确定在界内就去掉默认值；`let t = listGet(xs, i); t.f = v;` 之后不写回 → 3036（`t` 是拷贝），改完 `listSet(xs, i, t)` 或改存 `Ref<T>`；手写 `for (let i = 0; i < n; i += 1)` 只为计数 → `for (i in range(n))`；要下标又要元素 → `for (i, x in xs)`。
21. （v0.52）写 `strSub`／`strIndexOf`／`strByteSub`／`strByteIndexOf` → 已移除（3001）：按字节用 `strSlice(s, 起点, 终点)`（终点不含，不是长度）／`strFind`，按“字”用 `std/utf8` 的 `slice`／`find`；把 `for (c in s)` 的 `c` 当字节 → v0.52 起是码点，逐字节写 `while`＋`byteAt`；拿 `std/text` 的 `padEnd` 对齐协议字段 → 它按显示列宽，按字节用 `padEndBytes`。
22. （v0.65）模块顶层的 `let`／`const` 按声明顺序初始化，被导入的模块先初始化。初值是字面量的 `const`（同类的整数、浮点、布尔字面量，`int`／`float` 的负字面量，字符串字面量）是编译期常量，写在哪里都读得到；别的顶层绑定被初值表达式调用的函数提前读到 → 数值、布尔类型的在读取处报“模块全局 X 在初始化之前被读取”，其余类型不保证报错（`T?` 读到 `None`）。把被依赖的绑定声明在前面，或改成函数。

## 8. 内建函数与入口

| 内建 | 签名 | 说明 |
|---|---|---|
| `print` | `(string) void` | 输出一行 |
| `eprint` | `(string) void` | 输出一行到标准错误（原样，不加前缀；v0.30 补记） |
| `err` | `(string) Error` | 构造错误 |
| `readFile` | `(string) string \| Error` | 读文本文件 |
| `len` | `(string \| []T \| [N]T) int` | 长度（字符串为字节） |
| `toStr` | `(int \| float \| bool \| string \| Error) string` | 转字符串（string 为恒等，v0.6；Error 为 `"Error: " + message`，错误 enum 为 `"E.V: " + message`，有原因时追加 `"；原因：…"`，v0.19；定宽整数，`u64` 按无符号，v0.23；`f32` 取最短往返，v0.26） |
| `wrapTo` | `wrapTo<T>(整数) T` | 取低位按整数类型 `T` 重解释，不检查；类型实参必须写出（v0.23） |
| `wrapAdd`/`wrapSub`/`wrapMul` | `wrapAdd<T>(T, T) T` 等 | 按整数类型 `T`（含 `int`）的宽度环绕加、减、乘，不检查溢出；类型实参可省，由两个实参的公共类型推出；`wrapMul<int>` 即 `imul`（v0.26） |
| `floatToBits`/`floatFromBits` | `(float) int`／`(int) float` | 双精度与 64 位模式互转（最高位为符号位；任何位模式都能构造，含 NaN）——写数学库一类位操作用（v0.23） |
| `unref` | `(Ref<T>) T` | 从堆引用取值拷贝 |
| `weak` | `(Ref<T>) Weak<T>` | 构造弱引用（不拥有目标） |
| `deref` | `(Weak<T>) T?` | 目标存活得值拷贝、已死得 `None` |
| `byteAt` | `(string, int) int` | 逐字节访问；v0.51 起越界 trap 4002 |
| `byteTryAt` | `(string, int) int?` | 逐字节访问，越界得 `None`（v0.51；扫到串尾的词法循环用） |
| `utf8Encode` | `(int) string \| Error` | **自举层**：码点→UTF-8 串（非法码点 `Error`） |
| `listNew` | `listNew<T>(): List<T>` | 空表；`T` 经期望类型推断（`let l: List<int> = listNew();`），无期望编译错误 |
| `listPush` | `(List<T>, T) void` | 尾追加 |
| `listPop` | `(List<T>) T` | 尾弹出；v0.51 起空表 trap 4002 |
| `listTryPop` | `(List<T>) T?` | 尾弹出，空表得 `None`（v0.51；元素可空的 List 报 3002） |
| `listGet` | `(List<T>, int) T` | 索引读；v0.51 起越界 trap 4002 |
| `listTryGet` | `(List<T>, int) T?` | 索引读，越界得 `None`（v0.51；元素可空的 List 报 3002） |
| `range` | `(int[, int]) for-in` | 只作 for-in 的迭代对象：`range(n)` 即 0..n-1、`range(a, b)` 即 a..b-1，不分配（v0.51） |
| `listSet` | `(List<T>, int, T) void` | 索引写（越界 trap） |
| `listLen` | `(List<T>) int` | 长度 |
| `listRemoveAt` | `(List<T>, int) void` | 索引删除（越界 trap；被删元素释放——D3 v0.10） |
| `listInsert` | `(List<T>, int, T) void` | 插入（`i==len` 即尾加；越界 trap——D3 v0.10） |
| `strSlice` | `(string, int, int) string` | 字节区间子串 `strSlice(s, from, to)`：`[from, to)`；越界、`to < from` 或切在字符中间 trap 4002（D3 v0.52）。字符串的整数位置与长度一律按字节（`len`、`byteAt`、`strSlice`、`strFind`，与 `Bytes` 同一单位） |
| `strFind` | `(string, string) int` | 首现字节下标；缺席 `-1`；空针 `0`；可直接交给 `strSlice`（D3 v0.52） |
| `strCompare` | `(string, string) int` | 按字节字典序（即码点序）比较：-1／0／1；`string` 也可直接用 `< <= > >=`（D3 v0.52） |
| `strSub`／`strIndexOf`／`strByteSub`／`strByteIndexOf` | — | **v0.52 移除**：报 3001 并给改写（`std/utf8` 的 `slice`／`find`，或 `strSlice`／`strFind`） |
| `strSplit` | `(string, string) List<string>` | 分隔符切分（空分隔符 trap；空片保留——D3 v0.10） |
| `taskCancel` | `(Future<T>) void` | 协作式取消（未决任务立即清理；已完成空操作） |
| `taskCancelled` | `() bool` | 当前任务取消旗标（main 同步体恒 false） |
| `taskAwaitAny` | `(List<Future<T>>) int \| Error` | 插入序最先完成/取消者下标；全未决挂起等待 |
| `threadSpawn`/`threadJoin` | `(() => T) Thread<T>`／`(Thread<T>) T \| Error` | 在新线程里运行无参函数值（捕获深拷贝进去）；join 取回结果，第二次 join 或创建失败得错误值（v0.25） |
| `sharedNew`/`sharedGet` | `(T) Shared<T>`／`(Shared<T>) T` | 对象图深拷贝进共享区；取出冻结的只读对象图（写入 trap 4022；值类型的根交拷贝）（v0.25） |
| `atomicNew`/`atomicLoad`/`atomicStore`/`atomicAdd`/`atomicCas` | `(int) Atomic<int>`、`(Atomic<int>) int`、`(Atomic<int>, int) void`、`(Atomic<int>, int) int`、`(Atomic<int>, int, int) bool` | 原子整数，seqcst；`atomicAdd` 返回旧值、溢出 trap 4004；`atomicCas` 返回是否换成（v0.25） |
| `genNext` | `(Gen<T>) T?` | 取生成器的下一个值；取完得 `None` 且之后恒为 `None`；方法语法 `g.next()`（v0.22） |
| `writeFile` | `(string, string) void \| Error` | 写文本文件（覆盖写）；失败接 catch |
| `listDir` | `(string) List<string> \| Error` | 目录里的条目名（不含 `.`、`..`，按字节序排序，不带类型）；打不开得 Error（v0.30 补记） |
| `entryKind` | `(string) int` | 条目类型，不跟随符号链接：0 不可判、1 文件、2 目录、3 符号链接（v0.30 补记） |
| `writeFileBytes` | `(string, List<int>) void \| Error` | 写二进制文件（覆盖写）：元素须 int 且 0..255，越界/非 int 得 Error（无部分写）；与 readFile+byteAt 构成二进制读写对偶（v0.16） |
| `bytesNew`/`bytesLen`/`bytesGet`/`bytesSet`/`bytesPush`/`bytesAppend` | 见右 | **Bytes（v0.18）**：可变字节序列，句柄语义（同 List）；`bytesNew(n)` 全零；`bytesGet(b,i): int?` 越界 `None`；`bytesSet`/`bytesPush` 越界或值不在 0..255 trap；方法语法 `b.push(x)`、`b.len()` 可用 |
| `bytesSlice`/`bytesEqual`/`bytesFromStr`/`bytesToStr`/`readFileBytes` | 见右 | `bytesSlice(b,from,count)` 拷贝；`bytesEqual` 比内容（`==` 只比句柄）；`bytesToStr(b): string \| Error` 严格 UTF-8；`readFileBytes(path): Bytes \| Error`；`writeFileBytes` 也接受 Bytes（v0.18） |
| `bytesAsList`/`listAsBytes` | `(Bytes) List<u8>`／`(List<u8>) Bytes` | 零拷贝互转：返回同一个对象，改一边另一边可见；要独立副本用 `bytesSlice`（v0.26） |
| `bytesCopy`/`bytesFill`/`bytesGetLE`/`bytesGetBE`/`bytesSetLE`/`bytesSetBE` | 见右 | v0.37 批量操作：`bytesCopy(dst, at, src, from, count)` 区间拷贝（同一对象、区间重叠均可）；`bytesFill(b, at, count, value)`；`bytesGetLE<u32>(b, at)` 按小端读定宽数值得 `T?`（越界 `None`，解析不可信输入用 `catch` 给缺省值）；`bytesSetBE<u16>(b, at, v)` 按大端写。`T` 为 `i8`…`u64`、`int`、`f32`、`float`，必须写出；不收 `isize`/`usize`；写入的值须正是 `T`（窄类型先 `as`）。拷贝、填充、写入越界 trap 4002，写冻结的 `Bytes` trap 4022。逐字节循环或声明 `memcpy` 传地址的写法改用这些内建 |
| `errAs` | `errAs<E>(Error) E?` | 取回错误 enum 种类（类型实参必须显式写出），不是该种类得 `None`（v0.19） |
| `errWrap` | `(Error, string) Error` | 包一层上下文，结果的 `cause` 为原错误（v0.19） |
| `embedBytes` | `(字符串字面量) Bytes` | 编译期嵌入文件（路径相对当前源文件；缺失即编译错误 3102）；每次求值得新副本（v0.18）。 |
| `makeDir` | `(string) void \| Error` | 创建单层目录；已存在的目录视为成功，父目录缺失得 Error；多层用标准库 `makeDirAll`（v0.17） |
| `writeExecutable` | `(string, List<int>) void \| Error` | **工具链专用**：写出可执行文件（POSIX 带执行位）；普通程序调用即编译错误 3001，仅 `--toolchain` 构建可用——生成代码时不要使用（v0.17） |
| `hostTarget`/`hostArch`/`getEnv`/`setEnv`/`runProcess`/`tempDir`/`removeFile`/`selfExePath`/`monoNs` | 见右 | **工具链专用**（v0.21；`hostArch` 为 v0.35，`setEnv` 为 v0.42）：目标平台名、目标架构名、读环境变量（`string?`）、设环境变量（`setEnv(名, 值)`，`void \| Error`；写同一张表，此后起的子进程带上；名字为空、含 `=` 或 NUL，或值含 NUL 得 `Error`）、启动子进程并等待（`int \| Error`；子进程（`runProcess`、`procSpawn`）继承本进程当前的环境（v0.39，含 `std/os` 的 `setenv`），只得到标准三件（v0.40，本进程其余文件、套接字不进子进程））、临时目录、删文件（`void \| Error`）、自身路径、单调纳秒；未带 `--toolchain` 即编译错误 3001——生成应用代码时不要使用 |
| `stdinRead`/`stdoutWrite`/`procSpawn`/`procWrite`/`procRead`/`ioWait`/`procKill`/`procWait`/`procClose` | 见右 | **工具链专用**（v0.27）：读本进程 stdin 进 `Bytes`、原样写 stdout；起子进程（参数数组、不经 shell、stdout/stderr 走管道，`int \| Error` 句柄），读写其管道（返回字节数，暂无数据 0、流尾 −1）、等就绪（位集合）、结束、等退出码（`int?`；Linux 被信号终止为负的信号号，子进程已被别处回收、状态不可知为 −256）、关闭；未带 `--toolchain` 即编译错误 3001，只能原生构建——生成应用代码时不要使用；`procCloseStream(h, stream)`（v0.54）关掉一个流在本进程这端（0 stdin 写端，子进程读到流尾；1 stdout、2 stderr 读端；3 控制通道），别的流照读写；`procPid(h)`（v0.54）得子进程的系统进程号 |
| `currentDir` | `() string \| Error` | **工具链专用**（v0.28）：本进程当前工作目录的绝对路径；当前目录已被删除等失败得 `Error`（`no such file: .` 等）；未带 `--toolchain` 即编译错误 3001，只能原生构建——生成应用代码时不要使用 |
| `fileSize` | `(string) int \| Error` | **工具链专用**（v0.29）：普通文件的字节数，只取元数据、不读内容，跟随符号链接；目录、设备等非普通文件得 `invalid argument: 路径`，不存在得 `no such file: 路径`；未带 `--toolchain` 即编译错误 3001，只能原生构建——生成应用代码时不要使用 |
| `procSpawnLimited` | `(string, List<string>, string, int, int, int) int \| Error` | **工具链专用**（v0.32）：前四参同 `procSpawn`，另给内存字节数与 CPU 秒数（正整数）作系统硬限额，执行前设置、设置失败得 `Error` 且不执行；Windows 为 Job（总提交与逐进程提交、累计用户态 CPU、最多 32 个进程），Linux 为逐进程 RLIMIT_AS／RLIMIT_CPU 并自成进程组；macOS 为 RLIMIT_CPU 并自成进程组，内存由看守线程按组的物理足迹事后执行（超过即整组 SIGKILL，`procWait` 得 −9，不是分配失败）；限额不是沙箱；未带 `--toolchain` 即编译错误 3001——生成应用代码时不要使用 |
| `procTryWrite` | `(int, int, Bytes) int` | **工具链专用**（v0.33）：单次非阻塞写子进程 stdin（流 0）或控制通道（流 3），每次最多 4096 字节；返回已写字节，暂不可写或中断得 0，关闭或错误得 −1（之后该流恒为 −1）；`procWrite` 仍写满才返回；未带 `--toolchain` 即编译错误 3001——生成应用代码时不要使用 |
| `readLocalFileBytes`/`localEntryKind`/`localFileSize`/`localListDir` | `(string, string, int) Bytes \| Error`／`(string, string) int`／`(string, string) int \| Error`／`(string, string) List<string> \| Error` | **工具链专用**（v0.32；`localListDir` 为 v0.35）：第一实参为本地根的绝对路径、第二实参为根内相对路径，经句柄读取普通文件（第三实参为最大字节数）、查类型（0 拒绝或不存在、1 文件、2 目录）、查大小、列目录项名（按字节排序，不含 `.` `..`）；拒绝符号链接与重解析点、绝对或 `..` 相对路径、含 NUL 的路径，超限或无法核验即拒绝；未带 `--toolchain` 即编译错误 3001——生成应用代码时不要使用 |
| `nowMs` | `() int` | 墙钟毫秒——**仅观测面，测试/教程断言禁用**（非确定性） |
| `sleepMs` | `(int) Future<void>` | 定时器：到期泵置 done（deadline 升序/同刻登记序）；0ms＝下一轮到期；负值＝err future；**断言面只用 0ms/不到期两形态** |
| `assert` | `(bool, string) void` | 断言 |
| `panic` | `(string) void` | 不可恢复退出 |

交给系统的路径、程序路径与进程实参不得含 NUL 字节：`readFile`、`writeFile`、`makeDir`、`removeFile`、`listDir`、`runProcess` 等一律得 `invalid argument` 错误（`entryKind` 得 0），不会截断成别的路径（D3 v0.35 安全修正）。

入口：`function main(args: []string): int`（args 不含程序名、逐项为命令行原文；参数不是合法 UTF-8 时进程在入口以退出码 64 拒绝启动，v0.41；`std/os` 的 `args()` 与它逐项相同；缺省视为 0；v0.19 起也可返回 `int | Error`，失败时 stderr 输出 `toStr(e)`、退出码 1）；测试块 `test "名称" { ... }` 由 `taixu test` 运行（原生 `taixu test` 每个 test 块一个进程）。

## 8.1 外部函数（declare function；D3 v0.36 §6.8）

模块级外部函数必须带 `from "库"` 或 `from syscall "名字"`；旧的无 `from` 声明即使未调用也报 3033。声明无体、返回标注必填；外部函数不可 export，通过本模块的导出包装函数提供公共 API。接口内的方法签名不受此条影响。当前没有内置 GUI 宿主。

**v0.23：FFI 外部函数（带 `from`；原生编译器）**——给标准库与平台层写绑定用，应用代码用标准库：

```text
// clock_windows.tx（按目标文件：Windows 构建时代替 clock.tx；依次找 x_<系统>_<架构>、x_<系统>、类 Unix 的 x_unix、x；兄弟文件导出面须一致，否则 3033；导入写法须与磁盘逐字节一致，大小写不同即 3008）
declare type HANDLE;                                                   // 不透明句柄（可 export）
declare struct FILETIME { lo: u32, hi: u32 }                           // C 布局的外部结构体
declare function GetCurrentProcessId(): u32 from "kernel32";
declare function GetSystemTimeAsFileTime(ft: Ref<FILETIME>): void from "kernel32";

export function pid(): int { return GetCurrentProcessId(); }           // u32 → int 无损扩宽
export function unixSeconds(): int {
    const ft = new FILETIME { lo: 0, hi: 0 };
    GetSystemTimeAsFileTime(ft);                                       // 调用前拷入、调用后拷回
    return (ft.hi as int * 4294967296 + ft.lo as int) / 10000000 - 11644473600;  // 定宽先 as int 再算
}

// clock_linux.tx
declare struct Timespec { sec: int, nsec: int }
declare function getpid(): i32 from syscall "getpid";                  // 直接系统调用：按目标架构查号表，产物静态、无 libc
declare function clock_gettime(clock: i32, ts: Ref<Timespec>): i32 from syscall "clock_gettime";  // 失败返回 -errno

export function pid(): int { return getpid(); }
export function unixSeconds(): int {
    const ts = new Timespec { sec: 0, nsec: 0 };
    clock_gettime(0, ts);
    return ts.sec;
}
```

规则：
1. `from "库"`（Windows DLL 名可省 `.dll`；Linux 写 `"libc.so.6"` 等全名；macOS 写 dylib 安装名，如 `"/usr/lib/libz.1.dylib"`，libSystem 简写 `"libSystem"`，其他写法报 3033）或 Linux 的 `from syscall "openat"`（v0.47：按目标架构查内核号表，目标上没有的报 3033 并给替代，如 `poll` 改 `ppoll`；写数字 `from syscall 257` 是 x86_64 的号，别的架构上只许写在 `x_linux_<架构>.tx` 里——跨架构一律写名字；macOS 上报 3033）；带 `from` 的外部函数只在本模块可见、不可 `export`——平台差异包进本模块的导出函数，放在 `x_windows.tx`／`x_linux.tx` 按目标文件里（`from "./x"` 导入时原生编译器按 `--target` 选用，兄弟文件导出面必须一致）。
2. 签名只用封送类型：定宽数值与 `int`/`float`、`bool`、`string`（即 UTF-8、NUL 结尾的 C 串）/`wstr`（UTF-16，仅 Windows 的 W 系 API）、`Bytes`（只作参数：输出缓冲）、`declare type` 句柄与 `H?`（`None` 即空指针）、`Ref<外部结构体>`（拷入拷出）、外部结构体本身（v0.45 按值传与返回：按目标 C 调用约定，参数不拷回；按值返回的不能含 `string`/`wstr`/回调字段；`from syscall`、变参与回调签名里不收；寄存器用尽要改走栈的调用暂报 3033）、回调函数类型；返回另可 `void`。没有 `cstr`（v0.36 并入 `string`，写了报 3033）；`List`、可选、失败联合都不行。Win32 `BOOL` 写 `i32`。
3. 实参按一般规则检查：`int` 变量传给 `i32` 形参要 `as i32`；字面量自动取型。
4. 句柄只能比较与传回外部函数；要数值或哨兵（`INVALID_HANDLE_VALUE`）用 `handleBits(h)`／`handleFromBits<H>(-1)`。
5. `string`/`wstr` 实参含 NUL 字节即 trap 4019；返回空指针得 `""`；`Bytes` 数据区只在调用期间有效，C 端不得保留任何指针。冻结的 `Bytes`（从 `sharedGet` 取出的）交给 C 之前即 trap 4022，C 接口只读也一样，先 `bytesSlice` 拷出一份再传；调用期间回调经该 `Bytes`（或它的 `List<u8>` 别名）改变长度（push、append、insert、pop、removeAt）即 trap 4024，与容量无关——借用期内只做原地读写，要增减长度就改用独立缓冲或等调用返回；长度为 0 的 `Bytes` 的指针不可解引用、也不保证是空指针（新建的空 `Bytes` 是哨兵地址 1），C 端一律以长度为准。
6. 回调实参只能是顶层非泛型函数名、签名与形参逐一相同；只在外部调用期间、本线程上被调用（否则 trap 4020）。外部结构体的字段（v0.43）也可以是回调函数类型（值同样只能是顶层函数名，字面量与字段赋值都查）与 `string`/`wstr`（调用期间的临时 C 串）——这三种只由太虚写给 C，调用后不拷回；`Bytes` 字段（v0.46）是数据区指针，同 `Bytes` 参数（调用期间有效、C 端可写，长度另放字段，冻结的 trap 4022、借用期间改长度 trap 4024），如 `declare struct IOVEC { base: Bytes, len: usize }`；含这些指针字段的结构体不能按值返回；用不到的指针字段（如可为空的串）声明成 `usize` 写 0。例：`declare struct WNDCLASSEXW { …, lpfnWndProc: (HWND, u32, usize, isize) => isize, …, lpszClassName: wstr, … }`。
7. 错误码：库函数调用后读 `ffiLastError()`（GetLastError／errno）；`from syscall` 的返回值本身就是 `-errno`。
8. C 变参函数（v0.36）：变参位置写成带 `...` 的参数，排在全部定参之后——`declare function openat(fd: i32, path: string, flags: i32, ...mode: u32): i32 from "libSystem";`、`declare function fcntl(fd: i32, cmd: i32, ...arg: int): i32 from "libc.so.6";`。定参个数必须同 C 原型：`open`／`openat`／`fcntl`／`ioctl`／`snprintf` 等常见变参函数写成全定参报 3033（Apple arm64 上变参经栈传，写错会读到垃圾）。窄整数、`bool`、`f32` 不用手写转换（编译器按 C 规则提升）；`from syscall` 与回调不能用变参。
9. Linux 调用了 `from "库"` 的产物动态链接 glibc（构建报告会写明；`--static` 要求静态）；只用 `from syscall` 的保持静态。macOS 产物总经 libSystem 动态链接；x86_64 上从 libSystem 导入的 `stat`、`readdir` 等按 Apple 头文件改名链接（`$INODE64` 版），结构按 64 位 inode 布局声明。只声明不调用的外部函数不检查、不链接。
10. 外部内存区（v0.48）：C 交来的地址（`lParam`、`GlobalLock` 的结果等）不要声明 `memcpy` 去拷——`const m = ffiMem(addr, size, writable)?`（或 `ffiMemOf<S>(addr, writable)?`）建区，再用 `ffiMemRead`／`ffiMemWrite`／`ffiMemGet<S>`／`ffiMemSet<S>`／`ffiMemUtf16`／`ffiMemUtf8` 读写：创建时核验地址（未映射、不可读或要求可写而不可写得 `Error`），之后按区的大小查界（越界、写只读区 trap 4025），区在本函数返回时结束。`FfiMem` 只作局部变量与参数，只能在声明了 `from` 外部函数的模块、非 async 函数里创建；区的大小写对、C 端让地址失效前不再读写，仍是调用方的责任。

GUI 由随附的可选库 gui/ 提供（纯太虚引擎，经 FFI 或系统调用接各平台；Windows、Linux X11、macOS 有真窗，无窗口系统或重放时使用脚本窗），核心不内置 GUI 宿主；`taixu init gui <名>` 生成用它的窗口程序、重放脚本与期望输出。Windows GUI 程序用 `taixu build … --subsystem=windows` 构建（启动不带控制台）。`onClick` 只在组件被按下时调用；测试 GUI 走重放：`TAIXU_REPLAY=脚本 taixu run main.tx`（`TAIXU_FRAME`／`TAIXU_OUT_DIR` 定格画面；`TAIXU_SCALE=125` 按该缩放重放，取值 100..1000，盖过脚本里的 `scale` 行，不用改脚本）。按 `app.k` 绘制的程序除缺省 100 外，至少再用 `TAIXU_SCALE=125` 与 `150` 各定格一帧检查：非整数缩放下把起点与尺寸分别换成像素的逐行绘制会漏行（出横纹），矩形用 `surfaceFillRectDip`／`surfaceFillRectADip` 按边换算。圆、椭圆、环、圆角矩形、多边形、折线、粗线段与贝塞尔路径用 `gui/shapes`（不要自写逐行画圆）：先构造再画，如 `fillShape(s, disc(cx, cy, r), 0xRRGGBB, app.k)`、`strokeShape(s, { ...polyline([x0, y0, x1, y1]), cap: CAP_ROUND }, 宽, 色, app.k)`、`fillShape(s, taper(x0, y0, r0, x1, y1, r1), 色, app.k)`，坐标与线宽是 DIP、默认抗锯齿（形状上写 `aa: false` 关），半透明用 `fillShapeA`／`strokeShapeA`，画布上用 `paintShape`／`paintStroke`。界面也可以用 `gui/ui` 写成描述树（`col([label("…", 色), push(编号, "确定", "动作名")])`，取值放 `Values`，`uiOpen`／`uiShow`／`uiPoll` 驱动，例子见源码仓的 `gui/examples/login-ui.tx`），每帧只重排、重画有变化的部分。键盘：可打印键先到 `EV_KEY_DOWN`（VK 码）再到 `EV_TEXT`（码位），输入框只取 `EV_TEXT`；`onHotkey(app, 0, 'C', …)` 这类无修饰快捷键在焦点为输入框时不触发，命中时吞掉随后的字符；没有焦点时应用级键盘处理只经 `onHotkey`。

## 9. 工具协议（Agent 调用面）

- 退出码：`0` 成功 / `1` 编译失败 / `2` 测试失败 / `3` 运行时错误 / `64` 用法错误；
- 堆检查（原生 `taixu build`/`run`/`test` 的 `--heap-check`）：链接检测内核——页堆（每块独立映射与保护页：越界写、释放后使用、重复与非法释放）加对象号隔离（释放的对象号先入隔离环、不立即复用，此间的过度释放落在计数为 0 的号码上）；查出即以 4012（`[runtime:corrupt_code]`，消息以 `heapcheck:` 开头或为“引用计数下溢”）终止、退出码 3。很慢、耗内存，只供调试与测试；可与 `--leak-check`、`--debug` 同用，与 `--link-object` 互斥。安全代码不会越界或过度释放，它查的是运行时缺陷与不安全的外部函数用法。
- 泄漏检查（原生 `taixu build`/`run`/`test` 的 `--leak-check`）：查引用计数成环。程序正常退出时（trap 不查）放开模块级变量后扫描仍存活的对象，有则向 stderr 按种类与分配位置汇总报告（运行期码 4023 `leak`，不是 trap），进程退出码改为 23；`taixu test --leak-check` 下留下环的 test 块判失败。报告形如：
  ```text
  taixu: [runtime:leak] 退出时仍有 2 个对象存活（引用计数成环，或运行期少放了计数）：
    1 个 Ref，分配于 cycle.tx:13:27
    1 个 List，分配于 cycle.tx:13:56
  ```
  修法：把反向引用改成 `Weak<T>`，或在退出前断环（字段置 `None`、清空 `List`）；位置指向标准库或 prelude 内部时看调用它的那一行。`taixu explain 4023` 有同样的说明。不带该选项的产物不变；
- `--format=json`：诊断写到 stderr，形如 `{"schema":"diag/1","diags":[{"severity":"error","code":3002,"msg":"…","module":"main.tx","line":3,"col":5}]}`（编译诊断与运行期 trap 同一 schema；`severity` 为 `error` 或 `warning`；没有位置时 `module` 为空、行列为 0）；`taixu test --format=json` 的结果写到 stdout，形如 `{"schema":"tests/1","tests":[{"name":"…","ok":true,"duration_us":120,"diags":[]}],"summary":{"total":1,"pass":1,"fail":0}}`。先按 `schema` 字段识别，支持的 schema 以 `taixu capabilities --format=json` 的 `schemas` 为准；
- 完整语法演示见 `docs/design/D3-s1-syntax-tour-v0.1.tx`（约 450 行覆盖全部特性，可作少样本示例）。

## 10. TS 边界速查

你熟练 TS——以下是"TS 肌肉记忆在 S1 会怎样"的压缩对照。**每行都有自动化负例锁定**（`tests/cases/guard-*`；宣言对账表见人类版 §二）。

| TS 肌肉记忆 | S1 事实 | 编译器反应 |
|---|---|---|
| `1 == "1"` | 跨类型 `==` 不存在 | 3002 `不能比较 int 与 string` |
| `if (list)` | 无 truthiness，条件必须 bool | 3014 `if 条件必须是 bool` |
| `let x = null` | 只有 `None`，且仅 `T?` 上下文 | 3001 `未定义符号 'null'` |
| `"n=" + 1` | 无隐式拼接：`` `n=${1}` `` 或 `toStr` | 3002 `算术须为同种数值或 string 拼接` |
| `a < b < c` | 比较不可连写 | 2001 `比较运算不能连写` |
| 嵌套模板串 | 仅单层插值；段内一个表达式 | 1003 `插值段内不支持嵌套模板串` |
| `(1, 2)` | 无逗号表达式 | 2002 `期望 ')'，遇到 ','` |
| `a ?? b` | v0.12 起有：与 `a catch b` 同义，None 与 Error 都换成右侧的值 | 无（合法） |
| `a?.b` | v0.50 起有：`a` 须为 `T?`，`None` 时整条链得 `None`（链上其后的调用不求值），结果 `U?`；`T \| Error` 先 `catch`；“传播后取字段”写 `(a?).b` | 无（合法）；对 `T \| Error` 报 3006 |
| `c ? a : b` | v0.50 起有：最低一层、右结合；条件须 bool；两支合成同 switch 臂；条件以后缀 `?` 结尾须加括号 `(x?) ? a : b` | 无（合法） |
| `{ ...t, done: true }` | v0.51 起有：struct 更新表达式，展开写在最前、须同一 struct 的值；其余字段从 `t` 拷贝 | 无（合法） |
| `for (const [i, x] of xs.entries())` | `for (i, x in xs)`（v0.51，List／数组／切片） | 无（合法） |
| `for (let i = 0; i < n; i++)` | `for (i in range(n))`（v0.51，不分配）；或 `for (let i = 0; i < n; i += 1)` | `i++` 报 2001 |
| `import { a as b }` | v0.51 起有；不能借 `as` 导入 `main` | 无（合法） |
| `s.slice(a, b)`／`s.indexOf(t)` | `strSlice(s, a, b)`／`strFind(s, t)`：按字节（v0.52）；按“字”用 `std/utf8` 的 `slice`／`find` | 无（合法）；`strSub`／`strIndexOf` 报 3001 |
| `for (const ch of s)` | `for (c in s)`：v0.52 起 `c` 为码点 `int`，`utf8Encode(c)` 转回 string；要位置写 `for (i, c in s)`（字节偏移） | 无（合法） |
| `a < b`（字符串） | v0.52 起有：按 UTF-8 字节字典序（即码点序；JS 按 UTF-16 码元比，增补平面字符的次序不同）；`strCompare(a, b)` 得 -1／0／1 | 无（合法） |
| `@dec` | 无装饰器 | 1001 `非法字符 '@'` |
| `x as T` 类型断言 | `as` 只做数值转换（v0.23 扩到全部数值类型），收窄越界 trap 4018；非数值类型之间没有 `as` | 3013 `as 只支持…`（如 `"s" as int`） |
| `function*` | v0.22 起有（原生编译器）：`function* f(): T`、`yield v;` 只作语句、调用得 `Gen<T>`；没有 `async function*`、`yield*`、箭头生成器 | `async function*` 仍报 2002 `期望 标识符，遇到 '*'` |
| `it.next().done` | `genNext(g)`／`g.next()` 得 `T?`，取完为 `None`；没有 `{ value, done }` | 3015 `对 int? 取字段 'done'` |
| `: any` | 无 any | 3001 `未定义类型 'any'` |
| `int \| string` | 联合唯一合法形态 `T \| Error` | 3020 `联合类型右侧必须是 Error` |
| `implements` / `class` 继承 | v0.20 起有 `interface`，但实现关系是结构化的：写出 `typeMethod` 约定名函数即实现；无 `implements`、无 class | 通用语法错 |
| 保留字全局禁用 | `declare`/`in`/`async`/`await`/`detach`（v0.53，语句开头后随标识符）是上下文关键字，其余场合可作标识符；`yield` 只在生成器体内是关键字（v0.22）；`from`/`syscall`/`type` 只在外部声明里有意义（v0.23）；`i8`…`f32` 与 `i`/`u`＋数字在类型位置保留（v0.23） | 表随 D3 冻结升版 |
| 函数不是值 | **是值**：箭头单一形式，参数/返回显式（`(int) => int`）；捕获＝值快照、闭包内只读 | 随 D3 v0.7 生效 |
| async 函数返回 Promise | **调用即排队，得 `Future<T>`**；`await` 产出 `T \| Error`（非 throw）；await 写在 async 体与 main、test 块、threadSpawn 实参箭头内（v0.53）；main 返回即取消未完成任务 | 随 D3 v0.8 生效 |
| 事件循环 / 微任务 | **无**——确定性 FIFO 调度泵（入口里 await 时运行），全序可静态推理 | 随 D3 v0.8 生效 |
| async 隐式排队 | **显式着色**：`async/await`；`await` 在 async 体与同步入口内；调度序＝FIFO 启动序，无微任务；悬空的 Future 报 3005，发后即忘写 `detach` | 随 D3 v0.8 生效（`await_outside_async` 拒绝） |

自检清单增补（接 §7 逐条过）：
13. 写了逗号表达式 → 拆语句（`??`、`?.`、三元 `c ? a : b` 都可用）；
14. 联合写成了 `T | 非 Error` → 只有 `T | Error` 合法；
15. 跨类型 `==` 或大小比较 → 同类型比较；int/float 先 `as`。

工具链版本 0.3.0-beta.4（第四个公测版）：编译器、运行时与 CLI 全部原生实现；已知限制见仓库 README。

## 工具链兼容变更

太虚处于公测阶段（beta）。已有程序在新版本里尽可能照常编译；确需改变时由诊断指出改法，并登记进变更注册表，见[兼容与弃用政策](../compatibility.md)。按当前规范、能力与 schema 生成代码，不要照旧版写法。

生成代码前先查询 taixu capabilities --format=json，核对 toolchain_version、diagnostic_version 与 schemas。taixu changes --format=json 提供当前变更及迁移示例，摘要见 [兼容变更](toolchain-changes.md)。applicability=unavailable 表示尚无自动修复，不能把迁移示例当作已实现的 taixu fix。当前处于公测阶段（beta），edition 和标准库 API 版本门尚未实施。

## 本地工具服务的信任与预算

LSP/MCP 以启动操作者的本地根为边界：不带 --workspace 时为当前目录；可重复 --workspace 和 --library-root，显式 TAIXU_STDLIB/TAIXU_GUI_ROOT 也属于库根（应指向直接放模块文件的那一层，如放 path.tx、json.tx 的 stdlib/src；指向包目录或仓根、即该层除 verify.tx 外没有 .tx 文件而其 src/ 下有时自动改用 <值>/src，命令行与服务相同，服务核验的是改用后的目录）。这些旗标不改变cwd或模块搜索规则；path相对启动目录，自动化宜传绝对路径。服务模式下，与编译器可执行文件同目录的 stdlib/src（发布包布局；也认 taixu-stdlib/src）、gui/src（也认 taixu-gui/src）存在且可核验时自动授权；按目录上溯发现的同级仓只有位于已授权根内时才会被找到，否则须以 --library-root 或 TAIXU_STDLIB／TAIXU_GUI_ROOT 显式授权。TAIXU_STDLIB／TAIXU_GUI_ROOT 指向无法核验的目录时不授权，改用已自动授权的编译器旁库根，并在 stderr 告警写明变量、值、原因与改用的路径；--workspace、--library-root 无法核验时拒绝启动（退出 64）。WSL 的 /mnt/<盘符>（9p／drvfs）以及虚拟机、Docker Desktop 的共享目录（virtiofs、fuse.grpcfuse、fakeowner）属主机共享挂载，缺省拒绝；启动操作者可用可重复的 --allow-mount-type <类型> 逐类开启（作用于全部根，MCP 转给 worker），discover 的 security 与 LSP initialize 的 taixuFileAccess 以 host_share_mount_types 报告已开启的类型；网络 9p（trans=tcp／rdma）、nfs、cifs 等网络文件系统与 fuse.ossfs2、s3fs 等对象存储挂载开启也拒绝；云端开发环境的工作区若挂在这类盘上，先把项目复制或克隆到本地盘（容器的 overlay、ext4 等）再启动服务。网络路径（Linux 按启动时读取的挂载表核验根及其祖先，Windows 只接受本地硬盘卷）、设备等非普通文件与根之下的符号链接／重解析点拒绝；启动操作者给的根本身经符号链接、目录联接或 SUBST 盘符时（如 macOS 的 /tmp、/var），启动时解析为真实路径一次，核验对真实路径做，roots 报真实根、root_aliases 报写法与真实根，请求里按写法给的路径改写到真实根；硬链接不检测；initialize/workspaceFolders 与 RPC 参数不能授权新根。库只读不表示代码可安全执行。

LSP 资源预算（initialize 结果的 experimental.taixuResources 宣告实际值；initializationOptions.taixuResources 只能收紧）：打开文档至多 1024 个、合计 256 MiB、单文档 32 MiB，一条 didChange 的 range 编辑按编辑前全文字节累计至多 64 MiB；超出的文档按未打开处理（分析取磁盘内容），发 code 为 document_budget／change_budget 的说明诊断（source 为 taixu-lsp），其上的请求回 -32803（data.reason 同码），全文变更回到预算内或重新打开即恢复。全部入口的程序源码至多 32 MiB（超出的入口发 analysis_budget，此时 rename 拒绝、references 附 logMessage），检查缓存只留最近使用、累计至多 4 MiB 的入口（其余下次冷查，结果相同）。单文件诊断至多 1000 条、1 MiB（末条 code 为 diagnostics_truncated），回复至多 32 MiB（否则 -32803 response_too_large）。去抖 300 ms、最长等待 2 s；$/cancelRequest 在同步分析的入口之间生效（回 -32800），单个入口的检查不中断。写 stdout 阻塞：客户端停读时服务停住、不再读入，读端关闭即退出（码 3）。

MCP compile/disasm 默认可用，run/test/debug_start 须启动时 --trust-workspace 且入口在工作区。缺少已验证系统沙箱时拒绝不可信执行。worker 在 READY 前查询实际 OS 限额：默认4096MiB、CPU60秒为 worker 生命周期累计（Windows 只计用户态，按 Job 与逐进程；Linux 逐进程，计用户态与内核态）、墙钟10000ms为每请求；--worker-memory-mib 上限1048576，--worker-cpu-s 上限86400，--request-timeout-ms 上限1800000，均为正整数。timeout_ms 只能在操作者上限内缩短，超出明确拒绝。进程限额不是网络／文件沙箱，没有磁盘配额；Windows Job聚合、Linux逐进程地址空间／CPU范围由 server/discover 明示。

tool-error/1 的 reason/retryable、termination_requested、reaped、worker_exit_code（未知为null）、artifacts_cleaned/cleanup_pending_paths、process_cleanup_pending/process_cleanup_error 与 stderr_truncated/stderr_text_bytes 供编排；不要把请求超时当作编译诊断。worker失败后调试会话失效，必须重新 debug_start，使用回复的完整不透明 session ID（形如“代数.序号”，不要自行拼写）。debug_step/debug_continue 的 timeout_s（缺省60秒）是程序运行时限，到点结束程序；请求剩余时限先到时 worker 暂停程序，以 stopped（reason pause）照常回复，会话保留，可再次 debug_continue（程序卡在外部调用或睡眠里、暂停 300 ms 内未落地时才结束程序，exited 的 reason 为 request_budget）。父墙钟覆盖 worker启动、输入写入、编译、执行和worker回复读取；客户端stdout仍阻塞，client_stdout_write_nonblocking=false明确披露。临时产物最多64槽、保守清理未知内容；清理未完成时须处理报告中的路径。

服务源文件上限32MiB，二进制embed上限64MiB，协议预检32768结构token；通用JSON解析器语义不变。限制与完整设计见 docs/design/v052-tool-security-boundaries-v0.3-20261023.md。Linux父进程核验subreaper并收割孤儿后代，以WNOWAIT保留受管理worker退出码；不可把reaped单独解释为全部清理完成。FFI 调用期间改变借出的 Bytes 的长度报 4024（与容量无关），冻结的Bytes交给C前报4022；原地修改仍须遵守冻结语义，C不得保留调用返回后的指针。

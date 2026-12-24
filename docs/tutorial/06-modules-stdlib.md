# 06 模块与标准库

**本章你将学到**：import 与模块寻径；编译器自带的 Map/Set；标准库的面貌；包与依赖（试验版）。
（样例 [samples/06-modules.tx](samples/06-modules.tx)）

## import 的来源

```tx
import { helper } from "./util";                  // 相对路径（同项目内，省略 .tx）
import { pathJoin } from "std/path";              // 标准库，随包零配置（gui/ 同为随工具链的官方 GUI 库）
import { shout } from "example.org/util/strs";    // 包路径：第一段含点，项目根要有 pkg.tx（见本章末节）
```

文件即模块。导出用 `export` 前缀（`export function helper() { ... }`）；
未 `export` 的符号模块私有。导入不存在的模块或未导出的符号是编译错误
3008，循环导入是编译错误 3009。导入写法须与磁盘上的文件名逐字节一致
（大小写也算）——在 Windows、macOS 上能打开、到 Linux 上就打不开的写法，
三个平台一律报 3008。

模块顶层的 `let`／`const` 在程序进入 `main` 之前初始化：被导入的模块先于导入它的
模块，模块内按声明顺序自上而下。初值是字面量的 `const`（`const LIMIT: int = 100;`、
`const NAME: string = "太虚";`）是编译期常量，声明在文件哪里都读得到；别的顶层绑定
若被前面的初值表达式经函数提前读到，是程序错误——数值、布尔类型的在读取处报
“模块全局 X 在初始化之前被读取”。把被依赖的绑定声明在前面即可。

## Map 与 Set：编译器自带

`Map<K, V>` 与 `Set<T>` 由编译器自带的预置库提供，**不用 import**：

```tx
const m: Map<string, int> = mapNew();
m.set("tai", 30);                  // ≡ mapSet(m, "tai", 30)
const v = m.get("none") catch -1;  // mapGet 得 V?，查无此键为 None
for (k, v in m) { ... }            // 插入序
```

操作：`mapNew/mapSet/mapGet/mapHas/mapRemove/mapLen/mapKeys/mapValues/
mapClear` 与 `setNew/setAdd/setHas/setRemove/setLen/setToList/setClear`，
都能用方法写法。键须可哈希：`int`、`string`、`bool`、`Bytes`、定宽整数
可直接用（`float` 不行）；自定义类型写一个 `pointHash(p: Point): int` 即可
作键。迭代顺序恒为插入顺序，覆盖已有键不改变位置。Map/Set 是句柄语义，
赋值与传参共享同一张表。

## 标准库（随包）

`std/` 前缀导入。全部模块与关键导出见[速查手册](../quickref.md)第 5 节，
这里列常用的几组：

| 模块 | 内容 | 确定性 |
|---|---|---|
| `std/path` | pathJoin/pathBase/pathDir/pathExt/pathNormalize | 纯函数（同入参恒同出参） |
| `std/string`、`std/strconv`、`std/fmt` | 字符串工具、数字与字符串互转、格式化 | 纯函数 |
| `std/json` | `jsonParse`（`Ref<Json> \| Error`）／`jsonStringify` | 纯函数；对象键序＝插入序 |
| `std/fs`、`std/file` | 整文件读写、按行读、目录操作；流式文件读写、刷盘、截断与文件锁 | 依赖宿主文件系统 |
| `std/compress`、`std/image` | DEFLATE／zlib／gzip 压缩与解压；PNG、BMP 编解码（都收发 `Bytes`） | 纯函数 |
| `std/fetch`、`std/fetch_download` | HTTP(S) 请求（GET、POST 等）与流式读取；下载到文件、断点续传 | 依赖网络 |
| `std/net`、`std/http_server`、`std/channel` | 异步 TCP／UDP、HTTP 服务端、线程间通道（08 章） | 依赖网络与线程调度 |
| `std/random` | 种子化伪随机（同种子同序列） | 种子面可断言 |
| `std/time`、`std/datetime` | 当前时间；日期时间格式化 | 格式化可断言，墙钟不可 |
| `std/task`、`std/pool` | TaskGroup 并发上限、超时、分道执行池（08 章） | 调度序确定 |
| `std/events` | 事件订阅与派发（07 章） | 注册序＝派发序 |

失败一律经 `T | Error` 返回，不用 0／−1 之类的返回码。导出的完整签名以
`taixu doc` 的输出或标准库源码为准（例如 `taixu doc <标准库目录>/path.tx`）。

实跑输出（06 样例）：

```text
docs/tutorial
c.tx ext=.tx
has-tai:true len:2
tai=30
xu=20
miss=-1
{"name":"太虚","tags":[1,2]}
```

## 包与依赖（试验版）

包管理目前是试验版：清单与锁的格式仍可能调整，调整会登记进 `taixu changes` 并尽量给出迁移诊断（见[兼容与弃用政策](../compatibility.md)）。

项目根放一份 `pkg.tx`。它是受限的数据文件：全文只有一条 `const pkg = { … }`，只写字面量，不写类型、函数或导入，
编译器读它时不执行任何代码。

```tx
// app/pkg.tx
const pkg = {
    name: "github.com/me/app",                                    // 本包的身份路径，第一段须含“.”
    deps: [{ path: "example.org/util", version: "local" }],      // 直接依赖
    replace: [
        { path: "example.org/util", dir: "../util" },            // 依赖的本地目录
        { path: "example.org/base", dir: "../base" },            // 依赖的依赖也在主项目里给出
    ],
};
```

- **身份即路径**：导入 `example.org/util/strs` 时按最长前缀找到包 `example.org/util`，再取它目录里的 `strs.tx`。
  每个依赖目录也要有自己的 `pkg.tx`，其 `name` 必须与被依赖的路径相同。
- **替代只在主项目里生效**：本地目录只由主项目（编译入口向上最近的 `pkg.tx`）的 `replace` 给出，依赖自己写的
  `replace` 不生效——别人的库不能把你的依赖指到别处。
- **只能导入声明过的依赖**：一个包只能导入它 `deps` 里写过的包（和它自己），不能顺带用依赖的依赖。
- 诊断：清单写错报 3037（带行列），依赖缺本地来源或目录里的 `name` 不符报 3038，包之间循环依赖报 3009。

命令（在项目目录里运行）：

```text
taixu pkg init --name github.com/me/app     写 pkg.tx 与空锁（有 git 远端 origin 时可省 --name）
taixu pkg add example.org/util --dir ../util  加依赖与本地目录（依赖的依赖只补 replace），并重写锁
taixu pkg get github.com/acme/lib@v1.1.0    加一条带版本的依赖并联网取包（不带参数则取齐清单里缺的），并重写锁
taixu pkg lock                              按当前依赖重写 taixu.lock
taixu pkg verify                            重算各依赖的内容哈希、与锁比较（--format=json 给机器读）
```

锁 `taixu.lock` 每个依赖一行：路径、版本、提交号、`sha256:` 内容哈希。本地目录本来就是拿来改的，`verify` 发现与锁不同只
报告，编译照常；确认后 `taixu pkg lock` 更新。`taixu init` 生成的项目已带一份 `pkg.tx`（名字先写 `example.com/<项目名>`，
发布前改成自己的仓库路径）。

依赖也可以写版本标签而不是 `local`：`{ path: "github.com/acme/lib", version: "v1.1.0" }`。`taixu pkg get` 从托管站
（GitHub、GitLab、Bitbucket、Codeberg、Gitee）按标签取包、解进本地包缓存（`TAIXU_PKG_CACHE`，缺省在系统的缓存目录），连同依赖的依赖
一并取齐（几个包要求同一个依赖的不同版本时取其中最高的，同 Go 的最小版本选择），锁里记下提交号与内容哈希。它先只取各版本的 `pkg.tx`
做版本选择与下面说的能力确认，确认之后才下载代码；下载失败会自动重试，断了的下载下次接着传，几个包同时下载（`--jobs` 改个数，缺省 4）。编译本身从不联网，只按锁里的版本从缓存找包，缓存里没有就报错并提示 `taixu pkg get`。
锁里已有的包重新下载时内容哈希必须一致，否则拒绝——标签被改写或下载被篡改都会被发现。需要代理时设 `https_proxy`。
要从镜像取，设 `TAIXU_PKG_MIRROR="github.com/acme=https://mirror.example/taixu"`（逗号分隔多条，`*` 匹配全部）；镜像只换下载地点，
内容哈希照样与锁核对。没有网络时 `taixu pkg get --offline` 只用本机缓存里已下载的归档。

私有仓库要访问令牌，Gitee 上的包也要（Gitee 不给匿名下载）：设 `TAIXU_PKG_AUTH="github.com=<令牌>,gitee.com=<用户名>:<令牌>"`，
或写进 netrc 文件（`~/.netrc`，Windows 上 `%USERPROFILE%\_netrc`）：`machine gitee.com login <用户名> password <令牌>`。令牌只发给对应的
托管站，不进清单、锁与任何输出。

团队或内网可以把一台机器的缓存当镜像：在那台机器上运行 `taixu pkg serve`（缺省只听本机的 `127.0.0.1:7070`，对外提供写
`--addr 0.0.0.0:7070`），缺的包它按需从托管站（或 `--upstream` 给的另一个镜像）取来并存下，存下的不再改；别的机器设
`TAIXU_PKG_MIRROR="*=http://<那台机器>:7070"` 即可。它回源时不带令牌，私有仓库的包不会经它外泄；内容哈希仍由各自的编译器按锁核对。
要把依赖随项目一起提交（不依赖构建机的缓存），运行 `taixu pkg vendor`：锁里的包复制到 `vendor/`，之后编译从那里取；升级依赖后重新运行它。

库要在清单里声明它用到的敏感能力，例如读文件、联网的库写 `caps: ["fs.read", "net.connect"]`。构建时编译器只看程序实际用到的那部分
库代码：用到了未声明的能力就报 3039，并列出从 `main` 到那一处的调用链。这让依赖里藏着的读文件、联网、起进程更难不被发现——它是审计手段，
不是沙箱，不保证依赖无法作恶。引入或升级一个声明了能力的依赖时，`taixu pkg get` 会列出这些能力并停下，要你确认后逐项写
`--allow github.com/acme/lib=fs.read,net.connect` 再运行；锁里记下确认过的能力，之后升级多出新能力时会再问一次。想看全貌，`taixu pkg report main.tx` 按包列出声明的与本程序实际用到的能力（持有外部函数等底层权限的包排在最前）；
`taixu pkg why net.connect main.tx` 指出是哪个包哪一行、经什么调用链用到了联网。写库的人发布前在库目录里运行 `taixu pkg audit`：它不只看某个程序用到的部分，而是查本包全部代码，报出漏写进 `caps` 的能力。

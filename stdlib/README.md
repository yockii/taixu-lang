# 太虚标准库

纯太虚（`.tx`）写成的标准库，以 `std/` 前缀导入：

```tx
import { join } from "std/string";
import { jsonParse, jsonStringify } from "std/json";
```

编译器按以下次序找标准库根：环境变量 `TAIXU_STDLIB`（指向直接放 `path.tx`、`json.tx` 等模块文件的 `src/` 那一层；所指目录下除 `verify.tx` 外没有 `.tx` 文件而其 `src/` 下有时，自动改用 `src/`，因此指向 `stdlib/` 或标准库仓根也可以）；编译器可执行文件同目录的 `stdlib/src`（发布包的布局）或
`taixu-stdlib/src`；从当前目录逐级向上找，遇到太虚源码仓的根（有 `bootstrap/taixu.tx`）用其中的 `stdlib/src`，否则找 `taixu-stdlib/src`。
在本仓目录里运行会自动用到 `stdlib/src`，不必设环境变量；在别处使用时可设 `TAIXU_STDLIB=<仓库>/stdlib/src`。

## 模块

| 模块 | 内容 |
|---|---|
| `collections`、`collect` | List 的高阶工具（map／filter／fold／range 等）与泛型集合算法（sortBy、binarySearch、堆） |
| `string`、`utf8`、`text`、`strconv` | 字符串工具（split／join／replace、Unicode 大小写与空白）、UTF-8 码点、文本工具、数值与字符串互转 |
| `fmt` | `{}` 占位格式化（对齐、宽度、精度、进制） |
| `bytes`、`base64`、`hash`、`half` | 字节缓冲与 hex、`Bytes`／字符串与 `List<int>` 互转，RFC 4648 base64，SHA-256，f16／bf16 与 f32 的位转换 |
| `json`、`csv` | JSON（解析与规范输出，对象键保持插入顺序）、CSV（RFC 4180 子集） |
| `regexp` | 回溯正则（字符类、量词、锚、分组、捕获，带步数上限） |
| `compress`、`image`、`zip` | DEFLATE／zlib／gzip 压缩（级别 0～9）与解压、PNG 与 BMP 的解码和编码、zip 归档读取；数据均为 `Bytes` |
| `math`、`random`、`sort` | 数学函数、可设种子的伪随机数、稳定排序 |
| `datetime`、`time` | 确定性的日期格式化、时间 |
| `os`、`path`、`fs`、`dir`、`file` | 环境变量与命令行参数、路径处理、文件系统、递归建目录、流式文件读写（数据为 `Bytes`，含刷盘、截断与文件锁） |
| `fetch`、`fetch_download` | HTTP／HTTPS 取页与带请求体的请求（阻塞、异步与流式），跟随重定向、解压、按环境变量走代理；下载到文件并断点续传 |
| `http_server` | 最小的 HTTP/1.1 服务端（异步，不含 TLS） |
| `net` | 异步 TCP 与 UDP（`Bytes` 收发，最后一个引用消失即关闭） |
| `channel` | 线程间有界通道，可同时等多个通道的选择器 |
| `url`、`ip`、`dns`、`proxy` | URI 解析与相对引用（RFC 3986）、IPv4／IPv6 字面量、主机名解析、代理选择 |
| `conn`、`conn_async` | 网络连接：解析主机名、多地址交替连接、可选 TLS 1.3 与代理（阻塞版与异步版） |
| `net_socket`、`deadline` | 非阻塞 Bytes 套接字（连接、读写、poll）、单调时钟与截止时间 |
| `http_client`、`http_range` | HTTP/1.1 客户端协议层：构造请求（可带正文）、增量解析响应（chunked 与 gzip 解码、字段与正文上限）、重定向判定；范围请求字段；网络与 TLS 由调用方驱动 |
| `tls13_client`、`x509`、`x509_verify`、`pem` | 与套接字无关的 TLS 1.3 客户端、X.509 证书读取、按平台信任库验证服务器证书链、PEM 文本容器 |
| `gzip` | 有界的 gzip 解码（RFC 1952，多成员，校验 CRC32 与长度） |
| `crypto/aes`、`crypto/gcm`、`crypto/hmac`、`crypto/hkdf`、`crypto/sha384`、`crypto/sha512` | AES-128、AES-128-GCM、HMAC-SHA-256、HKDF-SHA-256、SHA-384、SHA-512 |
| `crypto/chacha20_poly1305`、`crypto/ed25519` | ChaCha20-Poly1305 加密与验证；Ed25519 公钥导出、签名与验签 |
| `crypto/ecdh`、`crypto/p256`、`crypto/ecdsa_p256`、`crypto/ecdsa_p384`、`crypto/rsa` | X25519 与 P-256 密钥交换；ECDSA P-256／P-384 与 RSA 公钥验签 |
| `crypto/rand`、`crypto/subtle`、`crypto/der` | 操作系统密码学随机源、常量时间比较（等长时不按字节值提前返回）、有界 DER 读取 |
| `task`、`pool`、`events` | 带并发上限的任务组（TaskGroup）、分道执行池、事件订阅分发 |

Map 与 Set 由编译器自带，无需导入（原 `map_set` 模块已在语言规范 v0.53 退役）。取网页、调用 HTTP 接口直接用 `std/fetch`；
`conn`、`tls13_client`、`http_client` 等是它用到的各层，需要自己控制连接时再用。

失败一律经 `T | Error` 返回（例如 `fsRemove` 返回 `void | Error`），用 `?` 传播或 `catch` 处理。

平台相关的部分按目标拆成 `*_sys_windows.tx`（kernel32、ws2_32）、`*_sys_linux.tx`（系统调用，产物不依赖 libc）与
`*_sys_macos.tx`（libSystem）；同名模块在各目标上的导出面相同。

## 测试

```sh
taixu run --toolchain stdlib/verify.tx --compiler <taixu>
```

检查格式、逐个运行 `tests/` 下的用例与独立产物的期望输出，并做泄漏检查。完整门（`scripts/gate.tx`）也会运行它。

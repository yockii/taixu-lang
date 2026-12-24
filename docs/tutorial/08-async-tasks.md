# 08 异步与任务

**本章你将学到**：async/await 着色；调用即排队与确定性 FIFO 调度；main 里直接
await 与 `detach`；TaskGroup 并发上限；定时器与超时、组级取消；用 std/net 收发
TCP，等 I/O 时调度泵怎样工作；线程间通道与选择器。
（样例 [samples/08-tasks.tx](samples/08-tasks.tx)、[samples/08-timers.tx](samples/08-timers.tx)、
[samples/08-net.tx](samples/08-net.tx)、[samples/08-channel.tx](samples/08-channel.tx)）

## 着色规则

```tx
async function fetchScore(id: int): int {   // 声明写成功侧 T（写 T | Error 也得 Future<T>）
    return id * 10;
}
function main(args: []string): int {
    const a = fetchScore(1);                // 调用即排队 → a: Future<int>
    const va = await a catch -1;            // await 产出 T | Error；main 里可以直接 await
    return 0;
}
```

- `await` 写在 **async 函数/async 箭头体内**，或写在**同步入口**——`main`、`test`
  块、直接写在 `threadSpawn(…)` 实参里的箭头——里；普通同步函数里是编译错误 3024
  （要等待就把它声明成 async），嵌套的普通箭头也不继承外层的资格；操作数须是
  `Future<T>`（3025）；
- 任务内 `err(...)` 原样穿透 await（`T | Error`）——`?`/`catch` 照常作用；
- `await` 的结果未就绪时任务挂起，就绪后从挂起处继续；同一个 `Future`
  可以多次 `await`，每次得同一结果。

## 确定性全序

调用 async 函数＝把新任务放进 FIFO 就绪队列**即返回**（调用＝排队，不急切执行）。
任务要等到有人 `await` 时才按先来后到执行：main 里 `await` 一个还没完成的任务时，
就在原地运行调度泵，按 FIFO 跑就绪任务，直到它完成——启动序、完成序、唤醒序都
可以静态推理，同一程序每次输出相同：

```text
main-done        ← main 的 print 先出现（此时任务只是排着队）
joined:30        ← main 里 await 时，泵按创建顺序执行任务
done:30
done:40
done:50
```

**main 返回即结束程序**：还没完成的任务按取消处理（挂起中的先执行已登记的
`defer`），没有 join 的线程也一并结束——所以要等的任务一定要在 main 里 `await`。
如果剩下的任务互相等待、谁也推进不了（await 等待环），程序以运行期错误 4014
（`sched_deadlock`）结束，退出码 3。有任务在等网络 I/O 时不算死锁，见“等 I/O 不算死锁”一节。

## 发后即忘

把 async 调用的结果当语句丢掉（`job();`）是编译错误 3005——多半是忘了 `await`。
真的不需要结果时写 `detach job();`：任务照常排队，但 main 返回时若还没完成同样被
取消。以 `Error` 结束却没人 `await` 的任务静默，不影响退出码；要知道它的错误，就
`await` 它。

## TaskGroup（std/task 库层）

```tx
const tg = taskGroupNew<int>();    // 无参，须写结果类型
taskGroupAdd(tg, fetchScore(3));   // 创建任务后把 Future 入组
const rs = taskGroupDrain(tg, 2);  // limit=2：同时至多 2 个在跑，空出一个补一个
```

`taskGroupDrain` 本身是 async 函数，`await` 它得到各任务结果的
`List<int>`。TaskGroup 与 `timeout` 对结果类型泛型（`TaskGroup<T>`、`timeout<T>`）。要分道优先级用
`std/pool`（道＝优先级，任务之间不抢占）。取消：`taskCancel(fut)` 立即
清理未完成的任务，`await` 它得 `err("task cancelled")`；任务体内用
`taskCancelled()` 做协作检查。

实跑输出（08-tasks 样例）：

```text
main-done
joined:30
done:30
done:40
done:50
```

## 定时器、超时与组级取消

```tx
async function sleeper(tag: string): int {
    await sleepMs(0) catch (e) { print(tag + " sleep err"); return -1; };
    print("woke-" + tag);           // 两任务同刻登记：唤醒序＝登记序
    return 0;
}

const slow = stalled("loser");                 // 内部 await sleepMs(60000)
const v = await timeout(slow, 0) catch (e) {   // 超时包装（泛型 timeout<T>）
    print("timeout err: " + e.message);        // 0ms 立即判超时 → err("timeout")
    return 0;
};

const tg = taskGroupNew<int>();
const slot = taskGroupAdd(tg, slow);           // 返回组内登记序槽位号
taskGroupCancel(tg) catch (e) { ... };         // 组级取消：按登记序逐个 taskCancel
const out = await slow catch (e) { ... };      // await 得 err("task cancelled")
```

- `sleepMs(ms): Future<void>`——内建；到期由调度泵按 **deadline 升序、同刻
  按登记序**唤醒；负数得 `err("sleep ms < 0")`；
- 就绪任务都跑完、只剩定时器在等时，泵会真的等到最早的到期时刻；main
  返回时还没到期的定时器直接丢弃，不会拖住退出；
- `timeout(f, ms)`——std/task 提供：超时得 `err("timeout")`，被超时的任务
  随即 `taskCancel`；
- `taskGroupCancel(tg): void | Error`——组级取消；取消后组内不再有未决任务。

想让测试输出稳定，只依赖两种确定的定时器：`sleepMs(0)`（同刻登记序）与
远未到期、只作为被超时或取消一方的长定时器——样例 08-timers 就是这样写的。

实跑输出（08-timers 样例）：

```text
added slot:0
cancelled: task cancelled
woke-a
woke-b
timeout err: timeout
```

## 网络（std/net）

`std/net` 里要等待的操作（监听、接受、连接、读写、UDP 绑定与收发）都是 async 函数，没有
阻塞版：挂起时任务让出，调度泵照常运行别的任务。关闭、`shutdownWrite`、取地址、交接句柄是
普通函数，直接调用，不写 `await`。下面是样例 08-net 的骨架（同一线程里一个服务端任务、一个
客户端任务）：

```tx
async function echoOnce(l: TcpListener): int {
    const c = (await accept(l, 0))?;             // 0：不设截止时间
    let total = 0;
    while (true) {
        const part = (await read(c, 4096, 0))?;
        if (bytesLen(part) == 0) { break; }      // 空 Bytes：对端关了写端
        total += bytesLen(part);
        (await writeAll(c, part, 0))?;
    }
    c.close();
    return total;
}

function main(args: []string): int | Error {
    const l = (await listenTcp("127.0.0.1:0", 8))?;      // 端口 0：系统分配
    const addr = "127.0.0.1:" + toStr(l.addr().port);
    const server = echoOnce(l);                          // 调用即排队
    const reply = ask(addr, "hello, taixu");             // 连上、写、shutdownWrite、读完
    print("reply: " + (await reply)?);
    ...
}
```

- `await` 是前缀运算：`await f()?` 会把 `?` 作用在 `Future` 上，要写
  `(await f())?`，或者 `await f() catch …`；
- 失败侧是 `Error`，值是 `NetError` 的变体（`TimedOut`、`Refused`、`Closed`
  等），用 `errAs<NetError>(e)` 认出种类；
- 截止时间是 `std/deadline` 的单调钟绝对值（`deadlineAfterMs(50)?`），`0` 表示
  不设；到期得 `NetError.TimedOut`，连接本身不受影响，可以再读。也可以照常用
  `timeout(f, ms)` 包住整个操作；
- `c.close()`、`l.addr()` 是方法写法，找的是导入了的 `close`、`tcpListenerAddr`，
  所以要把它们一并导入；
- 连接里放的是运行时的系统句柄：最后一个引用释放时自动关闭；持有它的任务被取消
  时（含 `timeout` 到期、取消向内层级联）也随之关闭。句柄不能发送到别的线程，
  要交接就在原线程 `detachConn(c)` 得一个令牌（`int`），在目标线程
  `adoptConn(token)` 换回连接，每个令牌只能换一次；
- `connectTcp` 也收主机名（`"example.com:80"`），解析目前是阻塞调用。只想取一个
  网页时用 `std/fetch`：`fetch` 是同步接口，会阻塞调用线程；在有异步任务的线程里用
  `await fetchAsync(url, fetchDefaults())`，等网络时只让出调度泵。要发 POST 等带正文的
  请求用 `fetchRequestWith`／`fetchRequestAsync`（请求由 `fetchPostText(正文, 请求头)` 等构造）；
  下载大文件用 `std/fetch_download` 的 `fetchDownload`／`fetchDownloadAsync`，中断后再次调用会续传。
- 要写 HTTP 服务端用 `std/http_server`：`httpListen` 之后循环 `await httpAccept(srv)`，
  每个请求 `detach` 给自己的 async 函数处理，最后 `await httpRespond(req, resp)`。
  处理函数不作为函数值传进服务端——函数值里不能 await，拉取式让处理函数就是普通
  async 函数。路由用 `httpRouter`／`httpRoute`／`httpMatch` 取路由名再 `switch`。

### 等 I/O 不算死锁

调度泵每轮先收割到期的定时器（包括 I/O 的截止时间），本线程有任务在等 I/O、
又有就绪任务时，顺带不等待地查一次 I/O，然后按 FIFO 跑一轮任务。就绪队空时：
有任务在等 I/O，就阻塞在 I/O 上等外部事件，最长等到最早的定时器到期；只有定时
器，就等到它到期；两者都没有才是死锁（4014）。

所以 `main` 里 `await accept(l, 0)` 而一直没人来连，程序就一直等着——等的是外部
事件，不是等待环。要限时，给操作传截止时间：

```tx
const dl = deadlineAfterMs(50)?;
await accept(l, dl) catch (e) {          // 50 毫秒没人连：得 NetError.TimedOut
    print("accept: " + kind(e));
    l.close();
    return 0;
};
```

数据什么时候到、分成几批到，取决于外部。网络程序的测试只断言与时序无关的结果：
用回环地址、端口取 0，靠“截止时间一定会到”“对端关闭时读到空 Bytes”这类确定的
形态，不比较两个连接谁先收到数据。

实跑输出（08-net 样例）：

```text
port assigned: true
reply: hello, taixu
server got: 12 bytes
read: TimedOut
server saw close: 0 bytes
accept: TimedOut
```

## 线程间通道（std/channel）

`async` 任务只在本线程里调度；要把数据交给别的线程，除了 `threadSpawn` 的捕获与 `threadJoin` 的结果，就用标准库
`std/channel` 的有界通道（D3 §6.22-15）：

- `channelNew(容量)` 建通道，容量 1..16777216，没有无界通道。元素类型由类型实参或期望类型给出：
  `const ch: Channel<Job> = channelNew(64);`。
- `channelSend(ch, v)` 把 `v` 深拷贝进通道，满时阻塞调用线程；`channelRecv(ch)` 取一个值，空时阻塞。
  带 `Until` 的两个变体接受截止时间（std/deadline 的绝对纳秒），到期得 `ChannelError.TimedOut`；
  `channelTryRecv(ch)` 不等，空时得 `None`，适合界面程序每帧轮询。
- `channelClose(ch)` 任一方都可以关，重复关闭无害：之后发送得 `ChannelError.Closed`，接收先取完余量，取空后得
  `ChannelError.Closed`——工作线程据此退出循环。
- 元素类型须可发送（同 `threadSpawn` 的捕获）：`Channel<Weak<Node>>` 在 `channelNew` 的调用处报 3035。通道句柄
  本身可发送，可以随捕获、结果、消息发到别的线程，比如把“回执通道”放进请求里。
- `channelSend`／`channelRecv` 阻塞的是**线程**。在有异步任务的线程里（界面线程、异步服务端）接收用
  `await channelRecvAsync(ch)` 或带截止的 `channelRecvAsyncUntil`：空时只让出本线程的调度泵，别的任务照常运行，发送方放值或
  关闭时经本线程的轮询器唤醒；等通道来值和等网络一样不算死锁。要限时优先用带截止的变体；外面套 `timeout`、`taskCancel`
  也行，被取消时登记的等待随即撤掉。发送仍是同步的。
- 没人关闭、也没有截止时间时，阻塞的线程会一直等，对它 `threadJoin` 也就一直等下去。`main` 返回即
  结束进程，没有 join 的线程随之终止（不执行它的 `defer`）；要它收好尾，就先关闭通道再 join。

一个两线程的工作池（`samples/08-channel.tx`）：

```tx
const jobs: Channel<Job> = channelNew(8);
const results: Channel<int> = channelNew(8);
const workers: List<Thread<int>> = listNew();
for (w in range(0, 2)) {
    listPush(workers, threadSpawn((): int => {
            let done = 0;
            while (true) {
                const job = channelRecv(jobs) catch (e) { break; };    // 关闭且取空：退出
                channelSend(results, len(job.text)) catch (e) { return -1; };
                done = done + 1;
            }
            return done;
        }));
}
const words = ["channel", "thread", "send", "recv", "close"];
for (i in range(0, len(words))) {
    channelSend(jobs, Job { id: i, text: words[i] })?;
}
channelClose(jobs);
```

主线程派完活就关闭任务通道，再从结果通道收齐五个结果。哪个工作线程处理了哪一件取决于调度，输出只取与此无关的
总数与总和：

```text
jobs handled: 5
total letters: 26
send after close: channel: closed
recv with deadline: channel: timed out
```

### 同时等几个通道：选择器

一个线程要同时收几个通道（任务与控制命令、几路来源），用 `std/channel` 的选择器。元素类型不同的通道各自经映射函数变成同一个
结果类型，通常是自己定义的带载荷 enum，`switch` 时穷尽检查保证每一路都处理：

```tx
enum Ev { Job(j: Job), Cmd(c: string), Stop }

const worker = threadSpawn((): int => {
        const s = selectNew<Ev>();                                   // 建一次，循环里复用
        selectRecv(s, jobs, (j: Job): Ev => Ev.Job(j));              // 返回分支号 0
        const c = selectRecv(s, ctl, (x: string): Ev => Ev.Cmd(x));
        selectOnClosed(s, c, (): Ev => Ev.Stop);                     // 控制通道关闭且取空时命中一次
        let done = 0;
        while (true) {
            const ev = (await selectWait(s)) catch (e) { break; };   // 全部分支关闭且取空：ChannelError.Closed
            const go = switch (ev) {
                case Job(j) => true,
                case Cmd(x) => x != "quit",
                case Stop => false,
            };
            if (!go) { break; }
            done = done + 1;
        }
        return done;
    });
```

- 几个分支同时有值时轮转：从上次命中的下一个分支起试，一直有值的通道不会饿死别的通道；同一通道内先进先出。
- 已关闭的分支先取完余量；登记过 `selectOnClosed` 的以它的结果命中一次，没登记的静默停用。
- `selectWaitUntil(s, 截止)` 到期得 `ChannelError.TimedOut`；`selectTry(s)` 不等，没有就绪的得 `None`，界面线程每帧轮询用它。
- `selectWait` 挂起时被取消不会丢值，登记的等待随即撤掉。不要用 `taskAwaitAny` 组合几个 `channelRecvAsync` 来做这件事：
  输掉的那个可能已经取走了值。
- 能自己定义消息类型时，让几个生产者往同一个 `Channel<Ev>` 发更简单；选择器用在来源通道的类型由不得自己的场合。

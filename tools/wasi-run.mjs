// wasi-run.mjs —— Node WASI preview1 运行器（实验单；E2 §二复现命令的
// 在库运行件）。用法：node wasi-run.mjs <module.wasm> [args...]（预开 cwd 为 '/'）。
// 引擎要求：Node ≥20（--experimental-wasi-unstable-preview1 或 v24 直接可用）。
import { WASI } from 'node:wasi';
import fs from 'node:fs';
import path from 'node:path';

const [, , wasmPath, ...args] = process.argv;
if (!wasmPath) {
  console.error('用法: node wasi-run.mjs <module.wasm> [args...]');
  process.exit(64);
}
const wasi = new WASI({
  version: 'preview1',
  args: [path.basename(wasmPath), ...args],
  preopens: { '.': '.' },
  // proc_exit 变 start() 返回——Node 正常收尾语义排空 stdio 流后再退出
  // （重定向/管道面 fd_write 异步缓冲不丢；实测定案）。
  returnOnExit: true,
});
const bytes = fs.readFileSync(wasmPath);
const { instance } = await WebAssembly.instantiate(bytes, {
  wasi_snapshot_preview1: wasi.wasiImport,
});
// exitCode 而非 process.exit：后者与 WASI preview1 的 libuv teardown 在 Windows
// 存在竞态（UV_HANDLE_CLOSING 断言——Node 引擎面怪癖，非模块行为；审查实测）。
const code = wasi.start(instance);
if (code !== 0) process.exitCode = code;

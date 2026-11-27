# Shadowmoon Tools

> 六件小工具：JSON、哈希、编解码、换算、时间戳、取色

那些不值得为它开一个网站的小事，本机就能干，还不用上传数据。

属于 **Shadowmoon** 桌面应用家族。每个应用都能单独使用，接入协作总线后可与其它应用联动 ——
散是满天星，聚是一个整体。

## 功能

- JSON 格式化 / 校验（压缩、2/4/Tab 缩进）
- 哈希：MD5、SHA-1、SHA-256、SHA-512
- 编解码：Base64、URL，双向
- 单位换算：长度 / 重量 / 温度 / 数据，一键换全部单位
- 时间戳：秒与毫秒自动识别，双向转换
- 取色器：直接读屏幕像素，空格启停

## 技术栈

- **外壳**：Tauri 2（Windows 原生窗口 + WebView2）
- **前端**：React 19 + TypeScript + Vite
- **后端**：Rust

五件纯前端计算，只有取色器走原生（`GetPixel` 读屏幕像素，前端做不到）。

## 开发

```bash
npm install

npm run dev        # 前端开发服务器，默认 http://localhost:1432
npm run tauri dev  # 启动桌面外壳（会自己拉起上面的 dev server）
```

后端测试：

```bash
cd src-tauri
cargo test
```

## 打包

```bash
npm run tauri build
```

产物在 `src-tauri/target/release/bundle/` 下（NSIS 安装包）。

## 许可

[MIT](LICENSE)

# peripheral-web

基于 React 18 + Umi 4 + Ant Design 5 的前端脚手架。

## 快速开始

```bash
npm install
npm run dev
```

访问 http://localhost:8000

## 常用命令

- `npm run dev` - 启动开发服务器
- `npm run build` - 构建生产包（输出到 `dist/`）

## 目录结构

```
├── .umirc.ts          # Umi 配置（路由、antd 插件等）
├── src/
│   ├── pages/         # 页面（约定式路由）
│   └── .umi/          # Umi 运行时生成目录（勿提交）
└── typings.d.ts       # 类型声明
```

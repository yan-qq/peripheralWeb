import { defineConfig } from 'umi';

export default defineConfig({
  npmClient: 'npm',
  plugins: ['@umijs/plugins/dist/antd'],
  antd: {},
  // 接口地址固定为同源(由 Nginx / 开发代理转发 /api、/authx、/files 到后端)，不再加载运行时可改写脚本
  // changeOrigin 必须为 false：否则代理会把浏览器 Origin 改写为后端地址，触发后端 CORS 白名单拒绝(403)
  proxy: {
    '/api': {
      target: 'http://127.0.0.1:8090',
      changeOrigin: false,
    },
    '/authx': {
      target: 'http://127.0.0.1:8090',
      changeOrigin: false,
    },
    '/files': {
      target: 'http://127.0.0.1:8090',
      changeOrigin: false,
    },
  },
  routes: [
    { path: '/login', component: '@/pages/login', layout: false },
    { path: '/', component: '@/layouts/BasicLayout', routes: [
      { path: '/', exact: true, redirect: '/dashboard' },
      { path: '/dashboard', component: '@/pages/dashboard' },
      { path: '/account', component: '@/pages/account' },

      { path: '/purchase', component: '@/pages/purchase/index' },
      { path: '/purchase/create', component: '@/pages/purchase/edit' },
      { path: '/purchase/edit/:id', component: '@/pages/purchase/edit' },
      { path: '/purchase/detail/:id', component: '@/pages/purchase/detail' },
      { path: '/purchase/parts', component: '@/pages/purchase/parts' },

      { path: '/inspection/pending', component: '@/pages/inspection/pending' },
      { path: '/inspection/create/:sn', component: '@/pages/inspection/edit' },
      { path: '/repair', component: '@/pages/repair/index' },
      { path: '/repair/edit/:id', component: '@/pages/repair/edit' },
      { path: '/disassemble/create/:sn', component: '@/pages/disassemble/edit' },
      { path: '/scrap', component: '@/pages/scrap' },

      { path: '/bom', component: '@/pages/bom/index' },
      { path: '/bom/edit/:id', component: '@/pages/bom/edit' },
      { path: '/assembly', component: '@/pages/assembly/index' },
      { path: '/assembly/create', component: '@/pages/assembly/edit' },
      { path: '/assembly/dismantle/create', component: '@/pages/assembly/dismantle' },

      { path: '/device/edit/:id', component: '@/pages/device/edit' },

      { path: '/inventory/units', component: '@/pages/inventory/units' },
      { path: '/inventory/parts', component: '@/pages/inventory/parts' },
      { path: '/inventory/warning', component: '@/pages/inventory/warning' },
      { path: '/inventory/transfer', component: '@/pages/inventory/transfer' },
      { path: '/inventory/stocktake', component: '@/pages/inventory/stocktake' },
      { path: '/inventory/location', component: '@/pages/inventory/location' },
      { path: '/inventory/barcode', component: '@/pages/inventory/barcode' },

      { path: '/sales', component: '@/pages/sales/index' },
      { path: '/sales/create', component: '@/pages/sales/edit' },
      { path: '/sales/detail/:id', component: '@/pages/sales/detail' },
      { path: '/sales/reserve', component: '@/pages/sales/reserve' },
      { path: '/sales/return', component: '@/pages/sales/return' },

      { path: '/contacts/sellers', component: '@/pages/contacts/sellers' },
      { path: '/contacts/buyers', component: '@/pages/contacts/buyers' },

      { path: '/docs', component: '@/pages/docs/index' },
      { path: '/docs/red-letter', component: '@/pages/docs/redLetter' },
      { path: '/trace', component: '@/pages/trace/index' },
      { path: '/trace/:sn', component: '@/pages/trace/index' },

      { path: '/report/summary', component: '@/pages/report/summary' },
      { path: '/report/unit-profit', component: '@/pages/report/unitProfit' },
      { path: '/report/inventory-value', component: '@/pages/report/inventoryValue' },
      { path: '/report/channel', component: '@/pages/report/channel' },
      { path: '/report/ranking', component: '@/pages/report/ranking' },
      { path: '/report/cashflow', component: '@/pages/report/cashflow' },

      { path: '/settings/category', component: '@/pages/settings/category' },
      { path: '/settings/brand', component: '@/pages/settings/brand' },
      { path: '/settings/dict/condition', component: '@/pages/settings/dict/condition' },
      { path: '/settings/dict/fault', component: '@/pages/settings/dict/fault' },
      { path: '/settings/dict/source', component: '@/pages/settings/dict/source' },
      { path: '/settings/channel', component: '@/pages/settings/channel' },
      { path: '/settings/warehouse', component: '@/pages/settings/warehouse' },
      { path: '/settings/product', component: '@/pages/settings/product' },
      { path: '/settings/user', component: '@/pages/settings/user' },
      { path: '/settings/permission', component: '@/pages/settings/permission' },
      { path: '/settings/doc-rule', component: '@/pages/settings/docRule' },
      { path: '/settings/system', component: '@/pages/settings/system' },
      { path: '/settings/logs', component: '@/pages/settings/logs' },

      { path: '*', component: '@/pages/404' },
    ] },
  ],
});

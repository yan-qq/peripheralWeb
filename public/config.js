// 运行时接口地址配置（修改后无需重新构建前端）
// 1. 留空：与前端同源，由 Nginx 将 /api、/authx、/files 一起代理到后端（推荐）
//    注意 /files 是上传图片等附件的静态访问前缀，必须一并代理，否则收购单实拍图等无法显示
// 2. 前后端分离：填写浏览器可访问的后端地址，例如 http://60.205.189.141:8090
window.__API_BASE__ = typeof window.__API_BASE__ === 'string' ? window.__API_BASE__ : '';

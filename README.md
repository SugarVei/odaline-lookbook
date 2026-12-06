# Odaline · Salt Line

拖动秀场，即可浏览八套秋冬造型。左侧的 24 张商品图以模特实穿的衣服、鞋和配饰为参考独立生成。打开任意商品的 **View 4K image** 可查看 3840 × 3200 大图，点击图片可切换到原尺寸。手机上可以滑动浏览，收藏与购物袋保存在当前浏览器。

[在线体验](https://works.sugarv.mom/odaline/) · [设计与交互参考](https://www.scrolltide.co/templates/odaline)

![Odaline 试衣间](assets/portfolio/fitting-room.webp)

## 本地运行

使用 Node.js，在仓库根目录执行 `npm run dev`，然后打开 [本地秀场](http://127.0.0.1:4276/)。也可以直接在浏览器打开 `index.html`。

执行 `npm run build` 会把字体、照片和脚本嵌入 `dist/odaline-lookbook.html`。这个文件可以单独复制和离线使用。

## 作品与素材

本项目依据 Scrolltide 的 Odaline 公开展示，独立实现了秀场队列、景深和商品栏联动。八位模特、配套商品和作品集封面使用 AI 分别生成。商品价格用于演示，购物袋仅保存在本机。

字体使用 Syncopate、Instrument Serif 和 Inter。图标来自 Lucide，许可文件随对应素材一并提供。

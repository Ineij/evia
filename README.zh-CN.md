# evia.

**Evidence for spaces that heal.**

[直接体验](https://ineij.github.io/evia/) · [English](README.md) · [部署与配置](docs/deployment.md) · [贡献指南](CONTRIBUTING.md)

evia 面向护理单元的感官环境与患者康复研究。可以用中英文提问，在图谱上查看某条关联的出处，再打开来源核对研究条件。手机上可切换回答、图谱和来源。书签入口可创建项目，历史和收藏仅保留在当前标签页会话中。

![研究问题、回答与图谱](docs/workspace.png)

## 在线体验

[15 道精选问答](docs/showcase.md)均来自本地完整版的实际运行。点击题卡可回放原始中文回答，核对引用、研究条件、图谱路径和相关规范。每题有独立链接，切换英文界面仍保留原始中文结果。回放不调用在线模型。

- 11 道设计策略题包括[护士站与床旁隐私](https://ineij.github.io/evia/?case=privacy)、[热舒适](https://ineij.github.io/evia/?case=comfort)、[卒中康复活动区](https://ineij.github.io/evia/?case=rehab)等。只有 3 题返回了能同时定位干预和结果原文的候选策略。
- 另有[证据检索](https://ineij.github.io/evia/?case=evidence)、[机制探索](https://ineij.github.io/evia/?case=mechanism)、[研究比较](https://ineij.github.io/evia/?case=compare)和[研究解读](https://ineij.github.io/evia/?case=visual)各 1 题。跨证据路径按假设展示，规范检索记录需复核适用性。

自由输入仅在浏览器中检索三篇公开笔记。英文界面可选用已安装的设备端模型，生成内容单独标记。请勿输入患者信息。自部署版独立使用自己的资料库。MIT 许可适用于项目原创代码和笔记，第三方文献、规范摘录及扫描图保留原权利。

## 本地运行

安装 Docker Compose 2.24 或更高版本，执行以下命令。

```sh
git clone https://github.com/Ineij/evia.git
cd evia
docker compose up --build -d --wait
```

打开 [localhost:8787](http://localhost:8787)。用 `docker compose down` 停止服务，保留数据卷。

也可在克隆目录使用 Node.js 24.12 以上版本。

```sh
npm ci
npm run init
npm run build
npm start
```

默认无需密钥。把有权使用的资料放在本地 data 目录，在另一终端运行 `npm run import -- data/paper.txt`，规范可使用 `npm run import -- data/standard.pdf standard`。常规安装读取 PDF 需要 Poppler。首次配置可复制 .env.example 到 .env，按需填写模型、向量检索、重排与只读图库参数，重启服务生效。

## 从来源到设计

普通文献片段只作为原文检索。只有明确审核、逐条提供关系的导入单元能参与证据图谱。跨证据路径是假设。设计要求根据研究终点提出，候选策略还需同单元可分别定位的干预与结果原文。公开笔记不生成策略。请独立核查设计决定、规范适用性和模型解读。

[架构与路线图](README.md#architecture) · [数据边界](SECURITY.md) · [MIT 许可](LICENSE)

### 配置与运维

| 选项 | 用途 |
| --- | --- |
| INCLUDE_EXAMPLES=false | 仅检索自行导入的资料 |
| LLM、EMBEDDING、RERANKER | 分别填写以这些名称开头的 BASE_URL、MODEL 和 API_KEY，密钥只存服务端 |
| DAILY_CALLS | 模型调用总次数按 UTC 日累计，默认 60，设为 0 可禁用 |
| MILVUS_URL、NEO4J_HTTP_URL | 可选，只读连接符合[接口要求](docs/deployment.md#optional-service-contracts)的现有数据库 |

Docker 用户可执行 `docker compose cp ./paper.pdf evia:/tmp/paper.pdf`，然后运行 `docker compose exec evia node scripts/import.mjs /tmp/paper.pdf`。导入后在书本图标中检索。选择相邻片段可连续阅读，返回引用可恢复原始定位。扫描件请先自行做 OCR 并复核。

所有模型留空时，检索在本机完成。配置远程供应商后，问题、项目条件及资料片段可能发往相应服务。默认仅绑定本机，远程访问要加身份认证和 TLS。当前版本按单用户设计。详细说明见[部署文档](docs/deployment.md)。

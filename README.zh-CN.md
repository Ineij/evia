# evia.

**Evidence for spaces that heal.**

[直接体验](https://ineij.github.io/evia/) · [English](README.md) · [部署与配置](docs/deployment.md) · [贡献指南](CONTRIBUTING.md)

evia 面向护理单元的感官环境与患者康复研究。可以用中英文提问，在图谱上查看某条关联的出处，再打开来源核对研究条件。手机上可切换回答、图谱和来源。书签入口可创建项目，历史和收藏仅保留在当前标签页会话中。

![研究问题、回答与图谱](docs/workspace.png)

## 在线体验

试试“比较单人病房与多人病房的睡眠情况”或“自然采光与住院时间有什么关系”。公开版在浏览器实时检索三篇预写笔记，点击引用可查看出处并访问公开研究记录。英文界面可尝试已安装的设备端模型。生成内容单独标记，模型不可用时显示笔记。不要输入患者信息。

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

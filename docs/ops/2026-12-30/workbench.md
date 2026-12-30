# P411 工作台与编辑器

[返回排查索引](./overview) · 2026-12-30（北京时间）

**先确认最后一条成功的请求，再检查对应页面。** 本次在 Web 组件中复现了草稿和笔记选择框一次创建上万个选项的现象。公开访问探测另有跨站 TLS 握手超时。两组证据来自不同环境，尚不足以解释某次工作台访问失败的直接原因。

## 当日访问记录

| 时间 | 范围 | 结果 |
| --- | --- | --- |
| 13:44:58 | [主站 P411 详情接口](https://www.goldbach.tech/problems/erdos/api/task?lemma=L-erdos-p411) | HTTP 200，仅证实该次详情读取成功 |
| 14:17:31 至 14:18:21 | 两站共 18 次匿名探测，含三题的 PM 工作台、树接口和主站详情 | 全部在 TLS 握手时超时，耗时 10.003 至 10.080 秒 |
| 14:27:03 | PM 运行版本接口、主站 P411 详情 | 两次均未取得 HTTP 响应 |

后两批探测没有进入 HTTP 响应阶段。相同链路上的小题与版本接口也失败，无法据此判定 P411 单题故障、站点整体不可用或成员权限异常。三题在 13:44 前后的公开目录快照中规模差异明显，适合作为后续复测的对照。

| 工作台 | 总叶数 | 已验证 | 就绪开放 | 暂停 |
| --- | ---: | ---: | ---: | ---: |
| [P411](https://proofmesh.goldbach.tech/workbench/L-erdos-p411) | 14,595 | 14,552 | 41 | 2 |
| [P404](https://proofmesh.goldbach.tech/workbench/L-erdos-p404) | 544 | 540 | 4 | 0 |
| [og05](https://proofmesh.goldbach.tech/workbench/L-triangle-log-saving-og05) | 1 | 0 | 1 | 0 |

P411 的叶数约为 P404 的 26.83 倍。按快照构造的 Host 4.7.0 测试树中，[按状态筛选](https://github.com/ProofMesh-org/ProofMesh/blob/af623366b7ada4446bd6709fb8128041d6ea5f35/rust/crates/pm-data/src/repo/task_tree.rs#L233-L241)返回 43 个 `OPEN` 节点，含 2 个暂停项。排除暂停项后才得到 41 个就绪开放叶子。是否可领取还取决于派发规则、身份和租约。

## 按失败入口定位

复测时固定 Web 构建、Host 版本、角色和网络。对三题分别记录首次打开和缓存命中时的结果，按下表逐步缩小范围。

| 入口 | 记录什么 | 如何判断 |
| --- | --- | --- |
| 主站详情或 PM 站点 | 域名、握手阶段、HTTP 状态、版本接口 | 两站或对照题同样没有响应时，先检查网络与网关。 |
| [默认证明树](https://github.com/ProofMesh-org/proofmesh-web/blob/34b488eb3e0e128063c0cc7b55092b9b1af1cb99/src/pages/WorkbenchPage.tsx#L100-L105) | 会话是否有效、功能开关、首批请求 | 开启 `task_tree_pages` 时，依次检查 `/tree` 与指定父节点的 `/nodes`。401 查会话，400 查分页参数。 |
| 草稿、笔记、提案 | 标签、摘要字节数、解析耗时、选择框选项数、主线程长任务 | 如果响应迟到，先查[大题读取与限流](./host-performance)。若响应已完成但输入迟滞，再检查渲染。 |
| [合并页](https://github.com/ProofMesh-org/proofmesh-web/blob/34b488eb3e0e128063c0cc7b55092b9b1af1cb99/src/features/workbench/MergedProofTab.tsx#L19-L32) | 网络层 HTTP 状态、响应是否具备 `merged_source` 字段 | 缺少该字段时，组件本身也会产生 403 提示。对照权限与响应结构后再判断。 |
| 已打开但无法提交 | 请求是否发出、工具层错误、作业状态 | 按[提交与租约排查](./submission)检查，避免通过反复拆分测试提交。 |

Web 基准版本为 `34b488eb`。模拟悬挂的 GET 时，[请求客户端](https://github.com/ProofMesh-org/proofmesh-web/blob/34b488eb3e0e128063c0cc7b55092b9b1af1cb99/src/api/client.ts#L90-L150)在 15,014 毫秒中止，接近[默认 15 秒](https://github.com/ProofMesh-org/proofmesh-web/blob/34b488eb3e0e128063c0cc7b55092b9b1af1cb99/src/api/config.ts#L102)。此处 `status = 0` 是客户端标记，与上面约 10 秒的匿名探测超时分属不同计时器。POST 使用调用方传入的中止信号。

## 编辑器的节点列表开销

[读取逻辑](https://github.com/ProofMesh-org/proofmesh-web/blob/34b488eb3e0e128063c0cc7b55092b9b1af1cb99/src/features/workbench/useWorkbenchReads.ts#L13-L39)将树概览和编辑器节点列表分开。支持分页时，默认树可先取概览，打开需要节点列表的标签才请求完整摘要。即使设置了 `include_proofs=0`，摘要仍可能包含整棵树的节点。旧版 Host 不支持分页时会回退到完整摘要。

[草稿选择框](https://github.com/ProofMesh-org/proofmesh-web/blob/34b488eb3e0e128063c0cc7b55092b9b1af1cb99/src/features/workbench/DraftVerifyTab.tsx#L347-L367)和[笔记选择框](https://github.com/ProofMesh-org/proofmesh-web/blob/34b488eb3e0e128063c0cc7b55092b9b1af1cb99/src/features/workbench/NotesTab.tsx#L233-L246)逐个创建节点选项。笔记历史分页只限制历史记录数量。[工作台切换标签时](https://github.com/ProofMesh-org/proofmesh-web/blob/34b488eb3e0e128063c0cc7b55092b9b1af1cb99/src/pages/WorkbenchPage.tsx#L440-L469)还会保留已访问的编辑器，回到树视图后仍需关注隐藏组件的更新。

复测使用 Node.js 24.21.0、React 和 React DOM 19.3.1 生产模式、jsdom 26.1.0、TypeScript 5.9.3。用 14,595 个短节点模拟候选列表，将唯一开放节点分别置于末项和首项，其余标为已验证。每次挂载原组件后向草稿输入三次。限项副本使用同一数组，只渲染 49 个其他选项及当前项。分页树单独提供根与 50 个子项。

| 场景 | 挂载数量 | 挂载耗时（毫秒） | 三次输入耗时（毫秒，按顺序） |
| --- | ---: | ---: | --- |
| 原草稿，选末项 | 14,595 项 | 26,814.68 | 18,340.15、17,254.17、17,000.59 |
| 原草稿，选首项 | 14,595 项 | 12,825.40 | 42.67、30.23、28.82 |
| 原笔记 | 14,595 项 | 11,819.18 | 未测 |
| 草稿限项副本，选末项 | 50 项 | 6.92 | 1.53、1.41、1.36 |
| 分页树首层 | 51 行 | 13.45 | 未测 |

**这些计时只描述组件实验。** 各场景只测一次挂载。选中项的位置显著影响模拟 DOM 的输入耗时，且实验省略了网络、样式、布局和绘制。此处以叶数确定列表数量级，真实编辑器还可能列出内部节点。限项副本未实现搜索，分页树也未遍历完整树，因此不能据此预测浏览器延迟或计算整页提速倍数。

## 修法与验收

1. **减少请求字段并限制挂载数。** [精简编辑索引的实现](https://github.com/ProofMesh-org/proofmesh-web/blob/404faba1c7c8ee86d19da161de7156f3e2d8345d/src/features/workbench/useWorkbenchReads.ts#L47-L55)仍映射完整数组。[NodePicker](https://github.com/ProofMesh-org/proofmesh-web/blob/7d979d31f3e96f80a5e70b167d4dafb5e14ee139/src/features/workbench/NodePicker.tsx#L20-L75)在超过 100 项时按 50 项分页，计数包括缺失目标的占位项。可额外显示当前项与整题空选项。筛选仍遍历内存列表，大题需继续评估按页检索与按 ID 读取。
2. **避免逐条扫描提案。** [逐条查找节点](https://github.com/ProofMesh-org/proofmesh-web/blob/34b488eb3e0e128063c0cc7b55092b9b1af1cb99/src/features/workbench/ProposalsPolicyTab.tsx#L439-L440)的最坏比较次数随提案数与节点数的乘积增长。可[按节点 ID 建立索引](https://github.com/ProofMesh-org/proofmesh-web/blob/7d979d31f3e96f80a5e70b167d4dafb5e14ee139/src/features/workbench/ProposalsPolicyTab.tsx#L159)。尚缺实际提案数量，不能将此项列为已测瓶颈。
3. **单独验证选择器边界。** 固定版本 `7d979d31` 的选择器预热一轮后，每种场景各测七轮。100 项显示 100 项，101 项和 14,595 项选末项时均显示 51 项，大列表加整题空选项显示 52 项。翻页与搜索保持原目标，输入精确 ID 并按回车才切换。该结果只覆盖独立组件。
4. **在浏览器复测整页。** 对三个规模分别覆盖新旧 Host、末项深链、搜索无结果、跨页、切换标签与角色、租约到期和重规划。大列表挂载上限为 50 个分页项加当前项及整题项。输入不应重建万项列表，草稿、节点 ID、版本和租约必须保持对应。记录首字节、传输及解压字节、脚本长任务和可交互时间，仅留脱敏数值与错误类别。

# 歌曲制作与交付

0a. **歌曲阶段**：完整歌默认 1:50–2:10；144 BPM 62 小节（Intro 2、
   V1 8、Pre 8、Chorus 8、Stutter 4、V2 8、Pre2 8、Bridge 4、Final 8、
   Outro 4），第一副歌约 0:30；30–55 秒只是点名的 short-form。写 Style
   （英文 4–7 项、150–300 字符、主风格在前）、标签歌词（每段一个韵脚、
   末句落标题/钩子、音色在 Style）、标题；详见
   [references/song-stage.zh.md](references/song-stage.zh.md)。有 API 时从
   环境读 key，绝不打印/提交；建任务、限时轮询、下载选定 take、保留
   taskId/audioId；接口见 [references/suno-api.md](references/suno-api.md)。
   同任务优先用 API 的 timestamped lyrics 与 separate_vocal 分轨，否则
   走 2a；原混音留给 MV。不改选定 take，只做电平/真峰值安全。

## 歌曲阶段需求（S1–S11）

仅当请求 Stage A 时适用；从成品音频开始时标 n/a。

- [B] S1 单一音乐中心：主风格居 Style 首位，无竞争流派。
- [B] S2 Style 为英文、4–7 项、150–300 字符，节奏与人声方向具体。
- [B] S3 两个字段均无真实艺人名。
- [B] S4 歌词至少含 Verse 与 Chorus 标签；纯音乐无人声歌词。
- [B] S5 副歌含可提取钩子；完整歌 1:50–2:10、第一副歌约 0:30。
- [B] S6 交付符合歌曲阶段交付物。
- [A] S7 精确编排时 Style 叙事与歌词标签小节数一致。
- [A] S8 主题支持多风格时给至多 3 个方向并记录用户选择。
- [A] S9 梗曲咏唱 ≤7 音节、副歌最短、stutter 独立标签与逐字行。
- [B] S10 完整歌不是 30–55 秒骨架；short-form 必须明确点名。
- [B] S11 使用 API 时从环境读 key，绝不打印/日志/提交；建任务、限时
  轮询、下载并校验选定 take；不改 take。平台 MP4 接口不属于本工作流；除非
  用户明确要求该单独交付，否则不调用。

# BrainLoop

[![CI](https://github.com/nova-yi/brainloop/actions/workflows/ci.yml/badge.svg)](https://github.com/nova-yi/brainloop/actions/workflows/ci.yml)

**AI 学习教练：间隔重复 + 游戏化。**  
把笔记拆成问答卡片，用 FSRS 算法安排每天该复习什么，再用 XP、连击和成就把「坚持」变得可感知。

> A local-first spaced-repetition learning app with an AI coach. Turn notes into flashcards, review them on an FSRS schedule, and stay motivated with XP, streaks and achievements.

## 预览

![BrainLoop 今日学习页](docs/study.png)

## 为什么是 BrainLoop

大多数背单词/卡片工具停留在「今天要复习 80 张」。BrainLoop 关注的是**为什么第二天还会打开它**：

- 复习量由 FSRS 算法动态决定，不在到期日就不打扰你
- 每次评分都给即时反馈：XP、等级进度、连续天数、成就解锁
- AI 不只是生成卡片，还能在你答错时给出讲解
- **没有 API Key 也能完整使用**：内置规则生成器与真实演示数据

## 适合谁

BrainLoop 面向**准备 AI / 互联网技术面试的开发者**，以及需要长期记忆但容易拖延的技术人：

- 校招 / 社招 / 转行，需要系统复习八股、算法与项目表达
- AI 应用开发方向，需要持续跟进 RAG、Agent、评测等新知识
- 想用碎片时间 + 间隔重复替代考前突击的人

不适合泛大众背单词、K12 刷题等与工程成长无关的场景。

## 功能

- **间隔重复**：FSRS-4.5 调度，四档评分（忘记 / 困难 / 良好 / 简单）
- **今日队列**：只出现到期卡片，支持空格翻面、1-4 键评分
- **错题本**：评分「忘记」自动收集，连续答对 2 次移出，支持一键专项复习
- **卡片管理**：卡片集、卡片增删、标签、搜索
- **导入导出**：CSV 批量导入与导出，方便迁移和备份
- **AI 生成**：粘贴笔记自动拆成问答卡，LLM 可选，失败自动降级为规则生成
- **AI 讲解**：为单张卡片生成解释与记忆建议
- **游戏化**：XP、等级、连续学习天数、10 个成就
- **数据看板**：16 周学习热力图、掌握度分布、30 天复习曲线
- **开箱即用**：SQLite + 19 个内置卡片集（198 张卡片，面向 AI / 后端面试与工程成长）+ 60 天学习记录

## 技术架构

```text
React + TypeScript + Tailwind
        │ REST
        ▼
FastAPI + SQLAlchemy
        │
        ├── FSRS 调度引擎（纯函数 + 单元测试）
        ├── AI 卡片生成 / 讲解（OpenAI 兼容，可选）
        └── SQLite / PostgreSQL
```

### FSRS 是什么

FSRS（Free Spaced Repetition Scheduler）用「稳定性 S」与「难度 D」描述每张卡片的记忆状态。每次评分后：

1. 根据距上次复习的天数计算当前可回忆概率 `R`
2. 评分 ≥ 2 时更新稳定性，评分 1（忘记）时降低稳定性并 10 分钟后重现
3. 下次到期时间 = 当前时间 + 新稳定性

实现位于 [`backend/app/services/fsrs.py`](backend/app/services/fsrs.py)，只依赖标准库，并有独立测试。

## 快速开始

需要 Python 3.11+、Node 18+。

### 后端

```bash
cd backend
python -m venv .venv

# Windows
.venv\Scripts\activate
# macOS / Linux
source .venv/bin/activate

pip install -r requirements.txt
cp .env.example .env        # Windows: copy .env.example .env
uvicorn app.main:app --reload
```

- API 文档：http://localhost:8000/docs
- 首次启动会自动导入 19 个卡片集、198 张卡片与 60 天学习记录

### 前端

```bash
cd frontend
npm install
npm run dev
```

打开 http://localhost:5173

### 接入 LLM（可选）

编辑 `backend/.env`：

```ini
LLM_API_KEY=sk-your-key
LLM_BASE_URL=https://api.deepseek.com/v1
LLM_MODEL=deepseek-chat
```

兼容 DeepSeek、OpenAI、通义千问以及本地 Ollama（`http://localhost:11434/v1`）。留空时使用规则生成，所有功能仍可正常使用。

## 配置

| 变量 | 默认值 | 说明 |
| --- | --- | --- |
| `DATABASE_URL` | `sqlite:///./brainloop.db` | 数据库连接串 |
| `DAILY_GOAL` | `20` | 每日复习目标 |
| `LLM_API_KEY` | 空 | OpenAI 兼容接口 Key |
| `LLM_BASE_URL` | `https://api.deepseek.com/v1` | 接口地址 |
| `LLM_MODEL` | `deepseek-chat` | 模型名 |

## API 一览

| 方法 | 路径 | 说明 |
| --- | --- | --- |
| GET | `/api/v1/decks` | 卡片集列表（含到期数） |
| POST | `/api/v1/decks` | 新建卡片集 |
| GET | `/api/v1/decks/{id}` | 卡片集详情 |
| GET | `/api/v1/cards` | 卡片列表（`deck_id` / `q` / 分页） |
| POST | `/api/v1/cards` | 新建卡片 |
| POST | `/api/v1/cards/bulk` | 批量导入 |
| GET | `/api/v1/cards/export` | 导出 CSV（可按 `deck_id`） |
| POST | `/api/v1/cards/import` | 从 CSV 导入卡片 |
| GET | `/api/v1/review/queue` | 复习队列（含四档间隔预览，`mistakes_only` 专项） |
| POST | `/api/v1/review/{card_id}` | 提交评分并更新调度 |
| GET | `/api/v1/mistakes` | 错题本列表 |
| GET | `/api/v1/stats/overview` | 统计概览 |
| GET | `/api/v1/stats/achievements` | 成就列表 |
| POST | `/api/v1/ai/generate` | 笔记生成卡片 |
| POST | `/api/v1/ai/explain` | 卡片讲解 |

## 测试

```bash
cd backend
pip install -r requirements-dev.txt
pytest -q
```

覆盖 FSRS 调度计算、复习流程、卡片增删改、批量导入、规则生成与成就解锁。

## Docker

```bash
# 可选：在项目根目录创建 .env 写入 LLM_API_KEY
docker compose up --build
```

- 前端：http://localhost:8080
- API：http://localhost:8000/docs
- 数据库：PostgreSQL 16（数据持久化在 `pgdata` volume）

## 目录结构

```text
brainloop/
├─ backend/
│  ├─ app/
│  │  ├─ api/          # decks / cards / review / stats / ai
│  │  ├─ services/     # fsrs / card_generator / gamification / seed
│  │  ├─ models.py
│  │  └─ main.py
│  ├─ data/            # 内置演示卡片集
│  └─ tests/
├─ frontend/
│  └─ src/
│     ├─ pages/        # 学习 / 错题本 / 卡片集 / AI 生成 / 统计
│     ├─ components/
│     └─ api/
└─ docker-compose.yml
```

## Roadmap

- [x] FSRS 调度、今日队列、卡片管理
- [x] 错题本与弱项专项复习
- [x] XP / 等级 / 连击 / 成就
- [x] AI 卡片生成与讲解（可选 LLM）
- [x] 学习热力图与掌握度统计
- [x] CSV 导入导出
- [ ] Markdown / Anki 导入
- [ ] 移动端 PWA 与离线复习
- [ ] 周报与好友 PK

## License

[MIT](./LICENSE)

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";

import { api } from "../api/client";
import Icon from "../components/icons";
import {
  Button,
  buttonClass,
  ErrorState,
  Loading,
  Progress,
  Tag,
} from "../components/ui";

const stateLabels: Record<string, string> = {
  new: "新卡",
  learning: "学习中",
  relearning: "重学",
  review: "复习中",
};

export default function DeckDetail() {
  const { id } = useParams();
  const deckId = Number(id);
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const deckQuery = useQuery({
    queryKey: ["deck", deckId],
    queryFn: () => api.deck(deckId),
    enabled: Number.isFinite(deckId),
  });
  const cardsQuery = useQuery({
    queryKey: ["cards", deckId],
    queryFn: () => api.cards({ deck_id: deckId, page_size: 200 }),
    enabled: Number.isFinite(deckId),
  });

  const [front, setFront] = useState("");
  const [back, setBack] = useState("");
  const [note, setNote] = useState("");
  const [tags, setTags] = useState("");
  const [csvText, setCsvText] = useState("");

  const createCard = useMutation({
    mutationFn: () =>
      api.createCard({
        deck_id: deckId,
        front: front.trim(),
        back: back.trim(),
        note,
        tags: tags
          .split(",")
          .map((tag) => tag.trim())
          .filter(Boolean),
      }),
    onSuccess: () => {
      setFront("");
      setBack("");
      setNote("");
      setTags("");
      queryClient.invalidateQueries({ queryKey: ["cards", deckId] });
      queryClient.invalidateQueries({ queryKey: ["deck", deckId] });
      queryClient.invalidateQueries({ queryKey: ["decks"] });
      queryClient.invalidateQueries({ queryKey: ["stats"] });
    },
  });

  const importMutation = useMutation({
    mutationFn: () => api.importCards(deckId, csvText),
    onSuccess: () => {
      setCsvText("");
      queryClient.invalidateQueries({ queryKey: ["cards", deckId] });
      queryClient.invalidateQueries({ queryKey: ["deck", deckId] });
      queryClient.invalidateQueries({ queryKey: ["decks"] });
      queryClient.invalidateQueries({ queryKey: ["stats"] });
    },
  });

  const removeCard = useMutation({
    mutationFn: (cardId: number) => api.deleteCard(cardId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["cards", deckId] });
      queryClient.invalidateQueries({ queryKey: ["deck", deckId] });
      queryClient.invalidateQueries({ queryKey: ["decks"] });
      queryClient.invalidateQueries({ queryKey: ["stats"] });
    },
  });

  const removeDeck = useMutation({
    mutationFn: () => api.deleteDeck(deckId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["decks"] });
      queryClient.invalidateQueries({ queryKey: ["stats"] });
      navigate("/decks");
    },
  });

  if (deckQuery.isLoading) return <Loading label="正在读取卡片集" />;
  if (deckQuery.isError) {
    return (
      <ErrorState
        message={(deckQuery.error as Error).message}
        onRetry={() => deckQuery.refetch()}
      />
    );
  }

  const deck = deckQuery.data!;

  return (
    <div>
      <Link
        to="/decks"
        className="inline-flex items-center gap-1 text-sm text-zinc-500 transition-colors hover:text-zinc-900"
      >
        <Icon name="back" size={14} />
        返回卡片集
      </Link>

      <div className="mt-5 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-zinc-900">
            {deck.name}
          </h1>
          <p className="mt-1 text-sm text-zinc-500">
            {deck.description || "暂无描述"}
          </p>
        </div>
        <div className="flex gap-2">
          <Link to={`/?deck=${deck.id}`} className={buttonClass("primary")}>
            开始复习
          </Link>
          <Button
            variant="danger"
            onClick={() => {
              if (window.confirm(`确定删除卡片集「${deck.name}」及其所有卡片？`)) {
                removeDeck.mutate();
              }
            }}
          >
            删除
          </Button>
        </div>
      </div>

      <div className="mt-6 grid gap-4 md:grid-cols-3">
        <div className="rounded-2xl border border-zinc-200 bg-white p-4">
          <div className="text-xs text-zinc-500">卡片总数</div>
          <div className="mt-1 text-xl font-semibold">{deck.card_count}</div>
        </div>
        <div className="rounded-2xl border border-zinc-200 bg-white p-4">
          <div className="text-xs text-zinc-500">今日待复习</div>
          <div className="mt-1 text-xl font-semibold text-brand-700">
            {deck.due_count}
          </div>
        </div>
        <div className="rounded-2xl border border-zinc-200 bg-white p-4">
          <div className="flex items-center justify-between text-xs text-zinc-500">
            <span>掌握进度</span>
            <span>
              {deck.mastered_count} / {deck.card_count}
            </span>
          </div>
          <Progress
            value={deck.mastered_count}
            max={deck.card_count}
            className="mt-3"
          />
        </div>
      </div>

      <section className="mt-8 rounded-2xl border border-zinc-200 bg-white p-5">
        <h2 className="text-sm font-semibold text-zinc-900">添加卡片</h2>
        <div className="mt-3 grid gap-3">
          <div>
            <label className="text-[11px] font-medium uppercase tracking-[0.12em] text-zinc-400">
              正面 · 问题
            </label>
            <textarea
              value={front}
              onChange={(event) => setFront(event.target.value)}
              rows={2}
              placeholder="例如：过拟合是什么？"
              className="mt-1.5 w-full resize-y rounded-lg border border-zinc-200 px-3 py-2 text-sm outline-none focus:border-brand-500"
            />
          </div>
          <div>
            <label className="text-[11px] font-medium uppercase tracking-[0.12em] text-zinc-400">
              背面 · 答案
            </label>
            <textarea
              value={back}
              onChange={(event) => setBack(event.target.value)}
              rows={3}
              placeholder="用一两句话写清楚答案"
              className="mt-1.5 w-full resize-y rounded-lg border border-zinc-200 px-3 py-2 text-sm outline-none focus:border-brand-500"
            />
          </div>
          <div className="grid gap-3 md:grid-cols-2">
            <div>
              <label className="text-[11px] font-medium uppercase tracking-[0.12em] text-zinc-400">
                补充笔记（可选）
              </label>
              <input
                value={note}
                onChange={(event) => setNote(event.target.value)}
                placeholder="例子、易错点"
                className="mt-1.5 w-full rounded-lg border border-zinc-200 px-3 py-2 text-sm outline-none focus:border-brand-500"
              />
            </div>
            <div>
              <label className="text-[11px] font-medium uppercase tracking-[0.12em] text-zinc-400">
                标签（逗号分隔）
              </label>
              <input
                value={tags}
                onChange={(event) => setTags(event.target.value)}
                placeholder="ml, 基础"
                className="mt-1.5 w-full rounded-lg border border-zinc-200 px-3 py-2 text-sm outline-none focus:border-brand-500"
              />
            </div>
          </div>
          <div className="flex items-center gap-2">
            <Button
              variant="primary"
              onClick={() => createCard.mutate()}
              disabled={!front.trim() || !back.trim() || createCard.isPending}
            >
              {createCard.isPending ? "添加中…" : "添加卡片"}
            </Button>
            {createCard.isError && (
              <span className="text-xs text-red-600">
                {(createCard.error as Error).message}
              </span>
            )}
          </div>
        </div>
      </section>

      <section className="mt-6 rounded-2xl border border-zinc-200 bg-white p-5">
        <details>
          <summary className="cursor-pointer text-sm font-semibold text-zinc-900">
            批量导入 / 导出 CSV
          </summary>
          <p className="mt-2 text-xs leading-5 text-zinc-500">
            列：front, back, note, tags（标签用分号分隔）。可以先导出 CSV 参考格式。
          </p>
          <textarea
            value={csvText}
            onChange={(event) => setCsvText(event.target.value)}
            rows={5}
            placeholder={
              "front,back,note,tags\n过拟合是什么？,模型记住训练噪声，泛化变差,…,ml;基础"
            }
            className="mt-3 w-full resize-y rounded-lg border border-zinc-200 px-3 py-2 font-mono text-xs leading-5 outline-none focus:border-brand-500"
          />
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <a
              href={api.exportUrl(deckId)}
              download
              className={buttonClass("secondary")}
            >
              导出 CSV
            </a>
            <Button
              variant="primary"
              onClick={() => importMutation.mutate()}
              disabled={!csvText.trim() || importMutation.isPending}
            >
              {importMutation.isPending ? "导入中…" : "导入 CSV"}
            </Button>
            {importMutation.data && (
              <span className="text-xs text-brand-700">
                已导入 {importMutation.data.imported} 张，跳过{" "}
                {importMutation.data.skipped} 张
              </span>
            )}
            {importMutation.isError && (
              <span className="text-xs text-red-600">
                {(importMutation.error as Error).message}
              </span>
            )}
          </div>
        </details>
      </section>

      <section className="mt-8">
        <h2 className="mb-3 text-sm font-semibold text-zinc-900">
          全部卡片 · {cardsQuery.data?.total ?? 0}
        </h2>
        {cardsQuery.isLoading && <Loading label="正在读取卡片" />}
        <div className="overflow-hidden rounded-2xl border border-zinc-200 bg-white">
          {cardsQuery.data?.items.map((card) => (
            <div
              key={card.id}
              className="flex items-start gap-4 border-b border-zinc-100 p-4 last:border-b-0"
            >
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2 text-[11px] text-zinc-500">
                  <span className="rounded bg-zinc-100 px-1.5 py-0.5 font-medium">
                    {stateLabels[card.state] ?? card.state}
                  </span>
                  {card.in_mistake_book && (
                    <span className="rounded bg-rose-50 px-1.5 py-0.5 font-medium text-rose-600">
                      错题
                    </span>
                  )}
                  <span>复习 {card.reps} 次</span>
                  {card.tags.map((tag) => (
                    <Tag key={tag}>{tag}</Tag>
                  ))}
                </div>
                <p className="mt-1.5 text-sm font-medium leading-6 text-zinc-900">
                  {card.front}
                </p>
                <p className="mt-1 line-clamp-2 text-sm leading-6 text-zinc-500">
                  {card.back}
                </p>
              </div>
              <button
                onClick={() => removeCard.mutate(card.id)}
                disabled={removeCard.isPending}
                title="删除卡片"
                className="shrink-0 rounded-lg border border-zinc-200 p-2 text-zinc-400 transition-colors hover:border-red-200 hover:bg-red-50 hover:text-red-600 disabled:opacity-50"
              >
                <Icon name="trash" size={15} />
              </button>
            </div>
          ))}
          {cardsQuery.data && cardsQuery.data.items.length === 0 && (
            <div className="p-10 text-center text-sm text-zinc-500">
              这个卡片集还是空的，先在上方添加一张卡片。
            </div>
          )}
        </div>
      </section>
    </div>
  );
}

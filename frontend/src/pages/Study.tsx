import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";

import { api, type Achievement, type QueueItem } from "../api/client";
import Icon from "../components/icons";
import {
  Button,
  buttonClass,
  EmptyState,
  ErrorState,
  Loading,
  Progress,
  Tag,
} from "../components/ui";
import { formatInterval } from "../lib/format";

const ratingOptions = [
  {
    value: 1,
    label: "忘记",
    className: "border-rose-200 text-rose-600 hover:bg-rose-50",
  },
  {
    value: 2,
    label: "困难",
    className: "border-amber-200 text-amber-600 hover:bg-amber-50",
  },
  {
    value: 3,
    label: "良好",
    className: "border-brand-200 text-brand-700 hover:bg-brand-50",
  },
  {
    value: 4,
    label: "简单",
    className: "border-emerald-200 text-emerald-600 hover:bg-emerald-50",
  },
];

export default function Study() {
  const [searchParams] = useSearchParams();
  const deckParam = searchParams.get("deck");
  const mode = searchParams.get("mode");
  const mistakesOnly = mode === "mistakes";
  const deckId = deckParam ? Number(deckParam) : undefined;

  const queryClient = useQueryClient();
  const queueQuery = useQuery({
    queryKey: ["queue", mistakesOnly ? "mistakes" : deckId ?? "all"],
    queryFn: () => api.queue(deckId, 50, mistakesOnly),
  });
  const statsQuery = useQuery({ queryKey: ["stats"], queryFn: api.stats });

  const [queue, setQueue] = useState<QueueItem[]>([]);
  const [index, setIndex] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const [sessionTotal, setSessionTotal] = useState(0);
  const [toast, setToast] = useState<{
    xp: number;
    unlocked: Achievement[];
    left: boolean;
  } | null>(null);
  const [explanation, setExplanation] = useState<{
    text: string;
    engine: string;
  } | null>(null);

  useEffect(() => {
    if (queueQuery.data) {
      setQueue(queueQuery.data);
      setSessionTotal(queueQuery.data.length);
      setIndex(0);
      setFlipped(false);
    }
  }, [queueQuery.data]);

  useEffect(() => {
    setExplanation(null);
  }, [index]);

  const current = queue[index];

  const ratingMutation = useMutation({
    mutationFn: ({ cardId, rating }: { cardId: number; rating: number }) =>
      api.review(cardId, rating),
    onSuccess: (result) => {
      setToast({
        xp: result.xp_gain,
        unlocked: result.unlocked,
        left: result.left_mistakes,
      });
      window.setTimeout(() => setToast(null), 2200);
      setIndex((value) => value + 1);
      setFlipped(false);
      queryClient.invalidateQueries({ queryKey: ["stats"] });
      queryClient.invalidateQueries({ queryKey: ["achievements"] });
      queryClient.invalidateQueries({ queryKey: ["decks"] });
      queryClient.invalidateQueries({ queryKey: ["mistakes"] });
    },
  });

  const explainMutation = useMutation({
    mutationFn: (cardId: number) => api.explain(cardId),
    onSuccess: (result) => setExplanation(result),
  });

  useEffect(() => {
    const handler = (event: KeyboardEvent) => {
      if (event.code === "Space") {
        event.preventDefault();
        setFlipped((value) => !value);
        return;
      }
      if (!flipped || !current || ratingMutation.isPending) {
        return;
      }
      if (["1", "2", "3", "4"].includes(event.key)) {
        ratingMutation.mutate({
          cardId: current.card.id,
          rating: Number(event.key),
        });
      }
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, [flipped, current, ratingMutation.isPending]);

  const restart = async () => {
    const result = await queueQuery.refetch();
    if (result.data) {
      setQueue(result.data);
      setSessionTotal(result.data.length);
      setIndex(0);
      setFlipped(false);
    }
  };

  const finished = queue.length > 0 && index >= queue.length;

  return (
    <div className="mx-auto max-w-3xl">
      <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
        <div>
          <div className="text-[11px] font-medium uppercase tracking-[0.18em] text-brand-600">
            {mistakesOnly ? "Mistake Drill" : "Study Session"}
          </div>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight text-zinc-900">
            {mistakesOnly ? "错题专项复习" : "今日学习"}
          </h1>
          <p className="mt-1 text-sm text-zinc-500">
            {mistakesOnly
              ? `错题 ${queue.length} 张 · 连续答对 2 次移出`
              : `到期 ${queue.length} 张 · 连续学习 ${statsQuery.data?.streak_days ?? 0} 天`}
          </p>
        </div>
        {sessionTotal > 0 && (
          <div className="text-sm font-medium text-zinc-500">
            {Math.min(index, sessionTotal)} / {sessionTotal}
          </div>
        )}
      </div>

      {sessionTotal > 0 && (
        <Progress value={index} max={sessionTotal} className="mb-6" />
      )}

      {queueQuery.isLoading && <Loading label="正在准备复习队列" />}

      {queueQuery.isError && (
        <ErrorState
          message={(queueQuery.error as Error).message}
          onRetry={() => queueQuery.refetch()}
        />
      )}

      {!queueQuery.isLoading && !queueQuery.isError && finished && (
        <EmptyState
          title="本组完成"
          description={`你已经复习了 ${sessionTotal} 张卡片。小步快跑，比一次性学完更有效。`}
          action={
            <div className="flex gap-2">
              <Button onClick={restart}>再来一组</Button>
              <Link to="/stats" className={buttonClass("primary")}>
                查看统计
              </Link>
            </div>
          }
        />
      )}

      {!queueQuery.isLoading && !queueQuery.isError && !finished && !current && (
        <EmptyState
          title={mistakesOnly ? "错题本已经清空" : "今天没有到期卡片"}
          description={
            mistakesOnly
              ? "最近没有需要巩固的卡片，保持这个节奏。"
              : "所有卡片都排到了未来。可以去卡片集里补充新内容，或者等明天再来。"
          }
          action={
            <Link
              to={mistakesOnly ? "/mistakes" : "/decks"}
              className={buttonClass("primary")}
            >
              {mistakesOnly ? "返回错题本" : "去卡片集"}
            </Link>
          }
        />
      )}

      {current && !finished && (
        <div className="rounded-3xl border border-zinc-200 bg-white p-6 shadow-sm md:p-10">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-zinc-500">
            <div className="flex items-center gap-2">
              <span className="rounded-full bg-brand-50 px-2.5 py-1 font-medium text-brand-700">
                {current.deck_name}
              </span>
              {current.card.in_mistake_book && (
                <span className="rounded-full bg-rose-50 px-2.5 py-1 font-medium text-rose-600">
                  错题
                </span>
              )}
              {current.card.tags.map((tag) => (
                <Tag key={tag}>{tag}</Tag>
              ))}
            </div>
            <span className="inline-flex items-center gap-1">
              <Icon name="clock" size={13} />
              第 {current.card.reps + 1} 次
            </span>
          </div>

          <div className="flex min-h-[200px] items-center justify-center py-10 text-center">
            <p className="study-card-text text-xl font-semibold leading-relaxed text-zinc-900 md:text-2xl">
              {current.card.front}
            </p>
          </div>

          {flipped && (
            <div className="animate-fade-up rounded-2xl border border-brand-100 bg-brand-50/60 p-5">
              <div className="text-[11px] font-medium uppercase tracking-[0.14em] text-brand-600">
                答案
              </div>
              <p className="study-card-text mt-2 text-[15px] leading-7 text-zinc-800">
                {current.card.back}
              </p>
              {current.card.note && (
                <p className="mt-3 border-t border-brand-100 pt-3 text-xs leading-5 text-zinc-500">
                  {current.card.note}
                </p>
              )}
              <div className="mt-3 border-t border-brand-100 pt-3">
                {!explanation && (
                  <button
                    onClick={() => explainMutation.mutate(current.card.id)}
                    disabled={explainMutation.isPending}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-brand-200 bg-white px-3 py-1.5 text-xs font-medium text-brand-700 transition-colors hover:bg-brand-50 disabled:opacity-60"
                  >
                    <Icon name="sparkles" size={14} />
                    {explainMutation.isPending ? "AI 正在讲解…" : "让 AI 讲解"}
                  </button>
                )}
                {explainMutation.isError && (
                  <p className="mt-2 text-xs text-red-600">
                    {(explainMutation.error as Error).message}
                  </p>
                )}
                {explanation && (
                  <div className="rounded-xl border border-brand-100 bg-white p-4">
                    <div className="flex items-center justify-between text-[11px] text-zinc-400">
                      <span>AI 讲解</span>
                      <span>
                        {explanation.engine === "llm" ? "LLM 生成" : "规则讲解"}
                      </span>
                    </div>
                    <p className="mt-2 whitespace-pre-line text-sm leading-6 text-zinc-700">
                      {explanation.text}
                    </p>
                  </div>
                )}
              </div>
            </div>
          )}

          <div className="mt-6">
            {!flipped ? (
              <button
                onClick={() => setFlipped(true)}
                className="w-full rounded-xl bg-brand-600 py-3 text-sm font-medium text-white transition-colors hover:bg-brand-700"
              >
                显示答案
                <span className="ml-2 text-xs opacity-70">空格</span>
              </button>
            ) : (
              <div className="grid grid-cols-2 gap-2 md:grid-cols-4">
                {ratingOptions.map((option) => (
                  <button
                    key={option.value}
                    onClick={() =>
                      ratingMutation.mutate({
                        cardId: current.card.id,
                        rating: option.value,
                      })
                    }
                    disabled={ratingMutation.isPending}
                    className={`rounded-xl border bg-white p-3 text-left transition-colors disabled:opacity-50 ${option.className}`}
                  >
                    <div className="text-sm font-semibold">{option.label}</div>
                    <div className="mt-0.5 text-[11px] opacity-70">
                      {formatInterval(current.intervals[String(option.value)] ?? 0)}
                    </div>
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className="mt-4 flex justify-center gap-5 text-[11px] text-zinc-400">
            <span>空格 翻面</span>
            <span>1-4 评分</span>
          </div>
        </div>
      )}

      {ratingMutation.isError && (
        <div className="mt-4 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          提交失败：{(ratingMutation.error as Error).message}
        </div>
      )}

      {toast && (
        <div className="fixed bottom-24 right-4 z-50 animate-pop-in rounded-2xl border border-brand-200 bg-white px-5 py-3 shadow-lg md:bottom-8 md:right-8">
          <div className="text-lg font-semibold text-brand-700">+{toast.xp} XP</div>
          {toast.left && (
            <div className="mt-1 text-xs text-emerald-600">已移出错题本</div>
          )}
          {toast.unlocked.map((achievement) => (
            <div key={achievement.code} className="mt-1 text-xs text-zinc-600">
              解锁成就：{achievement.title}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router-dom";

import { api, type MistakeItem } from "../api/client";
import Icon from "../components/icons";
import {
  buttonClass,
  EmptyState,
  ErrorState,
  Loading,
} from "../components/ui";
import { formatDate } from "../lib/format";

function RecoveryDots({ streak }: { streak: number }) {
  return (
    <div className="shrink-0 text-right">
      <div className="flex justify-end gap-1">
        {[0, 1].map((index) => (
          <span
            key={index}
            className={`h-2.5 w-2.5 rounded-full ${
              index < streak ? "bg-emerald-500" : "bg-zinc-200"
            }`}
          />
        ))}
      </div>
      <div className="mt-1 text-[10px] text-zinc-400">
        巩固 {Math.min(streak, 2)}/2
      </div>
    </div>
  );
}

function MistakeCard({ item }: { item: MistakeItem }) {
  const overdue = new Date(item.card.due) <= new Date();

  return (
    <article className="rounded-2xl border border-zinc-200 bg-white p-4">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2 text-[11px] text-zinc-500">
            <span className="rounded bg-rose-50 px-2 py-0.5 font-medium text-rose-600">
              错 {item.wrong_count} 次
            </span>
            <span className="rounded bg-zinc-100 px-2 py-0.5">
              {item.deck_name}
            </span>
            {item.last_wrong_at && (
              <span>上次答错 {formatDate(item.last_wrong_at)}</span>
            )}
          </div>
          <p className="mt-2 text-sm font-medium leading-6 text-zinc-900">
            {item.card.front}
          </p>
          <p className="mt-1 line-clamp-2 text-sm leading-6 text-zinc-500">
            {item.card.back}
          </p>
        </div>
        <RecoveryDots streak={item.recovery_streak} />
      </div>

      <div className="mt-3 flex items-center justify-between border-t border-zinc-100 pt-3 text-xs">
        <span
          className={
            overdue ? "font-medium text-rose-600" : "text-zinc-400"
          }
        >
          {overdue ? "已到期，建议今天复习" : "未到期，可提前巩固"}
        </span>
        <Link
          to={`/decks/${item.card.deck_id}`}
          className="text-brand-700 hover:underline"
        >
          查看卡片集 →
        </Link>
      </div>
    </article>
  );
}

export default function Mistakes() {
  const mistakesQuery = useQuery({
    queryKey: ["mistakes"],
    queryFn: api.mistakes,
  });

  if (mistakesQuery.isLoading) return <Loading label="正在读取错题本" />;
  if (mistakesQuery.isError) {
    return (
      <ErrorState
        message={(mistakesQuery.error as Error).message}
        onRetry={() => mistakesQuery.refetch()}
      />
    );
  }

  const data = mistakesQuery.data!;
  const pending = data.items.filter((item) => item.recovery_streak === 0).length;
  const almost = data.items.filter((item) => item.recovery_streak > 0).length;

  const metrics = [
    { label: "错题总数", value: data.total, hint: "在错题本中" },
    { label: "今日到期", value: data.due_now, hint: "建议优先处理" },
    { label: "待巩固", value: pending, hint: "还没有答对" },
    { label: "接近移出", value: almost, hint: "再答对 1 次" },
  ];

  return (
    <div>
      <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
        <div>
          <div className="text-[11px] font-medium uppercase tracking-[0.18em] text-brand-600">
            Mistake Book
          </div>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight text-zinc-900">
            错题本
          </h1>
          <p className="mt-1 text-sm text-zinc-500">
            评分「忘记」的卡片会自动进来，连续答对 2 次自动移出。
          </p>
        </div>
        {data.total > 0 && (
          <Link to="/?mode=mistakes" className={buttonClass("primary")}>
            <Icon name="target" size={16} />
            开始专项复习
          </Link>
        )}
      </div>

      <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
        {metrics.map((metric) => (
          <div
            key={metric.label}
            className="rounded-2xl border border-zinc-200 bg-white p-5"
          >
            <div className="text-xs text-zinc-500">{metric.label}</div>
            <div className="mt-1.5 text-2xl font-semibold tracking-tight text-zinc-900">
              {metric.value}
            </div>
            <div className="mt-1 text-[11px] text-zinc-400">{metric.hint}</div>
          </div>
        ))}
      </div>

      <div className="mt-6 grid gap-3">
        {data.items.map((item) => (
          <MistakeCard key={item.card.id} item={item} />
        ))}
      </div>

      {data.total === 0 && (
        <EmptyState
          title="错题本是空的"
          description="复习时点「忘记」的卡片会自动进入这里，连续答对 2 次后自动移出。"
          action={
            <Link to="/" className={buttonClass("primary")}>
              去今日学习
            </Link>
          }
        />
      )}
    </div>
  );
}

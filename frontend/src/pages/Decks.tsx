import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { Link } from "react-router-dom";

import { api } from "../api/client";
import Icon from "../components/icons";
import { Button, ErrorState, Loading, Progress } from "../components/ui";

const deckColors: Record<string, string> = {
  violet: "bg-brand-500",
  sky: "bg-sky-500",
  amber: "bg-amber-500",
  emerald: "bg-emerald-500",
  rose: "bg-rose-500",
  cyan: "bg-cyan-500",
  indigo: "bg-indigo-500",
  teal: "bg-teal-500",
  orange: "bg-orange-500",
  fuchsia: "bg-fuchsia-500",
};

export default function Decks() {
  const queryClient = useQueryClient();
  const decksQuery = useQuery({ queryKey: ["decks"], queryFn: api.decks });

  const [showForm, setShowForm] = useState(false);
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");

  const createDeck = useMutation({
    mutationFn: () => api.createDeck({ name: name.trim(), description }),
    onSuccess: () => {
      setName("");
      setDescription("");
      setShowForm(false);
      queryClient.invalidateQueries({ queryKey: ["decks"] });
      queryClient.invalidateQueries({ queryKey: ["stats"] });
    },
  });

  return (
    <div>
      <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
        <div>
          <div className="text-[11px] font-medium uppercase tracking-[0.18em] text-brand-600">
            Decks
          </div>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight text-zinc-900">
            卡片集
          </h1>
          <p className="mt-1 text-sm text-zinc-500">
            把知识拆成小卡片，交给间隔重复来安排。
          </p>
        </div>
        <Button variant="primary" onClick={() => setShowForm((value) => !value)}>
          <Icon name="plus" size={16} />
          新建卡片集
        </Button>
      </div>

      {showForm && (
        <div className="mb-6 animate-fade-up rounded-2xl border border-zinc-200 bg-white p-5">
          <div className="grid gap-3 md:grid-cols-2">
            <div>
              <label className="text-[11px] font-medium uppercase tracking-[0.12em] text-zinc-400">
                名称
              </label>
              <input
                value={name}
                onChange={(event) => setName(event.target.value)}
                placeholder="例如：系统设计面试"
                className="mt-1.5 w-full rounded-lg border border-zinc-200 px-3 py-2 text-sm outline-none focus:border-brand-500"
              />
            </div>
            <div>
              <label className="text-[11px] font-medium uppercase tracking-[0.12em] text-zinc-400">
                描述
              </label>
              <input
                value={description}
                onChange={(event) => setDescription(event.target.value)}
                placeholder="这个卡片集用来学什么？"
                className="mt-1.5 w-full rounded-lg border border-zinc-200 px-3 py-2 text-sm outline-none focus:border-brand-500"
              />
            </div>
          </div>
          <div className="mt-3 flex items-center gap-2">
            <Button
              variant="primary"
              onClick={() => createDeck.mutate()}
              disabled={!name.trim() || createDeck.isPending}
            >
              {createDeck.isPending ? "创建中…" : "创建"}
            </Button>
            <Button onClick={() => setShowForm(false)}>取消</Button>
            {createDeck.isError && (
              <span className="text-xs text-red-600">
                {(createDeck.error as Error).message}
              </span>
            )}
          </div>
        </div>
      )}

      {decksQuery.isLoading && <Loading label="正在读取卡片集" />}
      {decksQuery.isError && (
        <ErrorState
          message={(decksQuery.error as Error).message}
          onRetry={() => decksQuery.refetch()}
        />
      )}

      <div className="grid gap-4 md:grid-cols-2">
        {decksQuery.data?.map((deck) => (
          <Link
            key={deck.id}
            to={`/decks/${deck.id}`}
            className="group rounded-2xl border border-zinc-200 bg-white p-5 transition-all hover:border-brand-200 hover:shadow-sm"
          >
            <div className="flex items-center gap-2">
              <span
                className={`h-2.5 w-2.5 rounded-full ${
                  deckColors[deck.color] ?? "bg-brand-500"
                }`}
              />
              <h3 className="font-semibold text-zinc-900">{deck.name}</h3>
              {deck.due_count > 0 && (
                <span className="ml-auto rounded-full bg-brand-50 px-2 py-0.5 text-[11px] font-medium text-brand-700">
                  {deck.due_count} 待复习
                </span>
              )}
            </div>
            <p className="mt-2 line-clamp-2 text-sm leading-6 text-zinc-500">
              {deck.description || "暂无描述"}
            </p>
            <div className="mt-4 flex items-center justify-between text-xs text-zinc-500">
              <span>{deck.card_count} 张卡片</span>
              <span>已掌握 {deck.mastered_count}</span>
            </div>
            <Progress
              value={deck.mastered_count}
              max={deck.card_count}
              className="mt-2"
            />
            {deck.due_count > 0 && (
              <div className="mt-4 text-xs font-medium text-brand-700">
                待复习 {deck.due_count} 张，点击进入 →
              </div>
            )}
          </Link>
        ))}
      </div>

      {decksQuery.data && decksQuery.data.length === 0 && (
        <div className="rounded-2xl border border-dashed border-zinc-300 bg-white p-10 text-center">
          <p className="text-sm text-zinc-500">
            还没有卡片集，先创建一个，或者到「AI 生成」里把笔记变成卡片。
          </p>
        </div>
      )}
    </div>
  );
}

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";

import { api } from "../api/client";
import Icon from "../components/icons";
import { Button, buttonClass, ErrorState, Loading } from "../components/ui";

interface DraftCard {
  front: string;
  back: string;
  tags: string[];
  selected: boolean;
}

export default function Generate() {
  const queryClient = useQueryClient();
  const decksQuery = useQuery({ queryKey: ["decks"], queryFn: api.decks });
  const configQuery = useQuery({ queryKey: ["config"], queryFn: api.config });

  const [deckId, setDeckId] = useState<number | null>(null);
  const [text, setText] = useState("");
  const [maxCards, setMaxCards] = useState(10);
  const [engine, setEngine] = useState("");
  const [items, setItems] = useState<DraftCard[]>([]);

  useEffect(() => {
    if (deckId === null && decksQuery.data && decksQuery.data.length > 0) {
      setDeckId(decksQuery.data[0].id);
    }
  }, [decksQuery.data, deckId]);

  const generate = useMutation({
    mutationFn: () => api.generate(text, maxCards),
    onSuccess: (result) => {
      setEngine(result.engine);
      setItems(result.items.map((item) => ({ ...item, selected: true })));
    },
  });

  const save = useMutation({
    mutationFn: () => {
      if (!deckId) {
        throw new Error("请选择卡片集");
      }
      const selected = items.filter((item) => item.selected);
      if (selected.length === 0) {
        throw new Error("至少选择一张卡片");
      }
      return api.bulkCards(
        selected.map((item) => ({
          front: item.front,
          back: item.back,
          tags: item.tags,
        })),
        deckId,
      );
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["decks"] });
      queryClient.invalidateQueries({ queryKey: ["cards"] });
      queryClient.invalidateQueries({ queryKey: ["stats"] });
      setItems([]);
      setText("");
    },
  });

  const updateItem = (index: number, patch: Partial<DraftCard>) => {
    setItems((current) =>
      current.map((item, position) =>
        position === index ? { ...item, ...patch } : item,
      ),
    );
  };

  const selectedCount = items.filter((item) => item.selected).length;

  return (
    <div>
      <div className="mb-6">
        <div className="text-[11px] font-medium uppercase tracking-[0.18em] text-brand-600">
          AI Generator
        </div>
        <h1 className="mt-1 text-2xl font-semibold tracking-tight text-zinc-900">
          AI 生成卡片
        </h1>
        <p className="mt-1 text-sm text-zinc-500">
          粘贴笔记，自动拆成问答卡片。
          {configQuery.data?.llm_configured
            ? " 当前使用 LLM 生成。"
            : " 当前为规则生成（配置 LLM_API_KEY 可获得更好的结果）。"}
        </p>
      </div>

      {decksQuery.isLoading && <Loading label="正在读取卡片集" />}
      {decksQuery.isError && (
        <ErrorState
          message={(decksQuery.error as Error).message}
          onRetry={() => decksQuery.refetch()}
        />
      )}

      {decksQuery.data && decksQuery.data.length === 0 && (
        <div className="rounded-2xl border border-zinc-200 bg-white p-8 text-center">
          <p className="text-sm text-zinc-500">
            还没有卡片集，先创建一个再导入卡片。
          </p>
          <Link to="/decks" className={`${buttonClass("primary")} mt-4`}>
            去创建卡片集
          </Link>
        </div>
      )}

      {decksQuery.data && decksQuery.data.length > 0 && (
        <>
          <div className="rounded-2xl border border-zinc-200 bg-white p-5">
            <div className="grid gap-4 md:grid-cols-[1fr_120px]">
              <div>
                <label className="text-[11px] font-medium uppercase tracking-[0.12em] text-zinc-400">
                  目标卡片集
                </label>
                <select
                  value={deckId ?? ""}
                  onChange={(event) => setDeckId(Number(event.target.value))}
                  className="mt-1.5 w-full rounded-lg border border-zinc-200 bg-white px-3 py-2 text-sm outline-none focus:border-brand-500"
                >
                  {decksQuery.data.map((deck) => (
                    <option key={deck.id} value={deck.id}>
                      {deck.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="text-[11px] font-medium uppercase tracking-[0.12em] text-zinc-400">
                  最多生成
                </label>
                <input
                  type="number"
                  min={1}
                  max={50}
                  value={maxCards}
                  onChange={(event) => setMaxCards(Number(event.target.value))}
                  className="mt-1.5 w-full rounded-lg border border-zinc-200 px-3 py-2 text-sm outline-none focus:border-brand-500"
                />
              </div>
            </div>

            <div className="mt-4">
              <label className="text-[11px] font-medium uppercase tracking-[0.12em] text-zinc-400">
                笔记内容
              </label>
              <textarea
                value={text}
                onChange={(event) => setText(event.target.value)}
                rows={8}
                placeholder={
                  "支持三种写法：\n1. 概念：解释\n2. Q: 问题\nA: 答案\n3. 直接粘贴段落，自动拆句"
                }
                className="mt-1.5 w-full resize-y rounded-lg border border-zinc-200 px-3 py-2.5 text-sm leading-6 outline-none focus:border-brand-500"
              />
            </div>

            <div className="mt-3 flex flex-wrap items-center gap-2">
              <Button
                variant="primary"
                onClick={() => generate.mutate()}
                disabled={!text.trim() || generate.isPending}
              >
                <Icon name="sparkles" size={15} />
                {generate.isPending ? "生成中…" : "生成卡片"}
              </Button>
              {engine && (
                <span className="rounded-full border border-zinc-200 px-2.5 py-1 text-[11px] text-zinc-500">
                  {engine === "llm" ? "LLM 生成" : "规则生成"}
                </span>
              )}
              {generate.isError && (
                <span className="text-xs text-red-600">
                  {(generate.error as Error).message}
                </span>
              )}
            </div>
          </div>

          {items.length > 0 && (
            <div className="mt-6">
              <div className="mb-3 flex items-center justify-between">
                <h2 className="text-sm font-semibold text-zinc-900">
                  预览 · 已选 {selectedCount} / {items.length}
                </h2>
                <div className="flex items-center gap-2">
                  <Button onClick={() => setItems([])}>清空</Button>
                  <Button
                    variant="primary"
                    onClick={() => save.mutate()}
                    disabled={selectedCount === 0 || save.isPending}
                  >
                    {save.isPending ? "导入中…" : `导入 ${selectedCount} 张`}
                  </Button>
                </div>
              </div>

              <div className="grid gap-3">
                {items.map((item, index) => (
                  <div
                    key={index}
                    className={`rounded-2xl border bg-white p-4 ${
                      item.selected ? "border-brand-200" : "border-zinc-200 opacity-60"
                    }`}
                  >
                    <div className="flex items-start gap-3">
                      <input
                        type="checkbox"
                        checked={item.selected}
                        onChange={(event) =>
                          updateItem(index, { selected: event.target.checked })
                        }
                        className="mt-2 h-4 w-4 accent-[#7c3aed]"
                      />
                      <div className="grid flex-1 gap-2">
                        <input
                          value={item.front}
                          onChange={(event) =>
                            updateItem(index, { front: event.target.value })
                          }
                          className="w-full rounded-lg border border-zinc-200 px-3 py-2 text-sm font-medium outline-none focus:border-brand-500"
                        />
                        <textarea
                          value={item.back}
                          onChange={(event) =>
                            updateItem(index, { back: event.target.value })
                          }
                          rows={2}
                          className="w-full resize-y rounded-lg border border-zinc-200 px-3 py-2 text-sm leading-6 outline-none focus:border-brand-500"
                        />
                        {item.tags.length > 0 && (
                          <div className="flex flex-wrap gap-1.5">
                            {item.tags.map((tag) => (
                              <span
                                key={tag}
                                className="rounded bg-zinc-100 px-2 py-0.5 text-[11px] text-zinc-500"
                              >
                                {tag}
                              </span>
                            ))}
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                ))}
              </div>

              {save.isError && (
                <div className="mt-4 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
                  {(save.error as Error).message}
                </div>
              )}
            </div>
          )}

          {save.isSuccess && (
            <div className="mt-4 rounded-lg border border-brand-200 bg-brand-50 px-4 py-3 text-sm text-brand-800">
              已导入卡片，去卡片集查看。
            </div>
          )}
        </>
      )}
    </div>
  );
}

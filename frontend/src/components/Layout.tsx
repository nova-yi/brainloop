import { useQuery } from "@tanstack/react-query";
import { NavLink, Outlet } from "react-router-dom";

import { api } from "../api/client";
import Icon from "./icons";
import { Progress } from "./ui";

const navItems = [
  { to: "/", label: "今日学习", icon: "today", end: true },
  { to: "/mistakes", label: "错题本", icon: "target", end: false },
  { to: "/decks", label: "卡片集", icon: "decks", end: false },
  { to: "/generate", label: "AI 生成", icon: "sparkles", end: false },
  { to: "/stats", label: "数据与成就", icon: "chart", end: false },
];

function Logo() {
  return (
    <div className="flex items-center gap-2.5">
      <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-brand-600 text-white">
        <Icon name="sparkles" size={20} />
      </div>
      <div className="leading-tight">
        <div className="text-[15px] font-semibold tracking-tight text-zinc-900">BrainLoop</div>
        <div className="text-[11px] text-zinc-500">AI 学习教练</div>
      </div>
    </div>
  );
}

function LevelCard() {
  const { data } = useQuery({ queryKey: ["stats"], queryFn: api.stats });
  return (
    <div className="rounded-xl border border-zinc-200 bg-zinc-50 p-3">
      <div className="flex items-center justify-between text-xs font-medium text-zinc-700">
        <span>Lv.{data?.level ?? 1}</span>
        <span className="inline-flex items-center gap-1 text-zinc-500">
          <Icon name="flame" size={13} className="text-amber-500" />
          {data?.streak_days ?? 0} 天
        </span>
      </div>
      <Progress
        value={data?.level_progress ?? 0}
        max={data?.level_target ?? 100}
        className="mt-2"
      />
      <div className="mt-1.5 flex justify-between text-[11px] text-zinc-500">
        <span>{data?.level_progress ?? 0} / {data?.level_target ?? 100} XP</span>
        <span>{data?.today_reviews ?? 0} 次复习</span>
      </div>
    </div>
  );
}

export default function Layout() {
  return (
    <div className="min-h-screen">
      <aside className="fixed inset-y-0 left-0 hidden w-60 flex-col border-r border-zinc-200 bg-white px-4 py-6 md:flex">
        <div className="px-2">
          <Logo />
        </div>
        <nav className="mt-8 flex flex-1 flex-col gap-1">
          {navItems.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              className={({ isActive }) =>
                `flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-medium transition-colors ${
                  isActive
                    ? "bg-brand-50 text-brand-700"
                    : "text-zinc-600 hover:bg-zinc-100 hover:text-zinc-900"
                }`
              }
            >
              <Icon name={item.icon} size={17} />
              {item.label}
            </NavLink>
          ))}
        </nav>
        <LevelCard />
      </aside>

      <div className="md:pl-60">
        <header className="border-b border-zinc-200 bg-white px-4 py-3 md:hidden">
          <Logo />
        </header>

        <main className="mx-auto max-w-5xl px-4 pb-28 pt-6 md:px-10 md:pb-12 md:pt-10">
          <Outlet />
        </main>
      </div>

      <nav className="fixed inset-x-0 bottom-0 z-40 flex border-t border-zinc-200 bg-white md:hidden">
        {navItems.map((item) => (
          <NavLink
            key={item.to}
            to={item.to}
            end={item.end}
            className={({ isActive }) =>
              `flex flex-1 flex-col items-center gap-1 py-2.5 text-[10px] font-medium ${
                isActive ? "text-brand-700" : "text-zinc-500"
              }`
            }
          >
            <Icon name={item.icon} size={18} />
            {item.label}
          </NavLink>
        ))}
      </nav>
    </div>
  );
}

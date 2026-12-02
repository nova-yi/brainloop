import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

import { api, type Achievement, type DailyPoint } from "../api/client";
import Icon from "../components/icons";
import { ErrorState, Loading, Progress } from "../components/ui";

const tooltipStyle = {
  borderRadius: 8,
  border: "1px solid #e4e4e7",
  fontSize: 12,
  boxShadow: "0 4px 12px rgba(0,0,0,0.06)",
};

function heatColor(count: number): string {
  if (count === 0) return "bg-zinc-100";
  if (count < 5) return "bg-brand-200";
  if (count < 10) return "bg-brand-400";
  if (count < 20) return "bg-brand-600";
  return "bg-brand-800";
}

function Heatmap({ data }: { data: DailyPoint[] }) {
  if (data.length === 0) return null;
  const first = new Date(data[0].date);
  const pad = (first.getDay() + 6) % 7;
  const cells: (DailyPoint | null)[] = [
    ...Array.from({ length: pad }, () => null),
    ...data,
  ];
  const weeks: (DailyPoint | null)[][] = [];
  for (let index = 0; index < cells.length; index += 7) {
    weeks.push(cells.slice(index, index + 7));
  }

  return (
    <div className="overflow-x-auto">
      <div className="grid grid-flow-col grid-rows-7 gap-1">
        {weeks.flatMap((week, weekIndex) =>
          week.map((day, dayIndex) => (
            <div
              key={`${weekIndex}-${dayIndex}`}
              title={day ? `${day.date} · ${day.count} 次复习` : ""}
              className={`h-3 w-3 rounded-[3px] ${
                day ? heatColor(day.count) : "bg-transparent"
              }`}
            />
          )),
        )}
      </div>
      <div className="mt-3 flex items-center justify-end gap-1.5 text-[11px] text-zinc-400">
        <span>少</span>
        {["bg-zinc-100", "bg-brand-200", "bg-brand-400", "bg-brand-600", "bg-brand-800"].map(
          (color) => (
            <span key={color} className={`h-3 w-3 rounded-[3px] ${color}`} />
          ),
        )}
        <span>多</span>
      </div>
    </div>
  );
}

function AchievementCard({ item }: { item: Achievement }) {
  return (
    <div
      className={`flex gap-3 rounded-2xl border p-4 ${
        item.unlocked
          ? "border-brand-200 bg-white"
          : "border-zinc-200 bg-zinc-50 opacity-60"
      }`}
    >
      <div
        className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${
          item.unlocked ? "bg-brand-50 text-brand-600" : "bg-zinc-100 text-zinc-400"
        }`}
      >
        <Icon name={item.icon} size={19} />
      </div>
      <div className="min-w-0">
        <div className="text-sm font-semibold text-zinc-900">{item.title}</div>
        <div className="mt-0.5 text-xs leading-5 text-zinc-500">
          {item.description}
        </div>
      </div>
    </div>
  );
}

export default function Stats() {
  const statsQuery = useQuery({ queryKey: ["stats"], queryFn: api.stats });
  const achievementsQuery = useQuery({
    queryKey: ["achievements"],
    queryFn: api.achievements,
  });

  if (statsQuery.isLoading) return <Loading label="正在统计" />;
  if (statsQuery.isError) {
    return (
      <ErrorState
        message={(statsQuery.error as Error).message}
        onRetry={() => statsQuery.refetch()}
      />
    );
  }

  const stats = statsQuery.data!;
  const mastery = stats.mastery;
  const masteryTotal =
    mastery.new + mastery.learning + mastery.young + mastery.mature || 1;
  const unlockedCount =
    achievementsQuery.data?.filter((item) => item.unlocked).length ?? 0;

  const metrics = [
    { label: "当前等级", value: `Lv.${stats.level}`, hint: `${stats.xp} XP` },
    {
      label: "连续学习",
      value: `${stats.streak_days} 天`,
      hint: `最长 ${stats.longest_streak} 天`,
    },
    {
      label: "累计复习",
      value: `${stats.reviews_total}`,
      hint: `${stats.today_reviews} 次今天`,
    },
    {
      label: "评分正确率",
      value: `${Math.round(stats.accuracy * 100)}%`,
      hint: "良好及以上",
    },
  ];

  const masterySegments = [
    { key: "new", label: "未学习", value: mastery.new, color: "bg-zinc-300" },
    { key: "learning", label: "学习中", value: mastery.learning, color: "bg-amber-300" },
    { key: "young", label: "巩固中", value: mastery.young, color: "bg-brand-400" },
    { key: "mature", label: "已掌握", value: mastery.mature, color: "bg-emerald-500" },
  ];

  return (
    <div>
      <div className="mb-6">
        <div className="text-[11px] font-medium uppercase tracking-[0.18em] text-brand-600">
          Insights
        </div>
        <h1 className="mt-1 text-2xl font-semibold tracking-tight text-zinc-900">
          数据与成就
        </h1>
        <p className="mt-1 text-sm text-zinc-500">
          看见积累，才更容易坚持。
        </p>
      </div>

      <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
        {metrics.map((metric) => (
          <div key={metric.label} className="rounded-2xl border border-zinc-200 bg-white p-5">
            <div className="text-xs text-zinc-500">{metric.label}</div>
            <div className="mt-1.5 text-2xl font-semibold tracking-tight text-zinc-900">
              {metric.value}
            </div>
            <div className="mt-1 text-[11px] text-zinc-400">{metric.hint}</div>
          </div>
        ))}
      </div>

      <div className="mt-4 rounded-2xl border border-zinc-200 bg-white p-5">
        <div className="flex items-center justify-between text-sm">
          <span className="font-medium text-zinc-900">今日目标</span>
          <span className="text-zinc-500">
            {stats.today_reviews} / {stats.daily_goal} 次
          </span>
        </div>
        <Progress
          value={stats.today_reviews}
          max={stats.daily_goal}
          className="mt-3"
        />
        <div className="mt-3 flex items-center justify-between text-xs text-zinc-500">
          <span>错题本 {stats.mistakes_count} 张</span>
          <Link to="/mistakes" className="text-brand-700 hover:underline">
            去巩固 →
          </Link>
        </div>
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <section className="rounded-2xl border border-zinc-200 bg-white p-5">
          <h2 className="text-sm font-semibold text-zinc-900">学习热力图</h2>
          <p className="mt-1 text-xs text-zinc-500">最近 16 周的复习记录</p>
          <div className="mt-4">
            <Heatmap data={stats.heatmap} />
          </div>
        </section>

        <section className="rounded-2xl border border-zinc-200 bg-white p-5">
          <h2 className="text-sm font-semibold text-zinc-900">掌握度分布</h2>
          <p className="mt-1 text-xs text-zinc-500">按 FSRS 稳定性划分</p>
          <div className="mt-5 flex h-3 overflow-hidden rounded-full bg-zinc-100">
            {masterySegments.map((segment) => (
              <div
                key={segment.key}
                className={segment.color}
                style={{ width: `${(segment.value / masteryTotal) * 100}%` }}
              />
            ))}
          </div>
          <div className="mt-4 grid grid-cols-2 gap-3">
            {masterySegments.map((segment) => (
              <div key={segment.key} className="flex items-center gap-2 text-xs text-zinc-600">
                <span className={`h-2.5 w-2.5 rounded-full ${segment.color}`} />
                {segment.label}
                <span className="ml-auto font-medium text-zinc-900">
                  {segment.value}
                </span>
              </div>
            ))}
          </div>
        </section>
      </div>

      <section className="mt-6 rounded-2xl border border-zinc-200 bg-white p-5">
        <h2 className="text-sm font-semibold text-zinc-900">近 30 天复习量</h2>
        <div className="mt-4 h-56">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={stats.daily} margin={{ left: 0, right: 12, top: 8, bottom: 4 }}>
              <CartesianGrid vertical={false} stroke="#f4f4f5" />
              <XAxis
                dataKey="date"
                tickFormatter={(value: string) => value.slice(5)}
                tick={{ fontSize: 11, fill: "#a1a1aa" }}
                axisLine={false}
                tickLine={false}
                interval={6}
              />
              <YAxis
                allowDecimals={false}
                tick={{ fontSize: 11, fill: "#a1a1aa" }}
                axisLine={false}
                tickLine={false}
                width={26}
              />
              <Tooltip contentStyle={tooltipStyle} />
              <Line
                type="monotone"
                dataKey="count"
                stroke="#7c3aed"
                strokeWidth={2}
                dot={{ r: 2, fill: "#7c3aed" }}
                activeDot={{ r: 4 }}
              />
            </LineChart>
          </ResponsiveContainer>
        </div>
      </section>

      <section className="mt-6">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-sm font-semibold text-zinc-900">成就</h2>
          <span className="text-xs text-zinc-500">
            已解锁 {unlockedCount} / {achievementsQuery.data?.length ?? 0}
          </span>
        </div>
        {achievementsQuery.isLoading && <Loading label="正在读取成就" />}
        <div className="grid gap-3 md:grid-cols-2">
          {achievementsQuery.data?.map((item) => (
            <AchievementCard key={item.code} item={item} />
          ))}
        </div>
      </section>
    </div>
  );
}

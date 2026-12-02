type IconName =
  | "today"
  | "decks"
  | "sparkles"
  | "chart"
  | "flame"
  | "bolt"
  | "star"
  | "trophy"
  | "gear"
  | "cards"
  | "check"
  | "plus"
  | "trash"
  | "back"
  | "clock"
  | "search"
  | "target";

const paths: Record<IconName, string> = {
  today: "M4 6h16M4 12h10M4 18h7",
  decks: "M4 5.5A1.5 1.5 0 015.5 4H10l2 2h6.5A1.5 1.5 0 0120 7.5V18a2 2 0 01-2 2H6a2 2 0 01-2-2V5.5z",
  sparkles: "M12 3l1.8 4.6L18.5 9.5l-4.7 1.9L12 16l-1.8-4.6L5.5 9.5l4.7-1.9L12 3zM18.5 15l.9 2.2 2.1.8-2.1.9-.9 2.1-.9-2.1-2.1-.9 2.1-.8.9-2.2z",
  chart: "M4 19V5M4 19h16M8 16v-5m4 5V8m4 8v-3",
  flame: "M12 3c3 4 5 6 5 9a5 5 0 01-10 0c0-3 2-5 5-9zM12 21a3 3 0 01-3-3c0-2 2-3 3-5 1 2 3 3 3 5a3 3 0 01-3 3z",
  bolt: "M13 2L5 14h5l-1 8 8-12h-5l1-8z",
  star: "M12 3.5l2.6 5.3 5.9.9-4.3 4.1 1 5.8-5.2-2.7-5.2 2.7 1-5.8L3.5 9.7l5.9-.9L12 3.5z",
  trophy: "M8 4h8v5a4 4 0 01-8 0V4zM6 5H4v2a3 3 0 003 3M18 5h2v2a3 3 0 01-3 3M12 13v4M8 21h8M9 17h6v4H9z",
  gear: "M12 9a3 3 0 100 6 3 3 0 000-6zM19.4 15a1.7 1.7 0 00.3 1.9l.1.1a2 2 0 11-2.8 2.8l-.1-.1a1.7 1.7 0 00-1.9-.3 1.7 1.7 0 00-1 1.5V21a2 2 0 11-4 0v-.1a1.7 1.7 0 00-1.1-1.5 1.7 1.7 0 00-1.9.3l-.1.1a2 2 0 11-2.8-2.8l.1-.1a1.7 1.7 0 00.3-1.9 1.7 1.7 0 00-1.5-1H3a2 2 0 110-4h.1a1.7 1.7 0 001.5-1.1 1.7 1.7 0 00-.3-1.9l-.1-.1a2 2 0 112.8-2.8l.1.1a1.7 1.7 0 001.9.3H9a1.7 1.7 0 001-1.5V3a2 2 0 114 0v.1a1.7 1.7 0 001 1.5 1.7 1.7 0 001.9-.3l.1-.1a2 2 0 112.8 2.8l-.1.1a1.7 1.7 0 00-.3 1.9V9a1.7 1.7 0 001.5 1H21a2 2 0 110 4h-.1a1.7 1.7 0 00-1.5 1z",
  cards: "M7 8h10a2 2 0 012 2v9a2 2 0 01-2 2H7a2 2 0 01-2-2v-9a2 2 0 012-2zM8 4h9a2 2 0 012 2v1",
  check: "M5 13l4 4L19 7",
  plus: "M12 5v14M5 12h14",
  trash: "M4 7h16M9 7V5h6v2M7 7l1 13h8l1-13",
  back: "M15 18l-6-6 6-6",
  clock: "M12 7v5l3 2M21 12a9 9 0 11-18 0 9 9 0 0118 0z",
  search: "M11 18a7 7 0 100-14 7 7 0 000 14zM20 20l-3.5-3.5",
  target: "M12 21a9 9 0 100-18 9 9 0 000 18zM12 16a4 4 0 100-8 4 4 0 000 8zM12 13a1 1 0 100-2 1 1 0 000 2z",
};

export default function Icon({
  name,
  size = 18,
  className = "",
}: {
  name: IconName | string;
  size?: number;
  className?: string;
}) {
  const path = paths[name as IconName] ?? paths.sparkles;
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
    >
      <path d={path} />
    </svg>
  );
}

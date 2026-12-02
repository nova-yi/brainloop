export function formatInterval(days: number): string {
  if (days < 1) {
    const minutes = Math.max(1, Math.round(days * 24 * 60));
    return `${minutes} 分钟`;
  }
  if (days < 30) {
    return `${Math.round(days)} 天`;
  }
  if (days < 365) {
    return `${(days / 30).toFixed(1)} 个月`;
  }
  return `${(days / 365).toFixed(1)} 年`;
}

export function formatDate(iso: string): string {
  return new Date(iso).toLocaleDateString("zh-CN", {
    month: "short",
    day: "numeric",
  });
}

export function formatFullDate(iso: string): string {
  return new Date(iso).toLocaleDateString("zh-CN", {
    year: "numeric",
    month: "long",
    day: "numeric",
  });
}

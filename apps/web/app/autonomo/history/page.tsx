"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { apiFetch } from "../../lib/api";

type Finding = {
  code: string;
  title: string;
  detail: string;
  severity: "info" | "low" | "medium" | "high";
  legal_ref?: string | null;
};

type AssessmentOut = {
  id: number;
  created_at: string;
  industry: string;
  province?: string | null;
  revenue_range: string;
  employees: number;
  has_pos: boolean;
  risk_score: number;
  risk_level: "green" | "yellow" | "orange" | "red";
  findings: Finding[];
};

function badge(level: string) {
  const map: Record<string, { bg: string; fg: string; border: string; label: string; icon: string }> = {
    green: { bg: "#064e3b", fg: "#6ee7b7", border: "#047857", label: "低風險", icon: "🟢" },
    yellow: { bg: "#78350f", fg: "#fcd34d", border: "#92400e", label: "中風險", icon: "🟡" },
    orange: { bg: "#7c2d12", fg: "#fb923c", border: "#9a3412", label: "高風險", icon: "🟠" },
    red: { bg: "#7f1d1d", fg: "#f87171", border: "#991b1b", label: "極高風險", icon: "🔴" },
  };
  return map[level] || { bg: "#222", fg: "#eee", border: "#333", label: level, icon: "⚪" };
}

function severityBadge(severity: string) {
  const map: Record<string, { bg: string; fg: string; label: string }> = {
    info: { bg: "#1e3a8a", fg: "#93c5fd", label: "資訊" },
    low: { bg: "#065f46", fg: "#6ee7b7", label: "低" },
    medium: { bg: "#92400e", fg: "#fcd34d", label: "中" },
    high: { bg: "#991b1b", fg: "#f87171", label: "高" },
  };
  return map[severity] || { bg: "#374151", fg: "#d1d5db", label: severity };
}

// 计算趋势文本
function getTrendText(current: AssessmentOut, previous: AssessmentOut | null): string {
  if (!previous) return "首次評估";
  
  const scoreDelta = current.risk_score - previous.risk_score;
  const reasons: string[] = [];
  
  // 检查收入区间变化
  if (current.revenue_range !== previous.revenue_range) {
    reasons.push(`收入區間變化（${previous.revenue_range} → ${current.revenue_range}）`);
  }
  
  // 检查员工数变化
  if (current.employees !== previous.employees) {
    reasons.push(`員工數變化（${previous.employees} → ${current.employees}）`);
  }
  
  // 检查 POS 变化
  if (current.has_pos !== previous.has_pos) {
    reasons.push(`POS狀態變化（${previous.has_pos ? "有" : "無"} → ${current.has_pos ? "有" : "無"}）`);
  }
  
  // 检查行业变化
  if (current.industry !== previous.industry) {
    reasons.push(`行業變化（${previous.industry} → ${current.industry}）`);
  }
  
  const reasonText = reasons.length > 0 ? `（${reasons.join("、")}）` : "";
  
  if (scoreDelta > 0) {
    return `相比上次，本次風險 +${scoreDelta}${reasonText}`;
  } else if (scoreDelta < 0) {
    return `相比上次，本次風險 ${scoreDelta}${reasonText}`;
  } else {
    return `相比上次，風險分數無變化${reasonText}`;
  }
}

export default function HistoryPage() {
  const [items, setItems] = useState<AssessmentOut[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;

    async function run() {
      setLoading(true);
      setError(null);
      try {
        // 使用 compliance API，apiFetch 会自动添加 X-User-Id header
        const data = await apiFetch<AssessmentOut[]>("/api/v1/compliance/assessments");
        // 後端最好已按 created_at desc 排序；這裡也保險排序一次
        const sorted = [...data].sort((a, b) => (a.created_at < b.created_at ? 1 : -1));
        if (!cancelled) setItems(sorted);
      } catch (e: any) {
        if (!cancelled) setError(e?.message || "Failed to load history");
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    run();
    return () => {
      cancelled = true;
    };
  }, []);

  // 计算每个记录与上一个记录的变化
  const itemsWithDelta = useMemo(() => {
    return items.map((item, index) => {
      const previous = index < items.length - 1 ? items[index + 1] : null;
      const scoreDelta = previous ? item.risk_score - previous.risk_score : null;
      const trendText = getTrendText(item, previous);
      return { ...item, scoreDelta, trendText, previous };
    });
  }, [items]);

  return (
    <main style={{ maxWidth: 900, margin: "0 auto", padding: "32px 16px" }}>
      <h1 style={{ fontSize: 28, fontWeight: 700, marginBottom: 8 }}>我的風險歷史</h1>
      <p style={{ opacity: 0.8, marginTop: 0 }}>
        Demo：同一個瀏覽器會保存匿名 ID，所以你能看到「上次 vs 這次」的變化。
      </p>

      <div style={{ marginTop: 12 }}>
        <Link href="/autonomo" style={{ textDecoration: "underline" }}>
          ← 返回體檢
        </Link>
      </div>

      {loading && <p style={{ marginTop: 16, opacity: 0.85 }}>載入中...</p>}

      {error && (
        <p style={{ marginTop: 16, color: "#ff6b6b" }}>
          載入失敗：{error}
        </p>
      )}

      {!loading && !error && items.length === 0 && (
        <p style={{ marginTop: 16, opacity: 0.85 }}>
          你還沒有任何體檢記錄。回到「體檢」頁送出一次，就會出現在這裡。
        </p>
      )}

      {!loading && !error && items.length > 0 && (
        <>
          {/* 免责声明 */}
          <section style={{ 
            marginTop: 18, 
            padding: "12px 16px", 
            border: "1px solid #444", 
            borderRadius: 8,
            background: "rgba(251, 191, 36, 0.1)",
            borderColor: "rgba(251, 191, 36, 0.3)"
          }}>
            <p style={{ 
              fontSize: 12, 
              opacity: 0.85, 
              margin: 0,
              color: "#fbbf24"
            }}>
              ⚠️ <strong>免責聲明</strong>：本工具僅用於風險提示與合規意識提升，不構成法律意見或專業稅務建議。具體合規事項請諮詢專業顧問。
            </p>
          </section>

          <section style={{ marginTop: 24 }}>
            <h2 style={{ fontSize: 20, fontWeight: 600, marginBottom: 16 }}>風險評估歷史</h2>

            <div style={{ display: "grid", gap: 16 }}>
              {itemsWithDelta.map((item, index) => {
                const b = badge(item.risk_level);
                const isLatest = index === 0;
                
                return (
                  <div
                    key={item.id}
                    style={{
                      border: isLatest ? `2px solid ${b.border}` : "1px solid #333",
                      borderRadius: 12,
                      padding: 20,
                      background: isLatest ? "rgba(255, 255, 255, 0.02)" : "#0b0b0b",
                      position: "relative",
                    }}
                  >
                    {/* 最新标记 */}
                    {isLatest && (
                      <div style={{
                        position: "absolute",
                        top: 12,
                        right: 12,
                        padding: "4px 8px",
                        background: b.bg,
                        color: b.fg,
                        borderRadius: 4,
                        fontSize: 11,
                        fontWeight: 600,
                      }}>
                        最新
                      </div>
                    )}

                    {/* 头部：时间和风险等级 */}
                    <div style={{ display: "flex", gap: 12, alignItems: "center", flexWrap: "wrap", marginBottom: 16 }}>
                      <span
                        style={{
                          padding: "6px 14px",
                          borderRadius: 999,
                          background: b.bg,
                          color: b.fg,
                          border: `1px solid ${b.border}`,
                          fontSize: 13,
                          fontWeight: 700,
                          display: "flex",
                          alignItems: "center",
                          gap: 6,
                        }}
                      >
                        <span>{b.icon}</span>
                        <span>{b.label}</span>
                      </span>
                      <span style={{ opacity: 0.75, fontSize: 13 }}>
                        {new Date(item.created_at).toLocaleString("zh-TW", {
                          year: "numeric",
                          month: "2-digit",
                          day: "2-digit",
                          hour: "2-digit",
                          minute: "2-digit",
                        })}
                      </span>
                    </div>

                    {/* 风险分数和变化 */}
                    <div style={{ 
                      display: "flex", 
                      gap: 16, 
                      alignItems: "baseline",
                      marginBottom: 12,
                    }}>
                      <div style={{ display: "flex", gap: 8, alignItems: "baseline" }}>
                        <div style={{ fontSize: 14, opacity: 0.85 }}>風險分數</div>
                        <div style={{ 
                          fontSize: 32, 
                          fontWeight: 800,
                          color: b.fg,
                        }}>
                          {item.risk_score}
                        </div>
                        <span style={{ fontSize: 12, opacity: 0.6 }}>/ 100</span>
                      </div>

                      {/* 分数变化 */}
                      {item.scoreDelta !== null && (
                        <div style={{
                          padding: "4px 10px",
                          borderRadius: 6,
                          background: item.scoreDelta > 0 
                            ? "rgba(239, 68, 68, 0.2)" 
                            : item.scoreDelta < 0
                            ? "rgba(34, 197, 94, 0.2)"
                            : "rgba(156, 163, 175, 0.2)",
                          color: item.scoreDelta > 0
                            ? "#f87171"
                            : item.scoreDelta < 0
                            ? "#4ade80"
                            : "#9ca3af",
                          fontSize: 14,
                          fontWeight: 600,
                          display: "flex",
                          alignItems: "center",
                          gap: 4,
                        }}>
                          {item.scoreDelta > 0 ? "↑" : item.scoreDelta < 0 ? "↓" : "→"}
                          {item.scoreDelta > 0 ? `+${item.scoreDelta}` : item.scoreDelta < 0 ? `${item.scoreDelta}` : "0"}
                        </div>
                      )}
                    </div>

                    {/* 趋势文本 */}
                    {item.trendText && (
                      <div style={{
                        padding: "10px 12px",
                        background: "rgba(59, 130, 246, 0.1)",
                        border: "1px solid rgba(59, 130, 246, 0.2)",
                        borderRadius: 8,
                        marginBottom: 16,
                        fontSize: 13,
                        lineHeight: 1.6,
                        color: "#93c5fd",
                      }}>
                        {item.trendText}
                      </div>
                    )}

                    {/* 基本信息 */}
                    <div style={{ 
                      display: "grid", 
                      gridTemplateColumns: "repeat(auto-fit, minmax(140px, 1fr))",
                      gap: 12,
                      marginBottom: 16,
                      padding: "12px",
                      background: "rgba(255, 255, 255, 0.03)",
                      borderRadius: 8,
                    }}>
                      <div>
                        <div style={{ fontSize: 11, opacity: 0.6, marginBottom: 4 }}>行業</div>
                        <div style={{ fontSize: 13, fontWeight: 600 }}>{item.industry}</div>
                      </div>
                      <div>
                        <div style={{ fontSize: 11, opacity: 0.6, marginBottom: 4 }}>收入區間</div>
                        <div style={{ fontSize: 13, fontWeight: 600 }}>{item.revenue_range}</div>
                      </div>
                      <div>
                        <div style={{ fontSize: 11, opacity: 0.6, marginBottom: 4 }}>員工數</div>
                        <div style={{ fontSize: 13, fontWeight: 600 }}>{item.employees}</div>
                      </div>
                      <div>
                        <div style={{ fontSize: 11, opacity: 0.6, marginBottom: 4 }}>POS</div>
                        <div style={{ fontSize: 13, fontWeight: 600 }}>{item.has_pos ? "有" : "無"}</div>
                      </div>
                    </div>

                    {/* Findings */}
                    {!!item.findings?.length && (
                      <div style={{ marginTop: 16 }}>
                        <div style={{ 
                          fontSize: 14, 
                          fontWeight: 700, 
                          marginBottom: 12,
                          color: b.fg,
                        }}>
                          風險發現 ({item.findings.length})
                        </div>
                        <div style={{ display: "grid", gap: 10 }}>
                          {item.findings.map((f, idx) => {
                            const sev = severityBadge(f.severity);
                            return (
                              <div
                                key={f.code || idx}
                                style={{
                                  padding: "12px",
                                  background: "rgba(255, 255, 255, 0.03)",
                                  border: "1px solid rgba(255, 255, 255, 0.1)",
                                  borderRadius: 8,
                                  borderLeft: `3px solid ${sev.bg}`,
                                }}
                              >
                                <div style={{ display: "flex", gap: 8, alignItems: "flex-start", marginBottom: 6 }}>
                                  <span
                                    style={{
                                      padding: "2px 8px",
                                      borderRadius: 4,
                                      background: sev.bg,
                                      color: sev.fg,
                                      fontSize: 11,
                                      fontWeight: 600,
                                    }}
                                  >
                                    {sev.label}
                                  </span>
                                  <span style={{
                                    fontSize: 11,
                                    opacity: 0.6,
                                    fontFamily: "monospace",
                                  }}>
                                    {f.code}
                                  </span>
                                  {f.legal_ref && (
                                    <span style={{
                                      fontSize: 11,
                                      opacity: 0.5,
                                      fontStyle: "italic",
                                    }}>
                                      {f.legal_ref}
                                    </span>
                                  )}
                                </div>
                                <div style={{ fontSize: 13, fontWeight: 600, marginBottom: 4 }}>
                                  {f.title}
                                </div>
                                <div style={{ fontSize: 13, opacity: 0.85, lineHeight: 1.6 }}>
                                  {f.detail}
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </section>
        </>
      )}
    </main>
  );
}

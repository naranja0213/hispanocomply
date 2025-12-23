"use client";

import { useMemo, useState } from "react";
import { apiFetch } from "../lib/api";

type Finding = {
  code: string;
  title: string;
  detail: string;
  severity: "info" | "low" | "medium" | "high";
  legal_ref?: string | null;
};

type AssessmentOut = {
  id: number;
  user_id: string;
  industry: string;
  province?: string | null;
  revenue_range: string;
  employees: number;
  has_pos: boolean;
  risk_score: number;
  risk_level: "green" | "yellow" | "orange" | "red";
  findings: Finding[];
  created_at: string;
};

const industries = [
  { value: "bazar", label: "百元店 / Bazar" },
  { value: "restaurant", label: "餐厅 / Restaurante" },
  { value: "supermarket", label: "超市 / Supermercado" },
  { value: "beauty", label: "美甲美容 / Belleza" },
  { value: "takeaway", label: "外卖店 / Takeaway" },
  { value: "delivery", label: "配送 / Delivery" },
  { value: "consulting", label: "咨询 / Consulting" },
  { value: "it", label: "IT / 软件服务" },
  { value: "education", label: "教育培训" },
  { value: "other", label: "其他" },
];

const revenueRanges = [
  { value: "0-1000", label: "€0 - €1,000 / 月" },
  { value: "1000-3000", label: "€1,000 - €3,000 / 月" },
  { value: "3000-7000", label: "€3,000 - €7,000 / 月" },
  { value: "7000+", label: "€7,000+ / 月" },
];

function badge(level: string) {
  switch (level) {
    case "green":
      return "🟢 低";
    case "yellow":
      return "🟡 中";
    case "orange":
      return "🟠 高";
    case "red":
      return "🔴 极高";
    default:
      return level;
  }
}

export default function AutonomoPage() {
  const [industry, setIndustry] = useState("bazar");
  const [province, setProvince] = useState("Barcelona");
  const [revenueRange, setRevenueRange] = useState("1000-3000");
  const [employees, setEmployees] = useState(0);
  const [hasPos, setHasPos] = useState(false);

  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<AssessmentOut | null>(null);
  const [error, setError] = useState<string | null>(null);

  const canSubmit = useMemo(() => industry && revenueRange, [industry, revenueRange]);

  async function onSubmit() {
    setLoading(true);
    setError(null);
    setResult(null);
    try {
      const data = await apiFetch<AssessmentOut>("/api/v1/compliance/assess", {
        method: "POST",
        body: JSON.stringify({
          industry,
          province,
          revenue_range: revenueRange,
          employees,
          has_pos: hasPos,
        }),
      });
      setResult(data);
    } catch (e: any) {
      setError(e?.message || "Unknown error");
    } finally {
      setLoading(false);
    }
  }

  return (
    <main style={{ maxWidth: 900, margin: "0 auto", padding: "32px 16px" }}>
      <h1 style={{ fontSize: 28, fontWeight: 700 }}>Autónomo 合规风险体检（Demo）</h1>
      <p style={{ opacity: 0.8, marginTop: 8 }}>
        填表 → 立即出结果 → 自动保存历史（匿名 ID）
      </p>

      <section style={{ marginTop: 24, padding: 16, border: "1px solid #333", borderRadius: 12 }}>
        <h2 style={{ fontSize: 18, fontWeight: 600 }}>1) 你的情况</h2>

        <div style={{ display: "grid", gap: 12, gridTemplateColumns: "1fr 1fr", marginTop: 12 }}>
          <label style={{ display: "grid", gap: 6 }}>
            <span>行业</span>
            <select value={industry} onChange={(e) => setIndustry(e.target.value)}>
              {industries.map((x) => (
                <option key={x.value} value={x.value}>
                  {x.label}
                </option>
              ))}
            </select>
          </label>

          <label style={{ display: "grid", gap: 6 }}>
            <span>省份（可选）</span>
            <input value={province} onChange={(e) => setProvince(e.target.value)} placeholder="Barcelona / Madrid..." />
          </label>

          <label style={{ display: "grid", gap: 6 }}>
            <span>月收入区间</span>
            <select value={revenueRange} onChange={(e) => setRevenueRange(e.target.value)}>
              {revenueRanges.map((x) => (
                <option key={x.value} value={x.value}>
                  {x.label}
                </option>
              ))}
            </select>
          </label>

          <label style={{ display: "grid", gap: 6 }}>
            <span>雇员人数</span>
            <input
              type="number"
              min={0}
              value={employees}
              onChange={(e) => setEmployees(parseInt(e.target.value || "0", 10))}
            />
          </label>

          <label style={{ display: "flex", gap: 10, alignItems: "center" }}>
            <input type="checkbox" checked={hasPos} onChange={(e) => setHasPos(e.target.checked)} />
            <span>我有 POS/刷卡机（电子留痕）</span>
          </label>
        </div>

        <div style={{ marginTop: 16, display: "flex", gap: 10 }}>
          <button
            onClick={onSubmit}
            disabled={!canSubmit || loading}
            style={{
              padding: "10px 14px",
              borderRadius: 10,
              border: "1px solid #555",
              cursor: loading ? "not-allowed" : "pointer",
            }}
          >
            {loading ? "计算中..." : "生成风险报告"}
          </button>

          <a href="/autonomo/history" style={{ alignSelf: "center", opacity: 0.9 }}>
            查看我的历史 →
          </a>
        </div>

        {error && <p style={{ marginTop: 12, color: "#ff6b6b" }}>{error}</p>}
      </section>

      {result && (
        <section style={{ marginTop: 24, padding: 16, border: "1px solid #333", borderRadius: 12 }}>
          <h2 style={{ fontSize: 18, fontWeight: 600 }}>2) 结果</h2>

          <div style={{ display: "flex", gap: 16, alignItems: "center", marginTop: 10 }}>
            <div style={{ fontSize: 22, fontWeight: 700 }}>
              风险等级：{badge(result.risk_level)}
            </div>
            <div style={{ opacity: 0.85 }}>评分：{result.risk_score} / 100</div>
            <div style={{ opacity: 0.65 }}>
              保存时间：{new Date(result.created_at).toLocaleString()}
            </div>
          </div>

          <h3 style={{ marginTop: 14, fontSize: 16, fontWeight: 600 }}>原因（v1）</h3>
          <ul style={{ marginTop: 8, lineHeight: 1.6 }}>
            {result.findings.map((f) => (
              <li key={f.code}>
                <b>{f.title}</b>：{f.detail}
              </li>
            ))}
          </ul>

          <p style={{ marginTop: 10, opacity: 0.7 }}>
            下一步：我们会在“历史”里对比你每次体检的变化（risk score 上升/下降）。
          </p>
        </section>
      )}
    </main>
  );
}

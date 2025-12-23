"use client";
import { useState } from "react";

export default function Considering() {
  const [monthly, setMonthly] = useState(0);
  const [months, setMonths] = useState(1);
  const [risk, setRisk] = useState(1);
  const [result, setResult] = useState<any>(null);

  async function submit(e:any){
    e.preventDefault();
    const res = await fetch("http://localhost:8000/api/v1/decision/should-register", {
      method: "POST",
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ monthly_income: Number(monthly), income_repeatable_months: Number(months), business_risk: Number(risk) })
    });
    const js = await res.json();
    setResult(js);
  }

  return (
    <div className="p-8">
      <h1 className="text-2xl font-bold mb-4">我還沒註冊，正在考慮</h1>
      <form onSubmit={submit} className="space-y-3 max-w-md">
        <div>
          <label className="block">每月收入（€）</label>
          <input value={monthly} onChange={(e)=>setMonthly(Number(e.target.value))} className="border p-2 w-full" type="number"/>
        </div>
        <div>
          <label className="block">持續月份</label>
          <input value={months} onChange={(e)=>setMonths(Number(e.target.value))} className="border p-2 w-full" type="number"/>
        </div>
        <div>
          <label className="block">業務風險 1-5</label>
          <input value={risk} onChange={(e)=>setRisk(Number(e.target.value))} className="border p-2 w-full" type="number" min={1} max={5}/>
        </div>
        <button className="px-4 py-2 bg-blue-600 text-white rounded">評估是否該註冊</button>
      </form>

      {result && (
        <div className="mt-6 p-4 border rounded">
          <h3 className="font-semibold">建議：{result.recommendation}</h3>
          <p>{result.reason}</p>
          <pre className="text-xs">score: {String(result.score)}</pre>
        </div>
      )}
    </div>
  );
}

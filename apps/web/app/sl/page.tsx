"use client";
import { useState } from "react";

export default function SL() {
  const [annual, setAnnual] = useState(0);
  const [risk, setRisk] = useState(1);
  const [customer, setCustomer] = useState("B2C");
  const [growth, setGrowth] = useState(false);
  const [result, setResult] = useState<any>(null);

  async function submit(e:any){
    e.preventDefault();
    const res = await fetch("http://localhost:8000/api/v1/decision/autonomo-vs-sl", {
      method: "POST",
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ annual_income: Number(annual), business_risk: Number(risk), customer_type: customer, growth_plan: growth })
    });
    const js = await res.json();
    setResult(js);
  }

  return (
    <div className="p-8">
      <h1 className="text-2xl font-bold mb-4">我在考慮成立 SL</h1>
      <form onSubmit={submit} className="space-y-3 max-w-md">
        <div>
          <label className="block">年收入（€）</label>
          <input value={annual} onChange={(e)=>setAnnual(Number(e.target.value))} className="border p-2 w-full" type="number"/>
        </div>
        <div>
          <label className="block">業務風險 (1-5)</label>
          <input value={risk} onChange={(e)=>setRisk(Number(e.target.value))} className="border p-2 w-full" type="number" min={1} max={5}/>
        </div>
        <div>
          <label className="block">客戶類型</label>
          <select value={customer} onChange={(e)=>setCustomer(e.target.value)} className="border p-2 w-full">
            <option value="B2C">B2C</option>
            <option value="B2B">B2B</option>
          </select>
        </div>
        <div>
          <label className="inline-flex items-center gap-2">
            <input type="checkbox" checked={growth} onChange={(e)=>setGrowth(e.target.checked)} /> 有成長計劃
          </label>
        </div>
        <button className="px-4 py-2 bg-orange-600 text-white rounded">判斷是否該考慮 SL</button>
      </form>

      {result && (
        <div className="mt-6 p-4 border rounded">
          <h3 className="font-semibold">建議：{result.recommendation}</h3>
          <p>{result.reason}</p>
        </div>
      )}
    </div>
  );
}

/* eslint-disable react/no-unknown-property */
"use client"

/*
  Expense Tracker - Single File (App.js)
  External packages used:
    - react (core)
    - recharts (charts)
    - xlsx (Excel export)

  If you need to install packages:
    npm install recharts xlsx
*/

import { useEffect, useMemo, useState } from "react"
import { ResponsiveContainer, BarChart, Bar, CartesianGrid, XAxis, YAxis, Tooltip, Legend } from "recharts"
import * as XLSX from "xlsx"

const EXPENSE_CATEGORIES = [
  "Food",
  "Travel",
  "Bills",
  "Shopping",
  "Entertainment",
  "Health",
  "Utilities",
  "Education",
  "Other",
]
const INCOME_CATEGORIES = ["Salary", "Bonus", "Investment", "Gift", "Other"]

const initialForm = {
  title: "",
  amount: "",
  type: "expense", // 'expense' | 'income'
  category: "Food",
  date: new Date().toISOString().slice(0, 10), // yyyy-mm-dd
}

function formatCurrency(value) {
  try {
    return new Intl.NumberFormat("en-IN", {
      style: "currency",
      currency: "INR",
      maximumFractionDigits: 2,
    }).format(value || 0)
  } catch {
    return `₹${Number(value || 0).toFixed(2)}`
  }
}

function monthKey(dateStr) {
  const d = new Date(dateStr)
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`
}

function monthLabel(key) {
  const [y, m] = key.split("-")
  const date = new Date(Number(y), Number(m) - 1, 1)
  return date.toLocaleString(undefined, { month: "short" })
}

export default function App() {
  // This prevents the "first effect writes [] and wipes data" issue on mount/refresh.
  const [expenses, setExpenses] = useState(() => {
    try {
      const raw = typeof window !== "undefined" ? window.localStorage.getItem("expenses") : null
      if (!raw) return []
      const parsed = JSON.parse(raw)
      return Array.isArray(parsed) ? parsed : []
    } catch {
      return []
    }
  })

  const [form, setForm] = useState(initialForm)
  const [editingId, setEditingId] = useState(null)
  const [filters, setFilters] = useState({
    category: "All",
    from: "",
    to: "",
    search: "",
  })
  const [chartYear, setChartYear] = useState(new Date().getFullYear())

  useEffect(() => {
    try {
      window.localStorage.setItem("expenses", JSON.stringify(expenses))
    } catch {}
  }, [expenses])

  // Derived: filtered list
  const filteredExpenses = useMemo(() => {
    return expenses
      .filter((e) => {
        if (filters.category !== "All" && e.category !== filters.category) return false
        if (filters.from && e.date < filters.from) return false
        if (filters.to && e.date > filters.to) return false
        if (filters.search) {
          const q = filters.search.toLowerCase()
          if (!e.title.toLowerCase().includes(q) && !e.category.toLowerCase().includes(q)) {
            return false
          }
        }
        return true
      })
      .sort((a, b) => b.date.localeCompare(a.date))
  }, [expenses, filters])

  // Totals
  const { totalIncome, totalExpense, balance } = useMemo(() => {
    const income = filteredExpenses.filter((e) => e.type === "income").reduce((s, e) => s + Number(e.amount || 0), 0)
    const expense = filteredExpenses.filter((e) => e.type === "expense").reduce((s, e) => s + Number(e.amount || 0), 0)
    return { totalIncome: income, totalExpense: expense, balance: income - expense }
  }, [filteredExpenses])

  // Chart data - aggregated by month for selected year
  const chartData = useMemo(() => {
    const agg = new Map()
    for (let i = 1; i <= 12; i++) {
      const key = `${chartYear}-${String(i).padStart(2, "0")}`
      agg.set(key, { key, income: 0, expense: 0 })
    }
    expenses.forEach((e) => {
      const d = new Date(e.date)
      if (d.getFullYear() !== chartYear) return
      const key = monthKey(e.date)
      const entry = agg.get(key)
      if (!entry) return
      if (e.type === "income") entry.income += Number(e.amount || 0)
      if (e.type === "expense") entry.expense += Number(e.amount || 0)
    })
    return Array.from(agg.values()).map((v) => ({
      month: monthLabel(v.key),
      Income: Number(v.income.toFixed(2)),
      Expenses: Number(v.expense.toFixed(2)),
    }))
  }, [expenses, chartYear])

  // Handlers
  function onFormChange(e) {
    const { name, value } = e.target
    setForm((f) => ({
      ...f,
      [name]: name === "amount" ? value.replace(/[^\d.]/g, "") : value,
    }))
  }

  function onTypeChange(type) {
    setForm((f) => ({
      ...f,
      type,
      category: type === "income" ? INCOME_CATEGORIES[0] : EXPENSE_CATEGORIES[0],
    }))
  }

  function resetForm() {
    setForm(initialForm)
    setEditingId(null)
  }

  function validateForm() {
    if (!form.title.trim()) return "Please enter a title."
    const amt = Number(form.amount)
    if (!amt || amt <= 0) return "Please enter a valid amount greater than 0."
    if (!form.date) return "Please pick a date."
    if (!form.category) return "Please select a category."
    return null
  }

  function addOrUpdateExpense(e) {
    e.preventDefault()
    const error = validateForm()
    if (error) {
      alert(error)
      return
    }
    const payload = {
      id: editingId || `${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
      title: form.title.trim(),
      amount: Number(Number(form.amount).toFixed(2)),
      type: form.type,
      category: form.category,
      date: form.date,
    }
    setExpenses((prev) => {
      const exists = prev.some((x) => x.id === payload.id)
      if (exists) {
        return prev.map((x) => (x.id === payload.id ? payload : x))
      }
      return [payload, ...prev]
    })
    resetForm()
  }

  function onEdit(exp) {
    setEditingId(exp.id)
    setForm({
      title: exp.title,
      amount: String(exp.amount),
      type: exp.type,
      category: exp.category,
      date: exp.date,
    })
    window.scrollTo({ top: 0, behavior: "smooth" })
  }

  function onDelete(id) {
    if (window.confirm("Delete this entry?")) {
      setExpenses((prev) => prev.filter((e) => e.id !== id))
    }
  }

  function onEraseAllData() {
    if (
      window.confirm(
        "Are you sure you want to ERASE ALL TRANSACTION DATA? This action is permanent and cannot be undone.",
      )
    ) {
      setExpenses([])
      try {
        window.localStorage.removeItem("expenses")
      } catch {}
      setFilters({ category: "All", from: "", to: "", search: "" })
      resetForm()
      alert("All expense data has been successfully erased.")
    }
  }

  function exportCSV() {
    const rows = [
      ["Title", "Amount", "Type", "Category", "Date"],
      ...filteredExpenses.map((e) => [e.title, e.amount, e.type, e.category, e.date]),
    ]
    const csvContent = rows
      .map((r) =>
        r
          .map((cell) => {
            const s = String(cell ?? "")
            if (s.includes(",") || s.includes('"') || s.includes("\n")) {
              return `"${s.replace(/"/g, '""')}"`
            }
            return s
          })
          .join(","),
      )
      .join("\n")

    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" })
    const url = URL.createObjectURL(blob)
    const link = document.createElement("a")
    link.href = url
    link.download = `expenses_${new Date().toISOString().slice(0, 10)}.csv`
    document.body.appendChild(link)
    link.click()
    document.body.removeChild(link)
    URL.revokeObjectURL(url)
  }

  function exportExcel() {
    const data = filteredExpenses.map((e) => ({
      Title: e.title,
      Amount: e.amount,
      Type: e.type,
      Category: e.category,
      Date: e.date,
    }))
    const ws = XLSX.utils.json_to_sheet(data)
    const wb = XLSX.utils.book_new()
    XLSX.utils.book_append_sheet(wb, ws, "Expenses")
    XLSX.writeFile(wb, `expenses_${new Date().toISOString().slice(0, 10)}.xlsx`)
  }

  const yearsInData = useMemo(() => {
    const set = new Set(expenses.map((e) => new Date(e.date).getFullYear()))
    const arr = Array.from(set).sort((a, b) => a - b)
    if (arr.length === 0) return [new Date().getFullYear()]
    return arr
  }, [expenses])

  return (
    <div className="et-app">
      {/* Styles: Included for completeness, ensure they are in your file */}
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Inter:wght@400;600;700;800&display=swap');

        :root {
          /* Color Variables - Light Theme */
          --et-bg: #f8f9fa; /* Lighter background */
          --et-surface: #ffffff; /* White card background */
          --et-surface-2: #e9ecef; /* Slightly darker input/switch background */
          --et-border: #dee2e6; /* Light grey border */
          --et-text: #212529; /* Darker text */
          --et-muted: #6c757d; /* Muted grey text */
          --et-primary: #007bff; /* Blue primary color */
          --et-primary-600: #0056b3;
          --et-green: #28a745; /* Green for income */
          --et-red: #dc3545; /* Red for expense */
          --et-red-600: #c82333; /* Darker red for active state */
          --et-yellow: #ffc107; /* Yellow/Orange for balance */

          /* UI Variables */
          --et-card-glow: 0 6px 20px rgba(0, 0, 0, 0.08); /* Enhanced shadow */
          --et-radius: 14px;
          --et-font-family: 'Inter', sans-serif;
        }

        /* Global Reset & Typography */
        * { box-sizing: border-box; }
        html, body, #root { height: 100%; }
        body { 
          margin: 0; 
          background: var(--et-bg); 
          color: var(--et-text); 
          font-family: var(--et-font-family);
          line-height: 1.5;
        }
        .et-app { max-width: 1100px; margin: 0 auto; padding: 32px 20px 50px; }
        
        /* Headings */
        .et-title { font-size: 28px; font-weight: 800; color: var(--et-primary); margin: 0; }
        .et-section h3 { margin: 0 0 16px; font-size: 18px; font-weight: 700; border-bottom: 1px solid var(--et-border); padding-bottom: 10px; }
        
        /* Layout */
        .et-header { display: flex; align-items: center; justify-content: space-between; gap: 16px; margin-bottom: 30px; }
        .et-actions { display: flex; gap: 10px; }

        /* Card Style */
        .et-card {
          background: var(--et-surface);
          border: 1px solid var(--et-border);
          box-shadow: var(--et-card-glow);
          border-radius: var(--et-radius);
          transition: box-shadow 0.2s ease;
        }

        .et-grid { display: grid; gap: 20px; }
        @media (min-width: 900px) { .et-grid-3 { grid-template-columns: repeat(3, 1fr); } }
        @media (min-width: 900px) { .et-grid-2 { grid-template-columns: 1.3fr 1fr; } } 

        /* Summary Boxes */
        .et-summary { padding: 20px; }
        .et-summary h4 { margin: 0 0 8px; font-size: 14px; font-weight: 600; color: var(--et-muted); letter-spacing: 0.5px; text-transform: uppercase; }
        .et-summary .val { font-size: 26px; font-weight: 800; letter-spacing: 0.5px; }
        .et-income { color: var(--et-green); }
        .et-expense { color: var(--et-red); }
        .et-balance { color: var(--et-primary); } 

        .et-section { padding: 20px; }

        .et-row { display: flex; flex-wrap: wrap; gap: 16px; margin-bottom: 16px; }
        .et-row > * { flex: 1; min-width: 180px; }

        /* Form Elements */
        .et-input, .et-select, .et-date {
          width: 100%; padding: 12px 14px; border-radius: 10px;
          border: 1px solid var(--et-border); background: var(--et-surface-2); color: var(--et-text);
          outline: none; transition: border-color 0.2s ease, box-shadow 0.2s ease;
          font-size: 16px; 
        }
        .et-input:focus, .et-select:focus, .et-date:focus {
          border-color: var(--et-primary); box-shadow: 0 0 0 4px rgba(0, 123, 255, 0.2);
          background: var(--et-surface); 
        }
        .et-label { display: block; font-size: 13px; font-weight: 600; color: var(--et-muted); margin-bottom: 8px; }

        /* Buttons */
        .et-button {
          padding: 12px 20px; border-radius: 10px; border: 1px solid transparent; cursor: pointer;
          background: var(--et-primary); color: white; font-weight: 600; font-size: 15px;
          transition: transform .08s ease, background .15s ease, opacity .15s ease;
        }
        .et-button:hover { background: var(--et-primary-600); opacity: 0.95; }
        .et-button:active { transform: translateY(1px); }
        .et-button.ghost { background: transparent; border-color: var(--et-border); color: var(--et-text); }
        .et-button.outline { background: transparent; border-color: var(--et-primary); color: var(--et-primary); }

        /* Type Switch */
        .et-switch {
          display: inline-flex; padding: 6px; gap: 6px; background: var(--et-surface-2); border: 1px solid var(--et-border);
          border-radius: 12px;
        }
        .et-switch button {
          padding: 8px 14px; border-radius: 8px; border: none; cursor: pointer; color: var(--et-muted); background: transparent; font-weight: 600;
          font-size: 15px;
        }
        .et-switch button.active { background: var(--et-primary); color: white; box-shadow: 0 2px 5px rgba(0, 0, 0, 0.1); }
        
        /* Table */
        .et-table { width: 100%; border-collapse: collapse; margin-top: 10px; }
        .et-table th, .et-table td { padding: 14px 12px; text-align: left; border-bottom: 1px solid var(--et-border); font-size: 15px; }
        .et-table th { color: var(--et-muted); font-weight: 700; font-size: 13px; letter-spacing: 0.5px; text-transform: uppercase; }
        .et-table tbody tr:last-child td { border-bottom: none; } 
        
        /* Chip Style */
        .et-chip { 
          display: inline-flex; align-items: center; gap: 6px; padding: 6px 12px; border-radius: 999px;
          background: #f1f3f5; border: 1px solid #ced4da; color: var(--et-text); font-size: 12px; font-weight: 600; 
        }
        .et-amount-pos { color: var(--et-green); font-weight: 700; font-size: 16px; }
        .et-amount-neg { color: var(--et-red); font-weight: 700; font-size: 16px; }

        /* Footer & Erase Button */
        .et-footer { display: flex; gap: 10px; flex-wrap: wrap; justify-content: flex-end; margin-top: 20px; }
        .et-erase-button { 
          background: var(--et-red);
          border-color: var(--et-red);
          margin-top: 20px; 
        }
        .et-erase-button:hover { background: var(--et-red-600); }

        .sr-only { position: absolute; width: 1px; height: 1px; padding: 0; margin: -1px; overflow: hidden; clip: rect(0, 0, 0, 0); white-space: nowrap; border: 0; }
      `}</style>

      <header className="et-header">
        <div className="et-title">Expense Tracker</div>
        <div className="et-actions">
          <button className="et-button outline" onClick={exportCSV} aria-label="Export CSV">
            Export CSV
          </button>
          <button className="et-button ghost" onClick={exportExcel} aria-label="Export Excel">
            Export Excel
          </button>
        </div>
      </header>

      {/* Summary */}
      <section className="et-grid et-grid-3">
        <div className="et-card et-summary">
          <h4>Total Income</h4>
          <div className="val et-income">{formatCurrency(totalIncome)}</div>
        </div>
        <div className="et-card et-summary">
          <h4>Total Expenses</h4>
          <div className="val et-expense">{formatCurrency(totalExpense)}</div>
        </div>
        <div className="et-card et-summary">
          <h4>Balance</h4>
          <div className="val et-balance">{formatCurrency(balance)}</div>
        </div>
      </section>

      <div style={{ height: 20 }} />

      {/* Add / Edit Form + Chart */}
      <section className="et-grid et-grid-2">
        {/* Form */}
        <form className="et-card et-section" onSubmit={addOrUpdateExpense}>
          <h3>{editingId ? "Edit Transaction" : "Add New Transaction"}</h3>

          <div className="et-row">
            <div>
              <label className="et-label" htmlFor="title">
                TITLE
              </label>
              <input
                id="title"
                className="et-input"
                name="title"
                placeholder="e.g., Grocery, Bus Ticket, Salary"
                value={form.title}
                onChange={onFormChange}
                required
              />
            </div>

            <div>
              <label className="et-label" htmlFor="amount">
                AMOUNT (₹)
              </label>
              <input
                id="amount"
                className="et-input"
                name="amount"
                inputMode="decimal"
                placeholder="0.00"
                value={form.amount}
                onChange={onFormChange}
                required
              />
            </div>
          </div>

          <div className="et-row">
            <div>
              <span className="et-label">TYPE</span>
              <div className="et-switch" role="tablist" aria-label="Entry Type">
                <button
                  type="button"
                  className={form.type === "expense" ? "active" : ""}
                  onClick={() => onTypeChange("expense")}
                  role="tab"
                  aria-selected={form.type === "expense"}
                >
                  Expense
                </button>
                <button
                  type="button"
                  className={form.type === "income" ? "active" : ""}
                  onClick={() => onTypeChange("income")}
                  role="tab"
                  aria-selected={form.type === "income"}
                >
                  Income
                </button>
              </div>
            </div>

            <div>
              <label className="et-label" htmlFor="category">
                CATEGORY
              </label>
              <select id="category" className="et-select" name="category" value={form.category} onChange={onFormChange}>
                {(form.type === "income" ? INCOME_CATEGORIES : EXPENSE_CATEGORIES).map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="et-label" htmlFor="date">
                DATE
              </label>
              <input
                id="date"
                className="et-date"
                name="date"
                type="date"
                value={form.date}
                onChange={onFormChange}
                required
              />
            </div>
          </div>

          <div className="et-row" style={{ marginTop: 8 }}>
            <div style={{ display: "flex", gap: 10 }}>
              <button type="submit" className="et-button" aria-label={editingId ? "Update entry" : "Add entry"}>
                {editingId ? "Update Transaction" : "Add Transaction"}
              </button>
              {editingId && (
                <button type="button" className="et-button ghost" onClick={resetForm} aria-label="Cancel edit">
                  Cancel
                </button>
              )}
            </div>
          </div>
        </form>

        {/* Chart */}
        <div className="et-card et-section">
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 12 }}>
            <h3>Monthly Overview</h3>
            <div>
              <label className="et-label sr-only" htmlFor="year">
                Year
              </label>
              <select
                id="year"
                className="et-select"
                value={chartYear}
                onChange={(e) => setChartYear(Number(e.target.value))}
              >
                {yearsInData.map((y) => (
                  <option key={y} value={y}>
                    {y}
                  </option>
                ))}
              </select>
            </div>
          </div>
          <div style={{ width: "100%", height: 260 }}>
            <ResponsiveContainer>
              <BarChart data={chartData} margin={{ top: 10, right: 8, left: 0, bottom: 0 }}>
                <CartesianGrid stroke="#e0e0e0" vertical={false} />
                <XAxis
                  dataKey="month"
                  tick={{ fill: "var(--et-muted)", fontSize: 12 }}
                  tickLine={false}
                  axisLine={{ stroke: "var(--et-border)" }}
                />
                <YAxis
                  tick={{ fill: "var(--et-muted)", fontSize: 12 }}
                  tickLine={false}
                  axisLine={{ stroke: "var(--et-border)" }}
                />
                <Tooltip
                  contentStyle={{
                    background: "white",
                    border: "1px solid var(--et-border)",
                    borderRadius: 10,
                    padding: 8,
                    boxShadow: "0 4px 12px rgba(0,0,0,0.1)",
                  }}
                  labelStyle={{ color: "var(--et-text)", fontWeight: 700 }}
                  formatter={(value, name) => [formatCurrency(value), name]}
                />
                <Legend wrapperStyle={{ color: "var(--et-muted)", paddingTop: "10px" }} />
                <Bar dataKey="Income" fill="#28a745" radius={[6, 6, 0, 0]} />
                <Bar dataKey="Expenses" fill="#dc3545" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </section>

      <div style={{ height: 20 }} />

      {/* Filters */}
      <section className="et-card et-section">
        <h3>Filter Transactions</h3>
        <div className="et-row">
          <div>
            <label className="et-label" htmlFor="filter-cat">
              CATEGORY
            </label>
            <select
              id="filter-cat"
              className="et-select"
              value={filters.category}
              onChange={(e) => setFilters((f) => ({ ...f, category: e.target.value }))}
            >
              <option>All</option>
              <optgroup label="Income">
                {INCOME_CATEGORIES.map((c) => (
                  <option key={`i-${c}`} value={c}>
                    {c}
                  </option>
                ))}
              </optgroup>
              <optgroup label="Expenses">
                {EXPENSE_CATEGORIES.map((c) => (
                  <option key={`e-${c}`} value={c}>
                    {c}
                  </option>
                ))}
              </optgroup>
            </select>
          </div>

          <div>
            <label className="et-label" htmlFor="from">
              FROM DATE
            </label>
            <input
              id="from"
              className="et-date"
              type="date"
              value={filters.from}
              onChange={(e) => setFilters((f) => ({ ...f, from: e.target.value }))}
            />
          </div>

          <div>
            <label className="et-label" htmlFor="to">
              TO DATE
            </label>
            <input
              id="to"
              className="et-date"
              type="date"
              value={filters.to}
              onChange={(e) => setFilters((f) => ({ ...f, to: e.target.value }))}
            />
          </div>

          <div>
            <label className="et-label" htmlFor="search">
              SEARCH TITLE/CATEGORY
            </label>
            <input
              id="search"
              className="et-input"
              placeholder="Search title or category…"
              value={filters.search}
              onChange={(e) => setFilters((f) => ({ ...f, search: e.target.value }))}
            />
          </div>
        </div>
      </section>

      <div style={{ height: 20 }} />

      {/* Table */}
      <section className="et-card et-section">
        <h3>Transactions ({filteredExpenses.length})</h3>
        <div style={{ overflowX: "auto" }}>
          <table className="et-table">
            <thead>
              <tr>
                <th style={{ minWidth: 180 }}>Title</th>
                <th style={{ minWidth: 100 }}>Amount</th>
                <th style={{ minWidth: 100 }}>Type</th>
                <th style={{ minWidth: 120 }}>Category</th>
                <th style={{ minWidth: 100 }}>Date</th>
                <th style={{ textAlign: "right", minWidth: 150 }}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {filteredExpenses.length === 0 ? (
                <tr>
                  <td
                    colSpan={6}
                    style={{ textAlign: "center", color: "var(--et-muted)", padding: 24, fontSize: "15px" }}
                  >
                    No transactions found. Adjust your filters or add a new entry.
                  </td>
                </tr>
              ) : (
                filteredExpenses.map((e) => (
                  <tr key={e.id}>
                    <td>{e.title}</td>
                    <td>
                      <span className={e.type === "income" ? "et-amount-pos" : "et-amount-neg"}>
                        {e.type === "income" ? "+" : "-"}
                        {formatCurrency(e.amount)}
                      </span>
                    </td>
                    <td>
                      <span className="et-chip">{e.type === "income" ? "Income" : "Expense"}</span>
                    </td>
                    <td>
                      <span className="et-chip">{e.category}</span>
                    </td>
                    <td>{e.date}</td>
                    <td style={{ textAlign: "right" }}>
                      <div style={{ display: "inline-flex", gap: 8 }}>
                        <button className="et-button ghost" onClick={() => onEdit(e)} aria-label={`Edit ${e.title}`}>
                          Edit
                        </button>
                        <button
                          className="et-button"
                          style={{ background: "transparent", color: "var(--et-red)", borderColor: "var(--et-red)" }}
                          onClick={() => onDelete(e.id)}
                          aria-label={`Delete ${e.title}`}
                        >
                          Delete
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        <div className="et-footer">
          <button className="et-button outline" onClick={exportCSV}>
            Export CSV
          </button>
          <button className="et-button ghost" onClick={exportExcel}>
            Export Excel
          </button>
        </div>
      </section>

      {/* Erase All Data Button */}
      <div style={{ textAlign: "center", marginTop: "30px" }}>
        <button className="et-button et-erase-button" onClick={onEraseAllData} aria-label="Erase all local data">
          🚨 ERASE ALL DATA (Permanent) 🚨
        </button>
        <p style={{ fontSize: "12px", color: "var(--et-muted)", marginTop: "8px" }}>
          This will delete all saved transactions from your browser's local storage.
        </p>
      </div>
    </div>
  )
}

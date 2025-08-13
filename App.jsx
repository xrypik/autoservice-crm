import React, { useEffect, useMemo, useState } from "react";

// ЛЁГКАЯ CRM ДЛЯ АВТОСЕРВИСА
// — без бэкенда, все данные в localStorage
// — сущность: заказ-наряд (job): клиент, авто, работы, статус, стоимость, сроки
// — возможности: добавление/редактирование/удаление, поиск/фильтр, канбан по статусам,
//   быстрые действия, экспорт/импорт JSON, печать заказа

// ====== УТИЛИТЫ ======
const LS_KEY = "autoservice_crm_jobs_v1";

const STATUSES = [
  { id: "new", label: "Новая" },
  { id: "in_progress", label: "В работе" },
  { id: "ready", label: "Готово" },
  { id: "delivered", label: "Выдано" },
];

function currency(n) {
  const num = Number(n || 0);
  return new Intl.NumberFormat("ru-RU", { style: "currency", currency: "UAH", maximumFractionDigits: 0 }).format(num);
}

function today(offsetDays = 0) {
  const d = new Date();
  if (offsetDays) d.setDate(d.getDate() + offsetDays);
  return d.toISOString().slice(0, 10);
}

function uid() {
  return Math.random().toString(36).slice(2, 10);
}

function saveToLS(jobs) {
  localStorage.setItem(LS_KEY, JSON.stringify(jobs));
}

function loadFromLS() {
  try {
    const raw = localStorage.getItem(LS_KEY);
    if (!raw) return null;
    return JSON.parse(raw);
  } catch (e) {
    console.warn("Failed to load LS", e);
    return null;
  }
}

const DEMO_DATA = [
  {
    id: uid(),
    createdAt: today(-2),
    plannedDate: today(0),
    status: "new",
    client: { name: "Иван Петров", phone: "+380671112233" },
    car: { brand: "Toyota", model: "Corolla", year: 2015, vin: "JTDBR32EXXXXXX" },
    works: "Диагностика подвески, замена стоек стабилизатора",
    materials: "Стойки x2, гайки",
    price: 3200,
    prepaid: 0,
    note: "Скрип при движении по кочкам",
  },
  {
    id: uid(),
    createdAt: today(-1),
    plannedDate: today(1),
    status: "in_progress",
    client: { name: "Олег К.", phone: "+380501234567" },
    car: { brand: "VW", model: "Passat B7", year: 2013, vin: "WVWZZZ3CZXXXXXX" },
    works: "Замена ГРМ",
    materials: "Комплект ГРМ, помпа",
    price: 7800,
    prepaid: 2000,
    note: "Заказал оригинал",
  },
  {
    id: uid(),
    createdAt: today(-3),
    plannedDate: today(2),
    status: "ready",
    client: { name: "Сергей Н.", phone: "+380931234567" },
    car: { brand: "Mazda", model: "6", year: 2017, vin: "JM7GJ12FXXXXXXX" },
    works: "Замена тормозных колодок",
    materials: "Колодки передние",
    price: 2600,
    prepaid: 0,
    note: "Проверить диски",
  },
];

// ====== КОМПОНЕНТЫ ======
function Badge({ children }) {
  return (
    <span className="inline-flex items-center rounded-full border px-2 py-0.5 text-xs font-medium">
      {children}
    </span>
  );
}

function StatusPill({ status }) {
  const s = STATUSES.find((x) => x.id === status);
  const map = {
    new: "bg-blue-50 text-blue-700 border-blue-200",
    in_progress: "bg-amber-50 text-amber-700 border-amber-200",
    ready: "bg-emerald-50 text-emerald-700 border-emerald-200",
    delivered: "bg-gray-100 text-gray-700 border-gray-300",
  };
  return <span className={`text-xs px-2 py-0.5 rounded-full border ${map[status]}`}>{s?.label || status}</span>;
}

function Toolbar({ onAdd, onImport, onExport, query, setQuery, statusFilter, setStatusFilter }) {
  return (
    <div className="flex flex-col md:flex-row gap-2 md:items-center md:justify-between">
      <div className="text-2xl font-semibold">CRM автосервиса</div>
      <div className="flex gap-2">
        <input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Поиск: клиент, авто, VIN, телефон, работы"
          className="w-72 rounded-xl border px-3 py-2 text-sm"
        />
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="rounded-xl border px-3 py-2 text-sm"
        >
          <option value="">Все статусы</option>
          {STATUSES.map((s) => (
            <option key={s.id} value={s.id}>{s.label}</option>
          ))}
        </select>
        <button onClick={onAdd} className="rounded-2xl px-4 py-2 border bg-white hover:bg-gray-50 shadow-sm">+ Новый заказ</button>
        <button onClick={onExport} className="rounded-2xl px-4 py-2 border bg-white hover:bg-gray-50 shadow-sm">Экспорт</button>
        <label className="rounded-2xl px-4 py-2 border bg-white hover:bg-gray-50 shadow-sm cursor-pointer">
          Импорт<input type="file" accept="application/json" onChange={onImport} className="hidden" />
        </label>
      </div>
    </div>
  );
}

function Column({ title, children }) {
  return (
    <div className="bg-gray-50 rounded-2xl p-3 border flex-1 min-h-[200px]">
      <div className="text-sm font-semibold mb-2">{title}</div>
      <div className="flex flex-col gap-3">{children}</div>
    </div>
  );
}

function JobCard({ job, onEdit, onDelete, onMove }) {
  const total = Number(job.price || 0);
  const due = job.plannedDate;
  const overdue = job.status !== "delivered" && due && new Date(due) < new Date(today());
  return (
    <div className="rounded-2xl border bg-white p-3 shadow-sm">
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-center gap-2">
          <StatusPill status={job.status} />
          <Badge>#{job.id.slice(-5)}</Badge>
        </div>
        <div className="flex gap-2">
          <button onClick={() => onEdit(job)} className="text-sm underline">Редактировать</button>
          <button onClick={() => onDelete(job)} className="text-sm text-red-600 underline">Удалить</button>
        </div>
      </div>
      <div className="mt-2 grid grid-cols-1 md:grid-cols-2 gap-x-6 gap-y-1 text-sm">
        <div><span className="font-medium">Клиент:</span> {job.client?.name} · {job.client?.phone}</div>
        <div><span className="font-medium">Авто:</span> {job.car?.brand} {job.car?.model} {job.car?.year} · VIN {job.car?.vin}</div>
        <div className="md:col-span-2"><span className="font-medium">Работы:</span> {job.works}</div>
        {job.materials && <div className="md:col-span-2"><span className="font-medium">Материалы:</span> {job.materials}</div>}
        {job.note && <div className="md:col-span-2"><span className="font-medium">Заметка:</span> {job.note}</div>}
        <div><span className="font-medium">Сумма:</span> {currency(total)}</div>
        <div>
          <span className="font-medium">Срок:</span> {due || "—"}
          {overdue && <span className="ml-2 text-red-600">Просрочено</span>}
        </div>
      </div>
      <div className="mt-3 flex gap-2 items-center">
        <select value={job.status} onChange={(e) => onMove(job, e.target.value)} className="rounded-xl border px-2 py-1 text-sm">
          {STATUSES.map((s) => (
            <option key={s.id} value={s.id}>{s.label}</option>
          ))}
        </select>
        <button onClick={() => window.print()} className="rounded-xl border px-3 py-1 text-sm">Печать</button>
      </div>
    </div>
  );
}

function Modal({ open, onClose, children }) {
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center">
      <div className="absolute inset-0 bg-black/40" onClick={onClose} />
      <div className="relative bg-white rounded-2xl shadow-xl w-[min(900px,95vw)] p-4 max-h-[90vh] overflow-auto">
        {children}
      </div>
    </div>
  );
}

function JobForm({ initial, onSubmit, onCancel }) {
  const [data, setData] = useState(() =>
    initial || {
      id: uid(),
      createdAt: today(),
      plannedDate: today(2),
      status: "new",
      client: { name: "", phone: "" },
      car: { brand: "", model: "", year: "", vin: "" },
      works: "",
      materials: "",
      price: 0,
      prepaid: 0,
      note: "",
    }
  );
  const set = (path, val) => {
    setData((prev) => {
      const next = structuredClone(prev);
      const keys = path.split(".");
      let cur = next;
      for (let i = 0; i < keys.length - 1; i++) cur = cur[keys[i]];
      cur[keys.at(-1)] = val;
      return next;
    });
  };

  return (
    <form
      className="grid grid-cols-1 md:grid-cols-2 gap-4"
      onSubmit={(e) => {
        e.preventDefault();
        onSubmit(data);
      }}
    >
      <div className="md:col-span-2 text-lg font-semibold">{initial ? "Редактировать заказ" : "Новый заказ"}</div>

      <div className="space-y-2">
        <div className="font-medium">Клиент</div>
        <input className="w-full border rounded-xl px-3 py-2" placeholder="Имя" value={data.client.name} onChange={(e) => set("client.name", e.target.value)} />
        <input className="w-full border rounded-xl px-3 py-2" placeholder="Телефон" value={data.client.phone} onChange={(e) => set("client.phone", e.target.value)} />
      </div>

      <div className="space-y-2">
        <div className="font-medium">Автомобиль</div>
        <div className="grid grid-cols-2 gap-2">
          <input className="border rounded-xl px-3 py-2" placeholder="Марка" value={data.car.brand} onChange={(e) => set("car.brand", e.target.value)} />
          <input className="border rounded-xl px-3 py-2" placeholder="Модель" value={data.car.model} onChange={(e) => set("car.model", e.target.value)} />
          <input className="border rounded-xl px-3 py-2" placeholder="Год" value={data.car.year} onChange={(e) => set("car.year", e.target.value)} />
          <input className="border rounded-xl px-3 py-2" placeholder="VIN" value={data.car.vin} onChange={(e) => set("car.vin", e.target.value)} />
        </div>
      </div>

      <div className="md:col-span-2">
        <div className="font-medium mb-1">Работы</div>
        <textarea className="w-full border rounded-xl px-3 py-2" rows={3} placeholder="Описание работ"
          value={data.works}
          onChange={(e) => set("works", e.target.value)}
        />
      </div>

      <div className="md:col-span-2">
        <div className="font-medium mb-1">Материалы</div>
        <textarea className="w-full border rounded-xl px-3 py-2" rows={2} placeholder="Запчасти, расходники"
          value={data.materials}
          onChange={(e) => set("materials", e.target.value)}
        />
      </div>

      <div className="grid grid-cols-2 gap-2">
        <div>
          <div className="font-medium mb-1">Стоимость, грн</div>
          <input type="number" className="w-full border rounded-xl px-3 py-2" value={data.price}
            onChange={(e) => set("price", e.target.value)} />
        </div>
        <div>
          <div className="font-medium mb-1">Предоплата, грн</div>
          <input type="number" className="w-full border rounded-xl px-3 py-2" value={data.prepaid}
            onChange={(e) => set("prepaid", e.target.value)} />
        </div>
      </div>

      <div>
        <div className="font-medium mb-1">Статус</div>
        <select className="w-full border rounded-xl px-3 py-2" value={data.status}
          onChange={(e) => set("status", e.target.value)}>
          {STATUSES.map((s) => (
            <option key={s.id} value={s.id}>{s.label}</option>
          ))}
        </select>
      </div>

      <div>
        <div className="font-medium mb-1">Срок готовности</div>
        <input type="date" className="w-full border rounded-xl px-3 py-2" value={data.plannedDate}
          onChange={(e) => set("plannedDate", e.target.value)} />
      </div>

      <div className="md:col-span-2">
        <div className="font-medium mb-1">Заметка</div>
        <textarea className="w-full border rounded-xl px-3 py-2" rows={2} placeholder="Важные детали, пожелания"
          value={data.note}
          onChange={(e) => set("note", e.target.value)}
        />
      </div>

      <div className="md:col-span-2 flex justify-end gap-2 mt-2">
        <button type="button" onClick={onCancel} className="rounded-xl border px-4 py-2">Отмена</button>
        <button type="submit" className="rounded-xl border px-4 py-2 bg-black text-white">Сохранить</button>
      </div>
    </form>
  );
}

function Stats({ jobs }) {
  const totals = useMemo(() => {
    const byStatus = Object.fromEntries(STATUSES.map((s) => [s.id, 0]));
    let revenue = 0;
    let plannedToday = 0;
    const tdy = today();
    for (const j of jobs) {
      byStatus[j.status] = (byStatus[j.status] || 0) + 1;
      revenue += Number(j.price || 0);
      if (j.plannedDate === tdy && j.status !== "delivered") plannedToday += 1;
    }
    return { byStatus, revenue, plannedToday };
  }, [jobs]);

  return (
    <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
      <div className="rounded-2xl border p-3 bg-white">
        <div className="text-sm text-gray-600">Выручка (в заказах)</div>
        <div className="text-xl font-semibold">{currency(totals.revenue)}</div>
      </div>
      {STATUSES.map((s) => (
        <div key={s.id} className="rounded-2xl border p-3 bg-white">
          <div className="text-sm text-gray-600">{s.label}</div>
          <div className="text-xl font-semibold">{totals.byStatus[s.id] || 0}</div>
        </div>
      ))}
      <div className="rounded-2xl border p-3 bg-white">
        <div className="text-sm text-gray-600">Срок сегодня</div>
        <div className="text-xl font-semibold">{totals.plannedToday}</div>
      </div>
    </div>
  );
}

export default function App() {
  const [jobs, setJobs] = useState(() => loadFromLS() || DEMO_DATA);
  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("");

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);

  useEffect(() => { saveToLS(jobs); }, [jobs]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return jobs.filter((j) => {
      if (statusFilter && j.status !== statusFilter) return false;
      if (!q) return true;
      const hay = [
        j.client?.name,
        j.client?.phone,
        j.car?.brand,
        j.car?.model,
        j.car?.year,
        j.car?.vin,
        j.works,
        j.materials,
        j.note,
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();
      return hay.includes(q);
    });
  }, [jobs, query, statusFilter]);

  const byStatus = useMemo(() => {
    const map = Object.fromEntries(STATUSES.map((s) => [s.id, []]));
    for (const j of filtered) map[j.status].push(j);
    return map;
  }, [filtered]);

  function handleAdd() {
    setEditing(null);
    setModalOpen(true);
  }

  function handleSubmit(job) {
    setJobs((prev) => {
      const exists = prev.find((x) => x.id === job.id);
      if (exists) {
        return prev.map((x) => (x.id === job.id ? job : x));
      }
      return [job, ...prev];
    });
    setModalOpen(false);
  }

  function handleEdit(job) {
    setEditing(job);
    setModalOpen(true);
  }

  function handleDelete(job) {
    if (!confirm("Удалить заказ?")) return;
    setJobs((prev) => prev.filter((x) => x.id !== job.id));
  }

  function handleMove(job, status) {
    setJobs((prev) => prev.map((x) => (x.id === job.id ? { ...x, status } : x)));
  }

  function handleExport() {
    const blob = new Blob([JSON.stringify(jobs, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `autoservice-crm-${today()}.json`;
    a.click();
    URL.revokeObjectURL(url);
  }

  function handleImport(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const data = JSON.parse(reader.result);
        if (!Array.isArray(data)) throw new Error("Неверный формат");
        // валидация по-минимуму
        setJobs(data.map((x) => ({
          id: x.id || uid(),
          createdAt: x.createdAt || today(),
          plannedDate: x.plannedDate || "",
          status: STATUSES.some((s) => s.id === x.status) ? x.status : "new",
          client: x.client || { name: "", phone: "" },
          car: x.car || { brand: "", model: "", year: "", vin: "" },
          works: x.works || "",
          materials: x.materials || "",
          price: Number(x.price || 0),
          prepaid: Number(x.prepaid || 0),
          note: x.note || "",
        })));
      } catch (err) {
        alert("Ошибка импорта: " + err.message);
      }
    };
    reader.readAsText(file);
    e.target.value = ""; // сброс
  }

  return (
    <div className="min-h-screen bg-gradient-to-b from-white to-gray-50 text-gray-900">
      <div className="max-w-7xl mx-auto p-4 md:p-6 space-y-4">
        <Toolbar
          onAdd={handleAdd}
          onExport={handleExport}
          onImport={handleImport}
          query={query}
          setQuery={setQuery}
          statusFilter={statusFilter}
          setStatusFilter={setStatusFilter}
        />

        <Stats jobs={jobs} />

        <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
          {STATUSES.map((s) => (
            <Column key={s.id} title={s.label}>
              {byStatus[s.id].map((job) => (
                <JobCard key={job.id} job={job} onEdit={handleEdit} onDelete={handleDelete} onMove={handleMove} />
              ))}
            </Column>
          ))}
        </div>

        <div className="text-xs text-gray-500 pt-2">
          Данные сохраняются в браузере (localStorage). Для совместной работы используйте экспорт/импорт JSON или подключите API/бэкенд.
        </div>
      </div>

      <Modal open={modalOpen} onClose={() => setModalOpen(false)}>
        <JobForm initial={editing} onSubmit={handleSubmit} onCancel={() => setModalOpen(false)} />
      </Modal>

      <style>{`
        @media print {
          .no-print { display: none !important; }
          body { background: white; }
        }
      `}</style>
    </div>
  );
}


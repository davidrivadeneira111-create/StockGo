import { FormEvent, useEffect, useMemo, useRef, useState } from "react";

type Page = "login" | "dashboard" | "inventory" | "detail" | "movements" | "suppliers" | "reports";
type MovementType = "Entrada" | "Salida";
type Movement = { id: number; productId: number; reason: string; amount: number; date: string };
type InventoryState = { products: Product[]; history: Movement[] };
type HelpPanel = "notifications" | "guide";
type Status = "Disponible" | "Stock bajo" | "Agotado";
type Product = {
  id: number;
  name: string;
  model: string;
  sku: string;
  category: string;
  available: number;
  reserved: number;
  price: number;
  color: string;
  min: number;
};

const initialProducts: Product[] = [
  { id: 1, name: "iPhone 15 Pro", model: "256 GB", sku: "IPH15P-256-TN", category: "iPhone", available: 18, reserved: 4, price: 1099, color: "Titanio natural", min: 20 },
  { id: 2, name: "iPhone 16", model: "128 GB", sku: "IPH16-128-NG", category: "iPhone", available: 60, reserved: 4, price: 899, color: "Negro", min: 12 },
  { id: 3, name: "iPhone 15", model: "128 GB", sku: "IPH15-128-AZ", category: "iPhone", available: 38, reserved: 4, price: 799, color: "Azul", min: 10 },
  { id: 4, name: "iPad Air M2", model: "11 pulgadas · 128 GB", sku: "IPAM2-128-GE", category: "iPad", available: 16, reserved: 2, price: 649, color: "Gris espacial", min: 8 },
  { id: 5, name: "iPad Pro M4", model: "11 pulgadas · 256 GB", sku: "IPPM4-256-NE", category: "iPad", available: 10, reserved: 2, price: 999, color: "Negro espacial", min: 8 },
  { id: 6, name: "MacBook Air M3", model: "13 pulgadas · 256 GB", sku: "MBA-M3-256-ML", category: "MacBook", available: 7, reserved: 1, price: 1099, color: "Medianoche", min: 8 },
  { id: 7, name: "iMac 24 M3", model: "8 GB · 256 GB", sku: "IM24-M3-256-AZ", category: "iMac", available: 0, reserved: 0, price: 1299, color: "Azul", min: 4 },
  { id: 8, name: "Apple Watch Series 10", model: "46 mm · GPS", sku: "AWS10-46-NG", category: "Apple Watch", available: 14, reserved: 2, price: 429, color: "Negro azabache", min: 6 },
  { id: 9, name: "AirPods Pro 2", model: "USB-C", sku: "APP2-USBC-BL", category: "AirPods", available: 6, reserved: 2, price: 249, color: "Blanco", min: 8 },
  { id: 10, name: "Magic Keyboard", model: "USB-C", sku: "ACC-MK-USBC", category: "Accesorios", available: 22, reserved: 3, price: 99, color: "Blanco", min: 6 },
];

const categories = ["Todos", "iPhone", "iPad", "MacBook", "iMac", "Apple Watch", "AirPods", "Accesorios"];
const statusFor = (p: Product): Status => p.available === 0 ? "Agotado" : p.available <= p.min ? "Stock bajo" : "Disponible";
const fmt = (value: number) => value.toLocaleString("es-ES");
const signed = (value: number) => `${value > 0 ? "+" : ""}${fmt(value)}`;
const movementType = (amount: number): MovementType => amount > 0 ? "Entrada" : "Salida";
const movementDate = new Intl.DateTimeFormat("es-ES", { dateStyle: "medium", timeStyle: "short" });
const weekday = new Intl.DateTimeFormat("es-ES", { weekday: "short" });
const storageKey = "stockgo.inventory.v1";
const daysAgo = (days: number) => {
  const date = new Date();
  date.setDate(date.getDate() - days);
  date.setHours(0, 0, 0, 0);
  return date;
};

function initialInventory(): InventoryState {
  const demoDate = (days: number, hour: number, minute: number) => {
    const date = daysAgo(days);
    date.setHours(hour, minute);
    return date.toISOString();
  };
  return { products: initialProducts, history: [
    { id: 2051, productId: 1, reason: "Venta en tienda", amount: -2, date: demoDate(1, 10, 42) },
    { id: 2050, productId: 4, reason: "Recepción de proveedor", amount: 8, date: demoDate(2, 10, 35) },
    { id: 2049, productId: 9, reason: "Ajuste por inventario físico", amount: -1, date: demoDate(3, 10, 28) },
    { id: 2048, productId: 1, reason: "Recepción de proveedor", amount: 12, date: demoDate(4, 16, 15) },
    { id: 2047, productId: 1, reason: "Ajuste por inventario físico", amount: -1, date: demoDate(6, 9, 28) },
  ] };
}

function loadInventory(): InventoryState {
  try {
    const raw = localStorage.getItem(storageKey);
    if (!raw) return initialInventory();
    const { stock, history } = JSON.parse(raw);
    if (stock && initialProducts.every(p => Number.isSafeInteger(stock[p.id]) && stock[p.id] >= 0)
      && Array.isArray(history) && history.every(m => m && Number.isSafeInteger(m.id)
        && initialProducts.some(p => p.id === m.productId) && typeof m.reason === "string"
        && Number.isSafeInteger(m.amount) && m.amount !== 0
        && typeof m.date === "string" && Number.isFinite(Date.parse(m.date)))) {
      return { products: initialProducts.map(p => ({ ...p, available: stock[p.id] })), history };
    }
  } catch { /* A blocked or invalid store falls back to demo data. */ }
  return initialInventory();
}

function movementTotals(history: Movement[]) {
  return history.reduce((totals, m) => {
    if (m.amount > 0) totals.entries += m.amount;
    else totals.exits -= m.amount;
    return totals;
  }, { entries: 0, exits: 0 });
}

function downloadInventory(products: Product[]) {
  const rows = [
    ["Producto", "Modelo", "SKU", "Categoría", "Disponibles", "Reservadas", "Estado", "Color", "Precio (USD)"],
    ...products.map(p => [p.name, p.model, p.sku, p.category, p.available, p.reserved, statusFor(p), p.color, p.price]),
  ];
  const csv = rows.map(row => row.map(value => `"${String(value).replace(/"/g, '""')}"`).join(",")).join("\r\n");
  const url = URL.createObjectURL(new Blob(["\uFEFF", csv], { type: "text/csv;charset=utf-8" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = "stockgo-inventario.csv";
  document.body.append(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function Icon({ name, size = 20 }: { name: string; size?: number }) {
  const common = { fill: "none", stroke: "currentColor", strokeWidth: 1.8, strokeLinecap: "round" as const, strokeLinejoin: "round" as const };
  const paths: Record<string, React.ReactNode> = {
    grid: <><rect x="3" y="3" width="7" height="7" rx="1" /><rect x="14" y="3" width="7" height="7" rx="1" /><rect x="3" y="14" width="7" height="7" rx="1" /><rect x="14" y="14" width="7" height="7" rx="1" /></>,
    box: <><path d="m21 8-9-5-9 5 9 5 9-5Z" /><path d="M3 8v8l9 5 9-5V8M12 13v8" /></>,
    arrows: <><path d="M4 7h15m-4-4 4 4-4 4M20 17H5m4 4-4-4 4-4" /></>,
    search: <><circle cx="11" cy="11" r="7" /><path d="m20 20-4-4" /></>,
    plus: <><path d="M12 5v14M5 12h14" /></>,
    eye: <><path d="M2 12s3.5-6 10-6 10 6 10 6-3.5 6-10 6S2 12 2 12Z" /><circle cx="12" cy="12" r="2.5" /></>,
    home: <><path d="m3 11 9-8 9 8" /><path d="M5 10v10h14V10M9 20v-6h6v6" /></>,
    bell: <><path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9M10 21h4" /></>,
    chevron: <path d="m9 18 6-6-6-6" />,
    back: <><path d="m15 18-6-6 6-6" /><path d="M9 12h11" /></>,
    alert: <><path d="M10.3 3.7 2.5 18a2 2 0 0 0 1.8 3h15.4a2 2 0 0 0 1.8-3L13.7 3.7a2 2 0 0 0-3.4 0Z" /><path d="M12 9v4M12 17h.01" /></>,
    trend: <><path d="M3 20V10M8 20V4M13 20v-7M18 20V7M2 20h20" /><path d="m4 9 5-5 4 4 7-7" /></>,
    logout: <><path d="M10 17l5-5-5-5M15 12H3" /><path d="M14 3h5a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-5" /></>,
    close: <><path d="m6 6 12 12M18 6 6 18" /></>,
    check: <path d="m5 12 4 4L19 6" />,
    calendar: <><rect x="3" y="5" width="18" height="16" rx="2" /><path d="M16 3v4M8 3v4M3 10h18" /></>,
    filter: <><path d="M4 6h16M7 12h10M10 18h4" /></>,
    download: <><path d="M12 3v12m-4-4 4 4 4-4" /><path d="M4 17v3h16v-3" /></>,
    menu: <><path d="M4 6h16M4 12h16M4 18h16" /></>,
  };
  return <svg aria-hidden="true" width={size} height={size} viewBox="0 0 24 24" {...common}>{paths[name] || paths.box}</svg>;
}

function Brand() {
  return <div className="brand"><span className="brand-mark"><Icon name="box" size={24} /></span><strong>StockGo</strong></div>;
}

const demoCredentials = { username: "admin", password: "StockGo2026" };

function Login({ onLogin }: { onLogin: () => void }) {
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [show, setShow] = useState(false);
  const [error, setError] = useState("");

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (!username || !password) return setError("Completa el usuario y la contraseña para continuar.");
    if (username !== demoCredentials.username || password !== demoCredentials.password) return setError("Usuario o contraseña incorrectos");
    onLogin();
  };

  return <div className="login-page">
    <header className="login-header">
      <Brand />
      <div className="login-system"><b>Sistema Inteligente de Gestión de Inventario</b><span />Apple</div>
      <span className="muted">Acceso al sistema</span>
    </header>
    <main className="login-main">
      <form className="login-card" onSubmit={submit} noValidate>
        <div className="eyebrow">Apple · Tienda central</div>
        <h1>Bienvenido a StockGo</h1>
        <p>Inicia sesión con tu cuenta para acceder a la gestión de inventario.</p>
        {error && <div className="form-error" role="alert"><Icon name="alert" size={18} />{error}</div>}
        <label>Usuario<input value={username} onChange={e => { setUsername(e.target.value); setError(""); }} type="text" placeholder="Ingresa tu usuario" /></label>
        <label>Contraseña<div className="password-field"><input value={password} onChange={e => { setPassword(e.target.value); setError(""); }} type={show ? "text" : "password"} placeholder="Introduce tu contraseña" /><button type="button" aria-label={show ? "Ocultar contraseña" : "Mostrar contraseña"} onClick={() => setShow(!show)}><Icon name="eye" /></button></div></label>
        <div className="login-options"><label className="checkline"><input type="checkbox" defaultChecked /> Recordar sesión</label><button type="button" className="link">¿Olvidaste tu contraseña?</button></div>
        <button className="primary wide" type="submit">Iniciar sesión</button>
        <div className="demo-box">
          <div><b>Acceso de demostración</b><small>Explora todas las funciones sin configurar una cuenta.</small></div>
          <button type="button" onClick={() => { setUsername(demoCredentials.username); setPassword(demoCredentials.password); setError(""); }}>Usar demo</button>
        </div>
        <div className="help">¿Necesitas ayuda para acceder? <button type="button" className="link">Contacta con tu administrador</button></div>
      </form>
    </main>
    <footer className="login-footer">Acceso exclusivo para personal autorizado.</footer>
  </div>;
}

const navigation = [
  { page: "dashboard", icon: "grid", label: "Panel general" },
  { page: "inventory", icon: "box", label: "Inventario" },
  { page: "movements", icon: "arrows", label: "Movimientos" },
  { page: "suppliers", icon: "box", label: "Proveedores" },
  { page: "reports", icon: "trend", label: "Reportes" },
] as const;

function Sidebar({ page, navigate, showGuide, productCount }: { page: Page; navigate: (p: Page) => void; showGuide: () => void; productCount: number }) {
  return <aside className="sidebar">
    <Brand />
    <div className="workspace"><small>ESPACIO DE TRABAJO</small><b>Apple · Tienda central</b></div>
    <small className="nav-label">GESTIÓN</small>
    <nav aria-label="Gestión">
      {navigation.map(item => {
        const active = item.page === (page === "detail" ? "inventory" : page);
        return <button key={item.page} className={active ? "active" : ""} aria-current={active ? "page" : undefined} onClick={() => navigate(item.page)}><Icon name={item.icon} />{item.label}{item.page === "inventory" && <span>{productCount}</span>}</button>;
      })}
    </nav>
    <div className="sidebar-tip"><b>Centro de ayuda</b><small>Consulta la guía rápida de StockGo.</small><button aria-haspopup="dialog" onClick={showGuide}>Ver guía</button></div>
  </aside>;
}

function Topbar({ logout, showNotifications }: { logout: () => void; showNotifications: () => void }) {
  return <header className="topbar">
    <div><b>Sistema Inteligente de Gestión de Inventario</b><span />Apple</div>
    <div className="user-area"><button className="icon-button min-h-11 min-w-11" aria-label="Notificaciones" aria-haspopup="dialog" onClick={showNotifications}><Icon name="bell" /></button><i>AM</i><div><b>Ana Martínez</b><small>Administradora</small></div><button className="logout" onClick={logout} title="Cerrar sesión"><Icon name="logout" size={19} /></button></div>
  </header>;
}

function Shell({ page, navigate, logout, openHelp, productCount, children }: { page: Page; navigate: (p: Page) => void; logout: () => void; openHelp: (panel: HelpPanel) => void; productCount: number; children: React.ReactNode }) {
  return <div className="app-shell"><Sidebar page={page} navigate={navigate} showGuide={() => openHelp("guide")} productCount={productCount} /><Topbar logout={logout} showNotifications={() => openHelp("notifications")} /><main className="content">{children}</main></div>;
}

function Breadcrumb({ items }: { items: string[] }) {
  return <div className="breadcrumb"><Icon name="home" size={16} />Inicio / {items.join(" / ")}</div>;
}

function StatusBadge({ status }: { status: Status }) {
  return <span className={`status ${status === "Disponible" ? "ok" : status === "Stock bajo" ? "low" : "out"}`}><i />{status}</span>;
}

function Dashboard({ products, history, openProduct, openMovement, goInventory, goReports }: { products: Product[]; history: Movement[]; openProduct: (id: number) => void; openMovement: () => void; goInventory: () => void; goReports: () => void }) {
  const total = products.reduce((a, p) => a + p.available + p.reserved, 0);
  const available = products.reduce((a, p) => a + p.available, 0);
  const replenish = products.filter(p => statusFor(p) !== "Disponible");
  const categoryTotals = categories.slice(1).map(c => ({ name: c, value: products.filter(p => p.category === c).reduce((a, p) => a + p.available, 0) }));
  const max = Math.max(1, ...categoryTotals.map(c => c.value));
  const days = Array.from({ length: 7 }, (_, i) => {
    const start = daysAgo(6 - i);
    const end = daysAgo(5 - i);
    return { start, ...movementTotals(history.filter(m => Date.parse(m.date) >= +start && Date.parse(m.date) < +end)) };
  });
  const entries = days.reduce((sum, day) => sum + day.entries, 0);
  const exits = days.reduce((sum, day) => sum + day.exits, 0);
  const scale = 150 / Math.max(1, ...days.flatMap(day => [day.entries, day.exits]));

  return <>
    <Breadcrumb items={["Panel general"]} />
    <div className="page-title-row">
      <div><h1>Panel general</h1><p>Una visión clara de tu inventario, en tiempo real.</p></div>
      <div className="actions"><button className="secondary" onClick={goReports}><Icon name="calendar" />Últimos 7 días</button><button className="primary" onClick={openMovement}><Icon name="plus" />Registrar movimiento</button></div>
    </div>
    <section className="quick-actions"><span><b>Acciones rápidas</b> Completa tareas frecuentes con menos pasos.</span><div><button onClick={goInventory}><Icon name="search" />Consultar productos</button><button onClick={openMovement}><Icon name="arrows" />Nueva entrada o salida</button></div></section>
    <div className="metric-grid">
      <article><span>Unidades en inventario</span><Icon name="box" /><strong>{fmt(total)}</strong><small>Disponibles y reservadas</small></article>
      <article><span>Disponibles para venta</span><Icon name="check" /><strong>{fmt(available)}</strong><small>{Math.round((available / total) * 100)} % del inventario total</small></article>
      <article><span>Unidades reservadas</span><Icon name="box" /><strong>{products.reduce((a, p) => a + p.reserved, 0)}</strong><small>Pedidos confirmados y por preparar</small></article>
      <article className="warning-card"><span>Referencias por reponer</span><Icon name="alert" /><strong>{replenish.length}</strong><small>{replenish.filter(p => p.available > 0).length} con stock bajo · {replenish.filter(p => p.available === 0).length} agotado</small></article>
    </div>
    <div className="dashboard-grid">
      <article className="panel chart-panel">
        <div className="panel-title"><div><h2>Tendencia de movimientos</h2><p>Unidades registradas · últimos 7 días</p></div><button className="link" onClick={goReports}>Ver reporte →</button></div>
        <div className="chart-legend"><span><i className="blue" />Entradas <b>{fmt(entries)}</b></span><span><i className="pale" />Salidas <b>{fmt(exits)}</b></span><em>Balance neto: {signed(entries - exits)} unidades</em></div>
        <div className="chart">{days.map(day => <div className="bar-group" key={+day.start} role="img" aria-label={`${weekday.format(day.start)}: ${day.entries} entradas, ${day.exits} salidas`}><div><i style={{ height: `${day.entries * scale}px` }} /><i style={{ height: `${day.exits * scale}px` }} /></div><span>{weekday.format(day.start)}</span></div>)}</div>
      </article>
      <article className="panel category-panel"><div className="panel-title"><div><h2>Stock por categoría</h2><p>{total} unidades físicas · 7 categorías</p></div></div>{categoryTotals.map(c => <div className="category-row" key={c.name}><span>{c.name}</span><i><b style={{ width: `${(c.value / max) * 100}%` }} /></i><strong>{c.value}</strong></div>)}</article>
      <article className="panel priority-panel">
        <div className="panel-title"><div><h2>Prioridad de reposición</h2><p>Productos que requieren atención inmediata</p></div><button className="link" onClick={goInventory}>Ver todos →</button></div>
        {replenish.slice(0, 3).map(p => <button className="priority-row" key={p.id} onClick={() => openProduct(p.id)}><span className="product-icon"><Icon name="box" /></span><span><b>{p.name}</b><small>{p.sku}</small></span><StatusBadge status={statusFor(p)} /><strong>{p.available} / {p.min}</strong><Icon name="chevron" size={18} /></button>)}
      </article>
      <article className="panel activity-panel"><div className="panel-title"><div><h2>Actividad reciente</h2><p>Últimos movimientos registrados</p></div></div>{history.slice(0, 3).map(m => <div className="activity" key={m.id}><span><Icon name="arrows" /></span><div><b>{movementType(m.amount)} · {products.find(p => p.id === m.productId)?.name}</b><small>{movementDate.format(new Date(m.date))} · {m.reason}</small></div><strong>{signed(m.amount)}</strong></div>)}</article>
    </div>
  </>;
}

function Inventory({ products, openProduct, openMovement }: { products: Product[]; openProduct: (id: number) => void; openMovement: (id?: number) => void }) {
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("Todos");
  const [status, setStatus] = useState("Todos");
  const filtered = useMemo(() => products.filter(p => {
    const term = query.toLowerCase();
    return (!term || `${p.name} ${p.model} ${p.sku}`.toLowerCase().includes(term)) && (category === "Todos" || p.category === category) && (status === "Todos" || statusFor(p) === status);
  }), [products, query, category, status]);
  const total = products.reduce((a, p) => a + p.available + p.reserved, 0);

  return <>
    <Breadcrumb items={["Inventario"]} />
    <div className="page-title-row"><div><h1>Inventario</h1><p>Consulta, organiza y controla cada producto de tu tienda.</p></div><div className="actions"><button className="secondary" title="Descargar la vista filtrada como CSV" onClick={() => downloadInventory(filtered)}><Icon name="download" />Exportar</button><button className="primary" onClick={() => openMovement()}><Icon name="plus" />Registrar movimiento</button></div></div>
    <div className="inventory-summary"><div><strong>{products.length}</strong><span>Referencias activas<small>7 categorías</small></span></div><div><strong>{fmt(total)}</strong><span>Unidades físicas<small>{fmt(products.reduce((a, p) => a + p.available, 0))} disponibles</small></span></div><div><strong>{products.reduce((a, p) => a + p.reserved, 0)}</strong><span>Unidades reservadas<small>Pedidos confirmados</small></span></div><div className="amber"><strong>{products.filter(p => statusFor(p) !== "Disponible").length}</strong><span>Requieren reposición<small>Atención prioritaria</small></span></div></div>
    <div className="category-tabs">{categories.map(c => <button key={c} className={category === c ? "active" : ""} onClick={() => setCategory(c)}>{c}<small>{c === "Todos" ? products.length : products.filter(p => p.category === c).length}</small></button>)}</div>
    <div className="filters"><label><Icon name="search" /><input value={query} onChange={e => setQuery(e.target.value)} placeholder="Buscar por nombre, modelo o código SKU..." /></label><div className="select-wrap"><Icon name="filter" /><select value={status} onChange={e => setStatus(e.target.value)}><option>Todos</option><option>Disponible</option><option>Stock bajo</option><option>Agotado</option></select></div><button className="secondary" onClick={() => { setQuery(""); setCategory("Todos"); setStatus("Todos"); }}>Limpiar filtros</button></div>
    <article className="product-table panel">
      <div className="table-heading"><div><h2>{category === "Todos" ? "Todos los productos" : category}</h2><span>{filtered.length} referencias</span></div><span><Icon name="menu" size={18} /> Vista de tabla</span></div>
      <div className="table-scroll">
        <div className="table-row table-head"><span>PRODUCTO</span><span>SKU</span><span>CATEGORÍA</span><span>DISP.</span><span>RESERV.</span><span>ESTADO</span><span /></div>
        {filtered.map(p => <button className={`table-row ${statusFor(p) !== "Disponible" ? "attention" : ""}`} key={p.id} onClick={() => openProduct(p.id)}>
          <span className="product-cell"><i><Icon name="box" /></i><b>{p.name}<small>{p.model} · {p.color}</small></b></span><span className="mono">{p.sku}</span><span>{p.category}</span><strong>{p.available}</strong><span>{p.reserved}</span><StatusBadge status={statusFor(p)} /><span className="row-actions"><Icon name="eye" /><Icon name="chevron" size={18} /></span>
        </button>)}
        {!filtered.length && <div className="empty-state"><Icon name="search" size={34} /><h3>No encontramos productos</h3><p>Prueba con otro nombre, modelo, SKU o cambia los filtros.</p><button className="link" onClick={() => { setQuery(""); setCategory("Todos"); setStatus("Todos"); }}>Restablecer búsqueda</button></div>}
      </div>
    </article>
  </>;
}

function ProductDetail({ product, back, openMovement, history }: { product: Product; back: () => void; openMovement: (id: number, type?: MovementType) => void; history: Movement[] }) {
  const status = statusFor(product);
  return <>
    <Breadcrumb items={["Inventario", product.name]} />
    <div className="page-title-row"><div><button className="back-link" onClick={back}><Icon name="back" />Volver al inventario</button><h1>Detalle del producto</h1><p>Consulta las existencias y la trazabilidad de esta referencia.</p></div><button className="primary" onClick={() => openMovement(product.id)}><Icon name="plus" />Registrar movimiento</button></div>
    <div className="detail-grid">
      <article className="panel product-card">
        <div className="product-card-top"><span>APPLE / {product.category.toUpperCase()}</span><StatusBadge status={status} /></div>
        <div className="product-photo"><img src="/assets/iphone-studio.jpg" alt={`Vista de ${product.name}`} /></div>
        <h2>{product.name}</h2><p>{product.model} · {product.color}</p>
        <dl><div><dt>SKU</dt><dd className="mono">{product.sku}</dd></div><div><dt>Modelo</dt><dd>A3102</dd></div><div><dt>Categoría</dt><dd>{product.category}</dd></div><div><dt>Color</dt><dd>{product.color}</dd></div><div><dt>Precio de venta (USD)</dt><dd>${product.price.toLocaleString("en-US")}.00</dd></div><div><dt>Garantía</dt><dd>12 meses</dd></div></dl>
      </article>
      <div className="detail-main">
        <article className="panel stock-panel"><div className="panel-title"><div><h2>Existencias actuales</h2><p>Actualizadas hace unos segundos</p></div></div><div className="stock-numbers"><div><strong>{product.available + product.reserved}</strong><span>Total físico</span></div><div className="blue-text"><strong>{product.available}</strong><span>Disponibles</span></div><div><strong>{product.reserved}</strong><span>Reservadas</span></div><div className="amber-text"><strong>{Math.min(2, product.available)}</strong><span>En revisión</span></div></div><div className="movement-shortcuts"><span>Actualizar existencias:</span><button className="entry" onClick={() => openMovement(product.id, "Entrada")}><Icon name="plus" />Registrar entrada</button><button className="exit" onClick={() => openMovement(product.id, "Salida")}><Icon name="arrows" />Registrar salida</button></div></article>
        <article className="panel location-panel"><div className="panel-title"><h2>Distribución por ubicación</h2><span className="link">2 ubicaciones</span></div><div className="location-head"><span>UBICACIÓN</span><span>DISP.</span><span>RESERV.</span><span>TOTAL</span></div><div className="location-row"><span><Icon name="home" /><b>Tienda central<small>Vitrina A · Estante 02</small></b></span><span>{Math.ceil(product.available * .45)}</span><span>{Math.ceil(product.reserved / 2)}</span><strong>{Math.ceil((product.available + product.reserved) * .45)}</strong></div><div className="location-row"><span><Icon name="box" /><b>Almacén principal<small>Zona A · Estante 03</small></b></span><span>{Math.floor(product.available * .55)}</span><span>{Math.floor(product.reserved / 2)}</span><strong>{Math.floor((product.available + product.reserved) * .55)}</strong></div></article>
        {status !== "Disponible" && <article className={`replenish ${status === "Agotado" ? "danger" : ""}`}><div><Icon name="alert" /><b>{status} · Reposición necesaria</b></div><p>{product.available} disponibles <span>Mínimo: {product.min} uds.</span><strong>Compra sugerida: {Math.max(product.min + 10 - product.available, product.min)} unidades</strong></p><div className="progress"><i style={{ width: `${Math.min((product.available / product.min) * 100, 100)}%` }} /></div><small>{product.available === 0 ? "No hay unidades disponibles para venta." : `Faltan ${product.min - product.available} unidades para alcanzar el mínimo.`}</small></article>}
      </div>
    </div>
    <MovementHistory history={history} />
  </>;
}

function MovementHistory({ history, products, openProduct }: { history: Movement[]; products?: Product[]; openProduct?: (id: number) => void }) {
  return <article className="panel history-panel">
    <div className="panel-title"><div><h2>Historial de movimientos</h2><p>{history.length} registros · Entradas y salidas en orden cronológico</p></div></div>
    {history.length === 0 ? <p className="px-6 pb-6 text-sm text-slate-700">No hay movimientos para mostrar.</p> :
      <div className="overflow-x-auto" role="region" aria-label="Registros de movimientos" tabIndex={0}>
        <div className="min-w-[600px]">
          <div className="history-head"><span className="text-xs">{products ? "MOVIMIENTO / PRODUCTO" : "MOVIMIENTO"}</span><span className="text-xs">MOTIVO</span><span className="text-xs">FECHA</span><span className="text-xs">CANTIDAD</span></div>
          {history.map(m => {
            const product = products?.find(p => p.id === m.productId);
            return <div className="history-row gap-3 py-2 text-sm" key={m.id}>
              <span><i className={`shrink-0 ${m.amount > 0 ? "in" : "out"}`}><Icon name="arrows" /></i><b>
                {product && openProduct ? <button className="link min-h-11 text-left" onClick={() => openProduct(m.productId)}>{product.name}</button> : `${movementType(m.amount)} de inventario`}
                <small className="text-sm">{product && `${movementType(m.amount)} · `}MOV-{m.id}</small>
              </b></span>
              <span>{m.reason}</span><time dateTime={m.date}>{movementDate.format(new Date(m.date))}</time><strong className={m.amount > 0 ? "positive" : "negative"}>{signed(m.amount)}</strong>
            </div>;
          })}
        </div>
      </div>}
  </article>;
}

function Movements({ history, products, openMovement, openProduct }: { history: Movement[]; products: Product[]; openMovement: () => void; openProduct: (id: number) => void }) {
  const [query, setQuery] = useState("");
  const [type, setType] = useState("");
  const filtered = history.filter(m => {
    const product = products.find(p => p.id === m.productId);
    return (!type || movementType(m.amount) === type)
      && `${product?.name} ${product?.sku} ${m.reason} MOV-${m.id}`.toLowerCase().includes(query.trim().toLowerCase());
  });
  return <>
    <Breadcrumb items={["Movimientos"]} />
    <div className="page-title-row"><div><h1>Movimientos</h1><p>Consulta las entradas y salidas de todos los productos.</p></div><button className="primary" onClick={openMovement}><Icon name="plus" />Registrar movimiento</button></div>
    <div className="flex flex-wrap gap-3">
      <input className="max-w-md flex-1 basis-60" aria-label="Buscar movimientos" placeholder="Buscar por producto, SKU o motivo" value={query} onChange={e => setQuery(e.target.value)} />
      <select className="max-w-52" aria-label="Tipo de movimiento" value={type} onChange={e => setType(e.target.value)}><option value="">Todos los tipos</option><option>Entrada</option><option>Salida</option></select>
    </div>
    <MovementHistory history={filtered} products={products} openProduct={openProduct} />
  </>;
}

const suppliers = [
  { name: "Andes Distribución", categories: ["iPhone", "iPad"], email: "pedidos@andes.example" },
  { name: "Pacífico Tecnología", categories: ["MacBook", "iMac"], email: "ventas@pacifico.example" },
  { name: "Nexo Accesorios", categories: ["Apple Watch", "AirPods", "Accesorios"], email: "contacto@nexo.example" },
];

function Suppliers({ products, openProduct }: { products: Product[]; openProduct: (id: number) => void }) {
  const [query, setQuery] = useState("");
  const visible = suppliers.filter(s => `${s.name} ${s.categories.join(" ")} ${s.email}`.toLowerCase().includes(query.trim().toLowerCase()));
  return <>
    <Breadcrumb items={["Proveedores"]} />
    <div className="page-title-row"><div><h1>Proveedores</h1><p>Directorio ficticio de proveedores y sus productos.</p></div></div>
    <input className="mb-6 max-w-md" aria-label="Buscar proveedores" placeholder="Buscar por proveedor o categoría" value={query} onChange={e => setQuery(e.target.value)} />
    <div className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,245px),1fr))] gap-5">
      {visible.map(s => <article className="panel p-5" key={s.name}>
        <div className="panel-title"><div><h2>{s.name}</h2><p>{s.categories.join(" · ")}</p></div><span className="product-icon shrink-0"><Icon name="box" /></span></div>
        <p className="my-4 wrap-anywhere text-sm text-slate-700">{s.email}</p>
        <h3 className="text-sm font-semibold">Productos</h3>
        <ul className="mt-1 divide-y divide-slate-200">{products.filter(p => s.categories.includes(p.category)).map(p => <li key={p.id}><button className="link min-h-11 w-full text-left text-sm" onClick={() => openProduct(p.id)}>{p.name} →</button></li>)}</ul>
      </article>)}
    </div>
    {!visible.length && <p className="panel p-5 text-sm text-slate-700">No hay proveedores que coincidan con tu búsqueda.</p>}
  </>;
}

function Reports({ products, history }: { products: Product[]; history: Movement[] }) {
  const [range, setRange] = useState("7");
  const start = range === "all" ? -Infinity : +daysAgo(Number(range) - 1);
  const filtered = history.filter(m => Date.parse(m.date) >= start);
  const { entries, exits } = movementTotals(filtered);
  const rows = categories.slice(1).map(category => {
    const items = products.filter(p => p.category === category);
    const totals = movementTotals(filtered.filter(m => items.some(p => p.id === m.productId)));
    return { category, available: items.reduce((sum, p) => sum + p.available, 0), ...totals };
  });
  return <>
    <Breadcrumb items={["Reportes"]} />
    <div className="page-title-row"><div><h1>Reportes</h1><p>Consulta el balance de movimientos y el stock actual por categoría.</p></div><select aria-label="Periodo del reporte" className="max-w-52" value={range} onChange={e => setRange(e.target.value)}><option value="7">Últimos 7 días</option><option value="30">Últimos 30 días</option><option value="all">Todo el historial</option></select></div>
    <div className="metric-grid">
      {[{ label: "Unidades de entrada", value: fmt(entries), icon: "plus" }, { label: "Unidades de salida", value: fmt(exits), icon: "arrows" }, { label: "Balance neto", value: signed(entries - exits), icon: "trend" }, { label: "Movimientos registrados", value: fmt(filtered.length), icon: "box" }].map(metric =>
        <article key={metric.label}><span>{metric.label}</span><Icon name={metric.icon} /><strong>{metric.value}</strong></article>)}
    </div>
    <article className="panel">
      <div className="panel-title p-5"><div><h2>Resumen por categoría</h2><p>Entradas y salidas del periodo seleccionado. El stock refleja las existencias actuales.</p></div></div>
      <div className="overflow-x-auto" tabIndex={0} role="region" aria-label="Resumen por categoría">
        <table className="w-full min-w-[500px] text-left text-sm">
          <thead className="bg-slate-50"><tr>{["Categoría", "Entradas", "Salidas", "Stock disponible"].map(label => <th className="px-5 py-3" scope="col" key={label}>{label}</th>)}</tr></thead>
          <tbody>{rows.map(row => <tr className="border-t border-slate-200" key={row.category}><th className="px-5 py-3" scope="row">{row.category}</th><td className="px-5 py-3">{fmt(row.entries)}</td><td className="px-5 py-3">{fmt(row.exits)}</td><td className="px-5 py-3">{fmt(row.available)}</td></tr>)}</tbody>
        </table>
      </div>
    </article>
  </>;
}

const guideSteps = [
  ["Consulta el inventario", "Busca por producto, modelo o SKU. Abre una referencia para ver sus existencias y movimientos."],
  ["Registra una entrada o salida", "En Movimientos, elige el producto, la cantidad y el motivo. Confirma para actualizar el stock."],
  ["Revisa alertas y reportes", "La campana muestra las referencias por reponer. Reportes resume entradas y salidas por periodo."],
  ["Descarga el inventario", "Usa Exportar para descargar un CSV con las referencias que coinciden con tus filtros."],
];

function InfoDialog({ panel, products, close, openProduct }: { panel: HelpPanel; products: Product[]; close: () => void; openProduct: (id: number) => void }) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = dialogRef.current!;
    dialog.showModal();
    return () => dialog.close();
  }, []);
  const isGuide = panel === "guide";
  const alerts = products.filter(p => statusFor(p) !== "Disponible").sort((a, b) => a.available - b.available);
  return <dialog ref={dialogRef} className="modal m-auto max-w-[calc(100%-2rem)] backdrop:bg-slate-950/60 backdrop:backdrop-blur-xs" aria-labelledby="info-title"
    onCancel={e => { e.preventDefault(); close(); }} onClick={e => { if (e.target === e.currentTarget) close(); }}>
    <div className="modal-header"><div><span className="modal-icon shrink-0"><Icon name={isGuide ? "box" : "bell"} /></span><div><h2 id="info-title">{isGuide ? "Guía rápida de StockGo" : "Notificaciones"}</h2><p>{isGuide ? "Cómo usar las funciones principales." : "Alertas de stock actualizadas con cada movimiento."}</p></div></div><button autoFocus className="icon-button min-h-11 min-w-11" aria-label="Cerrar" onClick={close}><Icon name="close" /></button></div>
    <div className="modal-body">
      {isGuide ? <>
        <ol className="mt-4 list-decimal space-y-4 pl-5 text-sm">{guideSteps.map(([title, description]) => <li key={title}><strong>{title}</strong><p className="mt-1 text-slate-700">{description}</p></li>)}</ol>
        <p className="mt-5 rounded-lg bg-slate-100 p-3 text-sm text-slate-700">El stock y los movimientos se guardan en este navegador, no se comparten entre dispositivos.</p>
      </> : alerts.length ? <ul className="divide-y divide-slate-200">{alerts.map(p => <li key={p.id}>
        <button className="flex min-h-11 w-full flex-wrap items-center justify-between gap-2 rounded-md py-3 text-left hover:bg-slate-50" onClick={() => { close(); openProduct(p.id); }}>
          <span className="grid gap-1"><strong>{p.name}</strong><span className="text-sm text-slate-700">{fmt(p.available)} disponibles · Mínimo: {p.min}</span></span><StatusBadge status={statusFor(p)} />
        </button>
      </li>)}</ul> : <p className="pt-4 text-sm text-slate-700">No hay alertas de reposición.</p>}
    </div>
  </dialog>;
}

function MovementModal({ products, selectedId, initialType, close, confirm }: { products: Product[]; selectedId?: number; initialType?: MovementType; close: () => void; confirm: (id: number, type: MovementType, amount: number, reason: string) => void }) {
  const [id, setId] = useState(selectedId || products[0].id);
  const [type, setType] = useState<MovementType>(initialType || "Entrada");
  const [amount, setAmount] = useState(1);
  const [reason, setReason] = useState("");
  const [error, setError] = useState("");
  const product = products.find(p => p.id === id)!;

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (!Number.isSafeInteger(amount) || amount <= 0) return setError("Ingresa una cantidad entera mayor que cero.");
    if (type === "Entrada" && !Number.isSafeInteger(product.available + amount)) return setError("La cantidad supera el límite permitido.");
    if (type === "Salida" && amount > product.available) return setError(`La salida no puede superar las ${product.available} unidades disponibles.`);
    if (!reason.trim()) return setError("Selecciona o escribe el motivo del movimiento.");
    confirm(id, type, amount, reason);
  };
  return <div className="modal-backdrop" role="presentation" onMouseDown={e => { if (e.currentTarget === e.target) close(); }}>
    <form className="modal" role="dialog" aria-modal="true" aria-labelledby="movement-title" onSubmit={submit}>
      <div className="modal-header"><div><span className="modal-icon"><Icon name="arrows" /></span><div><h2 id="movement-title">Registrar movimiento</h2><p>Actualiza las existencias de manera segura.</p></div></div><button type="button" className="icon-button" onClick={close} aria-label="Cerrar"><Icon name="close" /></button></div>
      <div className="modal-body">
        {error && <div className="form-error" role="alert"><Icon name="alert" size={18} />{error}</div>}
        <label>Producto<select value={id} onChange={e => { setId(Number(e.target.value)); setError(""); }}>{products.map(p => <option key={p.id} value={p.id}>{p.name} · {p.sku}</option>)}</select></label>
        <div className="current-stock"><span>Existencias disponibles</span><strong>{product.available} unidades</strong></div>
        <fieldset><legend>Tipo de movimiento</legend><div className="movement-types"><button type="button" className={type === "Entrada" ? "selected entry" : ""} onClick={() => { setType("Entrada"); setError(""); }}><Icon name="plus" /><span><b>Entrada</b><small>Aumenta las existencias</small></span></button><button type="button" className={type === "Salida" ? "selected exit" : ""} onClick={() => { setType("Salida"); setError(""); }}><Icon name="arrows" /><span><b>Salida</b><small>Reduce las existencias</small></span></button></div></fieldset>
        <label>Cantidad<input min="1" step="1" type="number" value={amount} onChange={e => { setAmount(Number(e.target.value)); setError(""); }} /></label>
        <label>Motivo<select value={reason} onChange={e => { setReason(e.target.value); setError(""); }}><option value="">Selecciona un motivo</option><option>Recepción de proveedor</option><option>Venta en tienda</option><option>Devolución de cliente</option><option>Ajuste por inventario físico</option><option>Producto dañado</option></select></label>
        <div className="impact"><Icon name="check" /><div><b>Existencias después del movimiento</b><span>{product.available} {type === "Entrada" ? "+" : "−"} {amount || 0} = <strong>{type === "Entrada" ? product.available + (amount || 0) : product.available - (amount || 0)} unidades</strong></span></div></div>
      </div>
      <div className="modal-footer"><button type="button" className="secondary" onClick={close}>Cancelar</button><button type="submit" className="primary">Confirmar {type.toLowerCase()}</button></div>
    </form>
  </div>;
}

export default function App() {
  const [page, setPage] = useState<Page>("login");
  const [{ products, history }, setInventory] = useState(loadInventory);
  const [selectedId, setSelectedId] = useState(1);
  const [modal, setModal] = useState<{ id?: number; type?: MovementType } | null>(null);
  const [helpPanel, setHelpPanel] = useState<HelpPanel | null>(null);
  const [toast, setToast] = useState("");
  const [storageWarning, setStorageWarning] = useState(false);
  const toastTimer = useRef<number | undefined>(undefined);
  useEffect(() => () => window.clearTimeout(toastTimer.current), []);

  const navigate = (next: Page) => { setPage(next); window.scrollTo({ top: 0, behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" }); };
  const openProduct = (id: number) => { setSelectedId(id); navigate("detail"); };
  const confirmMovement = (id: number, type: MovementType, amount: number, reason: string) => {
    const delta = type === "Entrada" ? amount : -amount;
    const next = {
      products: products.map(p => p.id === id ? { ...p, available: p.available + delta } : p),
      history: [{ id: (history[0]?.id ?? 2051) + 1, productId: id, reason, amount: delta, date: new Date().toISOString() }, ...history],
    };
    setInventory(next);
    try {
      localStorage.setItem(storageKey, JSON.stringify({ stock: Object.fromEntries(next.products.map(p => [p.id, p.available])), history: next.history }));
      setStorageWarning(false);
    } catch {
      setStorageWarning(true);
    }
    setModal(null);
    setToast(`${type} registrada correctamente. Las existencias se actualizaron en ${Math.abs(delta)} unidades.`);
    window.clearTimeout(toastTimer.current);
    toastTimer.current = window.setTimeout(() => setToast(""), 4500);
  };

  if (page === "login") return <Login onLogin={() => navigate("dashboard")} />;
  const selected = products.find(p => p.id === selectedId) || products[0];
  return <Shell page={page} navigate={navigate} logout={() => setPage("login")} openHelp={setHelpPanel} productCount={products.length}>
    {storageWarning && <p className="mb-4 rounded-lg border border-amber-300 bg-amber-50 p-3 text-sm text-amber-950" role="alert">No se pudieron guardar los cambios en este navegador. Se perderán al recargar.</p>}
    {page === "dashboard" && <Dashboard products={products} history={history} openProduct={openProduct} openMovement={() => setModal({})} goInventory={() => navigate("inventory")} goReports={() => navigate("reports")} />}
    {page === "inventory" && <Inventory products={products} openProduct={openProduct} openMovement={(id) => setModal({ id })} />}
    {page === "detail" && <ProductDetail product={selected} back={() => navigate("inventory")} openMovement={(id, type) => setModal({ id, type })} history={history.filter(m => m.productId === selected.id)} />}
    {page === "movements" && <Movements history={history} products={products} openProduct={openProduct} openMovement={() => setModal({})} />}
    {page === "suppliers" && <Suppliers products={products} openProduct={openProduct} />}
    {page === "reports" && <Reports products={products} history={history} />}
    {helpPanel && <InfoDialog panel={helpPanel} products={products} close={() => setHelpPanel(null)} openProduct={openProduct} />}
    {modal && <MovementModal products={products} selectedId={modal.id} initialType={modal.type} close={() => setModal(null)} confirm={confirmMovement} />}
    {toast && <div className="toast" role="status"><span><Icon name="check" /></span><div><b>Movimiento completado</b><p>{toast}</p></div><button onClick={() => setToast("")}><Icon name="close" size={18} /></button></div>}
  </Shell>;
}

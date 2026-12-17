import React, { useEffect, useMemo, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { Activity, ArrowDownRight, ArrowRight, ArrowUpRight, BookOpenCheck, ChevronDown, CircleHelp, ClipboardList, GraduationCap, LayoutDashboard, Menu, Plus, Search, Settings2, ShieldAlert, Sparkles, Trash2, Users, X } from 'lucide-react';
import { Area, AreaChart, Bar, BarChart, CartesianGrid, Cell, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import './styles.css';

const API = import.meta.env.VITE_API_URL || 'http://localhost:8000/api';
async function call(path, options = {}) {
  const response = await fetch(`${API}${path}`, { ...options, headers: { 'Content-Type': 'application/json', ...(options.headers || {}) } });
  if (!response.ok) { let message = `Request failed (${response.status})`; try { message = (await response.json()).detail || message; } catch {} throw new Error(message); }
  if (response.status === 204) return null;
  return response.json();
}
const nav = [
  { id: 'dashboard', label: 'Overview', icon: LayoutDashboard },
  { id: 'students', label: 'Students', icon: Users },
  { id: 'analytics', label: 'Analytics', icon: Activity },
  { id: 'history', label: 'Prediction history', icon: ClipboardList },
  { id: 'model', label: 'Model performance', icon: Sparkles },
];
const emptyStudent = { student_code: '', course: 'Math', school: 'GP', sex: 'F', age: 17, address: 'U', famsize: 'GT3', pstatus: 'T', medu: 2, fedu: 2, mjob: 'other', fjob: 'other', reason: 'course', guardian: 'mother', traveltime: 1, studytime: 2, failures: 0, schoolsup: false, famsup: true, paid: false, activities: false, nursery: true, higher: true, internet: true, romantic: false, famrel: 4, freetime: 3, goout: 3, dalc: 1, walc: 1, health: 3, absences: 0, g1: 10, g2: 10 };
const pct = (n) => n == null ? '—' : `${Math.round(n * 100)}%`;
const studentFields = [
  { title: 'Identity & course', fields: [
    ['student_code','Student ID','text'], ['course','Course',['Math','Portuguese']], ['school','School',['GP','MS']],
    ['sex','Sex',['F','M']], ['age','Age',15,22], ['address','Home area',['U','R']], ['famsize','Family size',['LE3','GT3']],
    ['pstatus','Parents live together?',['T','A']], ['medu','Mother education (0–4)',0,4], ['fedu','Father education (0–4)',0,4]
  ]},
  { title: 'Study & support', fields: [
    ['mjob','Mother occupation',['teacher','health','services','at_home','other']], ['fjob','Father occupation',['teacher','health','services','at_home','other']],
    ['reason','School choice reason',['home','reputation','course','other']], ['guardian','Guardian',['mother','father','other']],
    ['traveltime','Travel time (1–4)',1,4], ['studytime','Study time (1–4)',1,4], ['failures','Past class failures (0–4)',0,4],
    ['schoolsup','School support','bool'], ['famsup','Family support','bool'], ['paid','Paid classes','bool'], ['activities','Activities','bool'],
    ['nursery','Attended nursery','bool'], ['higher','Plans higher education','bool'], ['internet','Internet at home','bool'], ['romantic','In a relationship','bool']
  ]},
  { title: 'Wellbeing & attendance', fields: [
    ['famrel','Family relationship (1–5)',1,5], ['freetime','Free time (1–5)',1,5], ['goout','Social activity (1–5)',1,5],
    ['dalc','Weekday alcohol (1–5)',1,5], ['walc','Weekend alcohol (1–5)',1,5], ['health','Health (1–5)',1,5], ['absences','Absences (0–93)',0,93]
  ]},
  { title: 'Previous period grades', fields: [['g1','G1 · First period (0–20)',0,20], ['g2','G2 · Second period (0–20)',0,20]] }
];

function App() {
  const [page, setPage] = useState('dashboard');
  const [dashboard, setDashboard] = useState(null);
  const [students, setStudents] = useState({ items: [], total: 0 });
  const [history, setHistory] = useState([]);
  const [analytics, setAnalytics] = useState(null);
  const [metrics, setMetrics] = useState([]);
  const [search, setSearch] = useState('');
  const [course, setCourse] = useState('');
  const [modal, setModal] = useState(null);
  const [form, setForm] = useState(emptyStudent);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');
  const [connected, setConnected] = useState(false);
  const [pageNum, setPageNum] = useState(1);

  async function refreshAll() {
    try {
      const [d, s, h, a, m, health] = await Promise.all([
        call('/dashboard'), call(`/students?page=${pageNum}&limit=25&search=${encodeURIComponent(search)}&course=${course}`),
        call('/predictions?limit=100'), call('/analytics'), call('/model/metrics?limit=20'), call('/health')
      ]);
      setDashboard(d); setStudents(s); setHistory(h); setAnalytics(a); setMetrics(m); setConnected(health.status === 'ok'); setError('');
    } catch (e) { setConnected(false); setError(e.message); }
  }
  useEffect(() => { refreshAll(); }, [pageNum, search, course]);
  useEffect(() => { if (notice) { const timer = setTimeout(() => setNotice(''), 3600); return () => clearTimeout(timer); } }, [notice]);

  async function saveStudent(e) {
    e.preventDefault(); setBusy(true);
    try {
      const body = { ...form, age: Number(form.age), studytime: Number(form.studytime), failures: Number(form.failures), absences: Number(form.absences), g1: Number(form.g1), g2: Number(form.g2), medu: Number(form.medu), fedu: Number(form.fedu) };
      await call(modal?.id ? `/students/${modal.id}` : '/students', { method: modal?.id ? 'PUT' : 'POST', body: JSON.stringify(body) });
      setModal(null); setNotice(modal?.id ? 'Student details updated' : 'Student added to your roster'); await refreshAll();
    } catch (e) { setError(e.message); } finally { setBusy(false); }
  }
  function editStudent(s) { const { id, source, created_at, updated_at, g3, ...values } = s; setForm(values); setModal({ id }); }
  async function removeStudent(s) {
    if (!window.confirm(`Delete student ${s.student_code}? Saved prediction history remains available.`)) return;
    try { await call(`/students/${s.id}`, { method: 'DELETE' }); setNotice('Student removed'); await refreshAll(); } catch (e) { setError(e.message); }
  }
  async function predict(s) {
    setBusy(true);
    try { const result = await call(`/students/${s.id}/predict`, { method: 'POST' }); setNotice(`${s.student_code}: ${result.classification === 'pass' ? 'Likely to pass' : 'At risk'} · ${pct(result.pass_probability)} pass probability`); await refreshAll(); }
    catch (e) { setError(e.message); } finally { setBusy(false); }
  }
  async function train() {
    setBusy(true);
    try { const result = await call('/model/train', { method: 'POST' }); setNotice(`Training complete · ${result.winner.model_name} selected from a held-out test set`); await refreshAll(); }
    catch (e) { setError(e.message); } finally { setBusy(false); }
  }
  function newStudent() { setForm({ ...emptyStudent }); setModal({}); }

  const title = nav.find(x => x.id === page)?.label || 'Overview';
  return <div className="app-shell">
    <aside className="sidebar">
      <div className="brand"><div className="brand-mark"><GraduationCap size={19} /></div><div><b>atlas</b><small>STUDENT INTELLIGENCE</small></div></div>
      <div className="workspace-label">WORKSPACE</div>
      <div className="workspace"><span className="workspace-dot">S</span><span>Academic workspace</span></div>
      <div className="nav-group"><span className="workspace-label">MANAGE</span>{nav.map(item => { const Icon = item.icon; return <button key={item.id} className={`nav-item ${page === item.id ? 'active' : ''}`} onClick={() => setPage(item.id)}><Icon size={17} strokeWidth={1.8} /><span>{item.label}</span>{item.id === 'students' && <span className="nav-count">{dashboard?.students ?? '—'}</span>}</button>; })}</div>
      <div className="sidebar-bottom"><div className="help-card"><div className="help-icon"><CircleHelp size={16} /></div><b>Need a hand?</b><p>Explore the insights guide to get more from your data.</p><button onClick={() => setPage('model')}>View guide <ArrowRight size={13} /></button></div><div className="profile"><div className="avatar">ZI</div><div className="profile-text"><b>Ziad Ibrahim</b><span>Academic analyst</span></div></div></div>
    </aside>

    <main className="main-area">
      <header className="topbar"><div className="crumb"><span>Workspace</span><span className="crumb-slash">/</span><b>{title}</b></div><div className="top-actions"><span className={`status-pill ${connected ? 'online' : 'offline'}`}><i />{connected ? 'Database connected' : 'Connecting'}</span><div className="top-date">MONDAY, DEC 14</div><div className="top-avatar">ZI</div></div></header>
      <div className="page-content">
        {error && <div className="error-banner"><ShieldAlert size={16} /><span>{error}</span><button onClick={() => setError('')}><X size={15} /></button></div>}
        {page === 'dashboard' && <Dashboard dashboard={dashboard} metrics={metrics} history={history} go={setPage} onNew={newStudent} />}
        {page === 'students' && <Students students={students} search={search} setSearch={v => { setPageNum(1); setSearch(v); }} course={course} setCourse={v => { setPageNum(1); setCourse(v); }} onNew={newStudent} onEdit={editStudent} onDelete={removeStudent} onPredict={predict} busy={busy} pageNum={pageNum} setPageNum={setPageNum} />}
        {page === 'analytics' && <Analytics analytics={analytics} students={dashboard?.students || 0} />}
        {page === 'history' && <History history={history} />}
        {page === 'model' && <Model metrics={metrics} onTrain={train} busy={busy} count={dashboard?.labeled_students || 0} />}
      </div>
    </main>
    {modal && <StudentModal form={form} setForm={setForm} onClose={() => setModal(null)} onSubmit={saveStudent} busy={busy} editing={!!modal.id} />}
    {notice && <div className="toast"><span className="toast-check">✓</span>{notice}</div>}
  </div>;
}

function PageHeading({ eyebrow, title, subtitle, action }) { return <div className="page-heading"><div><div className="eyebrow">{eyebrow}</div><h1>{title}</h1><p>{subtitle}</p></div>{action}</div>; }
function ActionButton({ children, onClick, secondary = false, disabled = false }) { return <button className={`button ${secondary ? 'button-secondary' : 'button-primary'}`} disabled={disabled} onClick={onClick}>{children}</button>; }
function MetricCard({ label, value, note, icon: Icon, tone = 'blue', trend }) { return <div className="metric-card"><div className="metric-top"><div className={`metric-icon ${tone}`}><Icon size={17} /></div>{trend && <span className="trend"><ArrowUpRight size={13} />{trend}</span>}</div><div className="metric-label">{label}</div><div className="metric-value">{value}</div><div className="metric-note">{note}</div></div>; }

function Dashboard({ dashboard, metrics, history, go, onNew }) {
  const latest = metrics[0];
  const chart = useMemo(() => [...history].reverse().slice(-12).map((p, i) => ({ name: new Date(p.created_at).toLocaleDateString(undefined, { month: 'short', day: 'numeric' }), likelihood: Math.round(p.pass_probability * 100), index: i + 1 })), [history]);
  return <>
    <PageHeading eyebrow="MONDAY, DECEMBER 14, 2026" title="Good morning, Ziad" subtitle="Here's a snapshot of how your students are doing." action={<ActionButton onClick={onNew}><Plus size={16} /> Add student</ActionButton>} />
    {(!dashboard || dashboard.labeled_students === 0) && <div className="setup-banner"><div className="setup-symbol"><BookOpenCheck size={19} /></div><div><b>Start with the real student dataset</b><p>Import the UCI Student Performance records into MongoDB, then train the first model.</p></div><ActionButton secondary onClick={() => go('model')}>Set up model <ArrowRight size={14} /></ActionButton></div>}
    <section className="metric-grid">
      <MetricCard label="Total students" value={dashboard?.students ?? '—'} note="Across both courses" icon={Users} tone="blue" />
      <MetricCard label="Pass likelihood" value={pct(dashboard?.pass_rate)} note="Among saved predictions" icon={BookOpenCheck} tone="green" />
      <MetricCard label="Predictions made" value={dashboard?.predictions ?? '—'} note="Saved to MongoDB" icon={Activity} tone="violet" />
      <MetricCard label="Model accuracy" value={latest ? pct(latest.accuracy) : '—'} note={latest ? `${latest.model_name} · held-out test` : 'Train a model to see results'} icon={Sparkles} tone="amber" />
    </section>
    <div className="content-grid dashboard-grid">
      <section className="panel chart-panel"><div className="panel-head"><div><h2>Recent pass probability</h2><p>Real saved predictions, newest 12</p></div><button className="text-action" onClick={() => go('history')}>View history <ArrowRight size={14} /></button></div>
        {chart.length ? <div className="chart-wrap"><ResponsiveContainer width="100%" height="100%"><AreaChart data={chart} margin={{ top: 12, right: 8, left: -18, bottom: 0 }}><defs><linearGradient id="blueFade" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#6787f5" stopOpacity={0.2} /><stop offset="100%" stopColor="#6787f5" stopOpacity={0} /></linearGradient></defs><CartesianGrid stroke="#edf0f4" vertical={false} /><XAxis dataKey="name" axisLine={false} tickLine={false} tick={{ fill: '#9ba3b1', fontSize: 11 }} dy={10} /><YAxis axisLine={false} tickLine={false} tick={{ fill: '#9ba3b1', fontSize: 11 }} tickFormatter={v => `${v}%`} domain={[0, 100]} /><Tooltip formatter={v => [`${v}%`, 'Pass probability']} contentStyle={{ borderRadius: 12, border: '1px solid #edf0f4', boxShadow: '0 8px 24px #1c294015' }} /><Area type="monotone" dataKey="likelihood" stroke="#6382ed" strokeWidth={2.5} fill="url(#blueFade)" activeDot={{ r: 5 }} /></AreaChart></ResponsiveContainer></div> : <EmptyState title="No prediction activity yet" text="Run a model prediction from the Students page. Results will appear here." />}
      </section>
      <section className="panel model-panel"><div className="panel-head"><div><h2>Model snapshot</h2><p>Latest held-out evaluation</p></div><span className="live-tag">● LIVE DATA</span></div>{latest ? <><div className="model-name-row"><span className="model-badge"><Sparkles size={15} /></span><div><b>{latest.model_name}</b><small>Tested on {latest.test_rows} students</small></div></div><div className="mini-metrics"><MiniMetric name="Accuracy" value={pct(latest.accuracy)} /><MiniMetric name="Precision" value={pct(latest.precision)} /><MiniMetric name="Recall" value={pct(latest.recall)} /><MiniMetric name="F1 score" value={pct(latest.f1_score)} /></div><button className="full-link" onClick={() => go('model')}>Explore model metrics <ArrowRight size={14} /></button></> : <EmptyState title="No model trained" text="Train and compare classifiers using the records in MongoDB." action={<button className="text-action" onClick={() => go('model')}>Go to model performance <ArrowRight size={14} /></button>} />}</section>
    </div>
    <section className="panel table-panel"><div className="panel-head"><div><h2>Latest predictions</h2><p>Your most recent student assessments</p></div><button className="text-action" onClick={() => go('history')}>See all <ArrowRight size={14} /></button></div><PredictionTable rows={history.slice(0, 5)} compact /></section>
  </>;
}
function MiniMetric({ name, value }) { return <div className="mini-metric"><span>{name}</span><b>{value}</b></div>; }
function EmptyState({ title, text, action }) { return <div className="empty-state"><div className="empty-mark"><Activity size={17} /></div><b>{title}</b><p>{text}</p>{action}</div>; }

function Students({ students, search, setSearch, course, setCourse, onNew, onEdit, onDelete, onPredict, busy, pageNum, setPageNum }) {
  return <><PageHeading eyebrow="STUDENT DIRECTORY" title="Students" subtitle="Manage your roster and run individual performance predictions." action={<ActionButton onClick={onNew}><Plus size={16} /> Add student</ActionButton>} />
    <section className="panel table-panel directory-panel"><div className="directory-toolbar"><div className="search-box"><Search size={16} /><input value={search} onChange={e => setSearch(e.target.value)} placeholder="Search by student ID..." /></div><select className="select-control" value={course} onChange={e => setCourse(e.target.value)}><option value="">All courses</option><option>Math</option><option>Portuguese</option></select><span className="result-count">{students.total} students</span></div>
      <div className="table-scroll"><table><thead><tr><th>STUDENT</th><th>COURSE</th><th>AGE</th><th>PREVIOUS GRADES</th><th>STATUS</th><th className="right">ACTIONS</th></tr></thead><tbody>{students.items.map(s => <tr key={s.id}><td><div className="student-cell"><span className="student-avatar">{s.student_code.slice(-2)}</span><div><b>{s.student_code}</b><small>{s.source === 'uci_student_performance' ? 'UCI dataset' : 'Manual entry'}</small></div></div></td><td><span className="course-chip">{s.course}</span></td><td>{s.age}</td><td><span className="grade-pair"><b>{s.g1}</b><i>/</i>{s.g2}</span></td><td>{s.g3 != null ? <span className={`status-chip ${s.g3 >= 10 ? 'pass' : 'risk'}`}>{s.g3 >= 10 ? 'Passed' : 'At risk'}</span> : <span className="muted">Not graded</span>}</td><td><div className="row-actions"><button className="small-action predict-action" disabled={busy} onClick={() => onPredict(s)}><Sparkles size={13} /> Predict</button><button className="icon-action" title="Edit student" onClick={() => onEdit(s)}>Edit</button><button className="icon-action danger" title="Delete student" onClick={() => onDelete(s)}><Trash2 size={14} /></button></div></td></tr>)}</tbody></table></div>
      {!students.items.length && <EmptyState title="No students found" text={search || course ? 'Try adjusting your search or course filter.' : 'Add a student or import the UCI data to populate the roster.'} />}
      <div className="table-footer"><span>Showing {students.items.length ? (pageNum - 1) * 25 + 1 : 0}–{Math.min(pageNum * 25, students.total)} of {students.total}</span><div><button disabled={pageNum <= 1} onClick={() => setPageNum(pageNum - 1)}>Previous</button><span className="page-number">{pageNum}</span><button disabled={pageNum * 25 >= students.total} onClick={() => setPageNum(pageNum + 1)}>Next</button></div></div>
    </section>
  </>;
}

function PredictionTable({ rows, compact = false }) { return <div className="table-scroll"><table><thead><tr><th>STUDENT</th><th>COURSE</th><th>PASS PROBABILITY</th><th>ASSESSMENT</th><th>MODEL</th><th>DATE</th></tr></thead><tbody>{rows.map(r => <tr key={r.id}><td><div className="student-cell"><span className="student-avatar">{r.student_code?.slice(-2) || '—'}</span><b>{r.student_code}</b></div></td><td><span className="course-chip">{r.course}</span></td><td><div className="prob-cell"><div className="prob-track"><i style={{ width: `${Math.round(r.pass_probability * 100)}%` }} /></div><b>{pct(r.pass_probability)}</b></div></td><td><span className={`status-chip ${r.classification === 'pass' ? 'pass' : 'risk'}`}>{r.classification === 'pass' ? 'Likely to pass' : 'At risk'}</span></td><td className="model-cell">{r.model_name}</td><td className="date-cell">{new Date(r.created_at).toLocaleDateString()}</td></tr>)}</tbody></table>{!rows.length && <EmptyState title="No saved predictions" text="Predictions will be stored here after they are generated." />}</div>; }
function History({ history }) { return <><PageHeading eyebrow="AUDIT TRAIL" title="Prediction history" subtitle="Every assessment is saved to MongoDB with its model and timestamp." /><section className="panel table-panel"><div className="panel-head"><div><h2>All saved assessments</h2><p>{history.length} predictions loaded</p></div><span className="live-tag">● MONGODB</span></div><PredictionTable rows={history} /></section></>; }

function Analytics({ analytics, students }) {
  const courseData = (analytics?.by_course || []).map(x => ({ course: x._id, 'Average grade': Number(x.average_grade || 0).toFixed(1), 'Pass rate': x.students ? Math.round(x.pass_count / x.students * 100) : 0, students: x.students }));
  const colors = ['#efa45c', '#6889f5', '#54bb95', '#936fe8'];
  const bandLabels = { 0: '0–4', 5: '5–9', 10: '10–14', 15: '15–20' };
  const bands = (analytics?.grade_distribution || []).map((x, i) => ({ band: bandLabels[x._id] || String(x._id), count: x.count, fill: colors[i % colors.length] }));
  const passPie = [{ name: 'Passed', value: (analytics?.by_course || []).reduce((a, x) => a + x.pass_count, 0), fill: '#53bd96' }, { name: 'Below threshold', value: Math.max(0, (analytics?.by_course || []).reduce((a, x) => a + x.students - x.pass_count, 0)), fill: '#f0a363' }].filter(x => x.value > 0);
  return <><PageHeading eyebrow="ACADEMIC INSIGHTS" title="Analytics" subtitle="Descriptive statistics calculated directly from labeled MongoDB records." /><div className="metric-grid analytics-stats"><MetricCard label="Students analyzed" value={students} note="Records with available history" icon={Users} tone="blue" /><MetricCard label="Courses tracked" value={courseData.length} note="Mathematics and Portuguese" icon={BookOpenCheck} tone="green" /><MetricCard label="Overall average" value={courseData.length ? (courseData.reduce((a, x) => a + Number(x['Average grade']) * x.students, 0) / Math.max(1, courseData.reduce((a, x) => a + x.students, 0))).toFixed(1) : '—'} note="Out of 20 · final grade" icon={Activity} tone="violet" /><MetricCard label="Pass threshold" value="10 / 20" note="UCI course grading scale" icon={ShieldAlert} tone="amber" /></div><div className="content-grid analytics-grid"><section className="panel chart-panel"><div className="panel-head"><div><h2>Grade distribution</h2><p>Count of labeled students across grade bands</p></div></div>{bands.length ? <div className="chart-wrap"><ResponsiveContainer width="100%" height="100%"><BarChart data={bands} margin={{ top: 10, right: 10, left: -18, bottom: 0 }}><CartesianGrid stroke="#edf0f4" vertical={false} /><XAxis dataKey="band" axisLine={false} tickLine={false} tick={{ fill: '#9ba3b1', fontSize: 11 }} /><YAxis axisLine={false} tickLine={false} tick={{ fill: '#9ba3b1', fontSize: 11 }} /><Tooltip /><Bar dataKey="count" radius={[6, 6, 0, 0]}>{bands.map((x, i) => <Cell key={i} fill={x.fill} />)}</Bar></BarChart></ResponsiveContainer></div> : <EmptyState title="No grade data yet" text="Import the dataset to compute real course statistics." />}</section><section className="panel chart-panel"><div className="panel-head"><div><h2>Outcomes</h2><p>Observed final grades, threshold 10 out of 20</p></div></div>{passPie.length ? <><div className="donut-wrap"><ResponsiveContainer width="100%" height="100%"><PieChart><Pie data={passPie} dataKey="value" nameKey="name" innerRadius={66} outerRadius={94} paddingAngle={4} stroke="none">{passPie.map((x, i) => <Cell key={i} fill={x.fill} />)}</Pie><Tooltip /></PieChart></ResponsiveContainer><div className="donut-center"><b>{passPie.reduce((a, x) => a + x.value, 0)}</b><span>students</span></div></div><div className="legend-row">{passPie.map(x => <span key={x.name}><i style={{ background: x.fill }} />{x.name}<b>{x.value}</b></span>)}</div></> : <EmptyState title="No outcomes to summarize" text="Final grades from the source dataset will appear here." />}</section></div><section className="panel chart-panel course-panel"><div className="panel-head"><div><h2>Course comparison</h2><p>Measured from existing student records</p></div></div><div className="table-scroll"><table><thead><tr><th>COURSE</th><th>STUDENTS</th><th>AVERAGE GRADE</th><th>PASS RATE</th></tr></thead><tbody>{courseData.map(x => <tr key={x.course}><td><span className="course-chip">{x.course}</span></td><td>{x.students}</td><td><b>{x['Average grade']}</b><span className="muted"> / 20</span></td><td>{x['Pass rate']}%</td></tr>)}</tbody></table>{!courseData.length && <p className="table-empty">Import labeled UCI records to view the comparison.</p>}</div></section></>;
}

function Model({ metrics, onTrain, busy, count }) {
  const latestByModel = Object.values(metrics.reduce((acc, m) => { if (!acc[m.model_name]) acc[m.model_name] = m; return acc; }, {}));
  const chart = latestByModel.map(m => ({ name: m.model_name, Accuracy: Number((m.accuracy * 100).toFixed(1)), Precision: Number((m.precision * 100).toFixed(1)), Recall: Number((m.recall * 100).toFixed(1)), 'F1 score': Number((m.f1_score * 100).toFixed(1)) }));
  const winner = metrics[0]?.model_name;
  return <><PageHeading eyebrow="MODEL LAB" title="Model performance" subtitle="Train and compare real classifiers using student documents pulled from MongoDB." action={<ActionButton onClick={onTrain} disabled={busy || count < 40}>{busy ? <span className="spinner" /> : <Sparkles size={16} />}{busy ? 'Training…' : 'Train & compare'}</ActionButton>} />
    <div className="setup-banner model-info"><div className="setup-symbol"><ShieldAlert size={18} /></div><div><b>Classification definition</b><p>A student passes when the observed final grade G3 is at least 10/20. At-risk means below 10/20. The model uses demographic, family, study, attendance, and prior-period grade features.</p></div><span className="threshold-tag">PASS ≥ 10 / 20</span></div>
    {count < 40 && <div className="inline-hint">{count} labeled students in MongoDB. Import the UCI dataset first (at least 40 labeled records are required to split and test reliably).</div>}
    <section className="metric-grid model-cards">{['Accuracy','Precision','Recall','F1 score'].map((k,i) => <MetricCard key={k} label={k} value={metrics[0] ? pct(metrics[0][['accuracy','precision','recall','f1_score'][i]]) : '—'} note={metrics[0] ? `${metrics[0].model_name} · latest run` : 'Calculated on unseen test data'} icon={[Activity, BookOpenCheck, ShieldAlert, Sparkles][i]} tone={['blue','green','violet','amber'][i]} />)}</section>
    <div className="content-grid analytics-grid"><section className="panel chart-panel"><div className="panel-head"><div><h2>Classifier comparison</h2><p>Latest held-out scores · percentage</p></div>{winner && <span className="winner-tag">★ {winner} selected</span>}</div>{chart.length ? <div className="chart-wrap"><ResponsiveContainer width="100%" height="100%"><BarChart data={chart} margin={{ top: 10, right: 8, left: -18, bottom: 0 }}><CartesianGrid stroke="#edf0f4" vertical={false} /><XAxis dataKey="name" axisLine={false} tickLine={false} tick={{ fill: '#738092', fontSize: 11 }} /><YAxis domain={[0,100]} axisLine={false} tickLine={false} tickFormatter={v=>`${v}%`} tick={{ fill:'#9ba3b1',fontSize:11 }} /><Tooltip formatter={v=>`${v}%`} /><Bar dataKey="Accuracy" fill="#6787f5" radius={[5,5,0,0]} /><Bar dataKey="Precision" fill="#55bb96" radius={[5,5,0,0]} /><Bar dataKey="Recall" fill="#9777e9" radius={[5,5,0,0]} /><Bar dataKey="F1 score" fill="#efa45c" radius={[5,5,0,0]} /></BarChart></ResponsiveContainer></div> : <EmptyState title="No evaluation results yet" text="Training compares Logistic Regression and Random Forest on a stratified hold-out set from MongoDB." />}</section>
    <section className="panel protocol-panel"><div className="panel-head"><div><h2>Evaluation protocol</h2><p>How the reported scores are produced</p></div></div><ol className="protocol-list"><li><span>01</span><div><b>Load from MongoDB</b><p>Only student documents with an observed G3 final grade enter training.</p></div></li><li><span>02</span><div><b>Preprocess inside a pipeline</b><p>Median/mode imputation, numeric scaling and one-hot encoding.</p></div></li><li><span>03</span><div><b>Stratified 80 / 20 split</b><p>Fixed seed 42; test labels stay unseen during fitting.</p></div></li><li><span>04</span><div><b>Compare and persist</b><p>Metrics go to MongoDB; best F1 model is saved for inference.</p></div></li></ol></section></div>
    <section className="panel table-panel"><div className="panel-head"><div><h2>Evaluation runs</h2><p>Metrics recorded after each training run</p></div></div><div className="table-scroll"><table><thead><tr><th>MODEL</th><th>ACCURACY</th><th>PRECISION</th><th>RECALL</th><th>F1 SCORE</th><th>TRAIN / TEST</th><th>EVALUATED</th></tr></thead><tbody>{metrics.map(m=><tr key={`${m.id}-${m.model_name}`}><td><b>{m.model_name}</b></td><td>{pct(m.accuracy)}</td><td>{pct(m.precision)}</td><td>{pct(m.recall)}</td><td><b>{pct(m.f1_score)}</b></td><td>{m.train_rows} / {m.test_rows}</td><td className="date-cell">{new Date(m.evaluated_at).toLocaleString()}</td></tr>)}</tbody></table>{!metrics.length && <p className="table-empty">No measured runs yet. Train after importing the UCI dataset.</p>}</div></section>
  </>;
}

function StudentModal({ form, setForm, onClose, onSubmit, busy, editing }) {
  const set = (key, value) => setForm(current => ({ ...current, [key]: value }));
  function renderField(field) {
    const [key,label,type,maximum] = field;
    const value = form[key] ?? (key === 'student_code' ? '' : '');
    if (type === 'bool') return <label key={key} className="check-field"><span>{label}</span><input type="checkbox" checked={!!value} onChange={e=>set(key,e.target.checked)} /></label>;
    if (Array.isArray(type)) return <label key={key}>{label}<select value={value} onChange={e=>set(key,e.target.value)}>{type.map(option=><option key={option} value={option}>{option}</option>)}</select></label>;
    return <label key={key} className={key === 'student_code' ? 'wide' : ''}>{label}<input required={key === 'student_code' || key === 'age'} maxLength={key === 'student_code' ? 40 : undefined} type={type === 'text' ? 'text' : 'number'} min={type === 'text' ? undefined : type} max={type === 'text' ? undefined : maximum} value={value} onChange={e=>set(key,e.target.value)} placeholder={key === 'student_code' ? 'e.g. STU-2026-014' : undefined} /></label>;
  }
  return <div className="modal-backdrop" onMouseDown={e => { if(e.target === e.currentTarget) onClose(); }}><form className="modal" onSubmit={onSubmit}><div className="modal-head"><div><div className="eyebrow">STUDENT DIRECTORY</div><h2>{editing ? 'Edit student' : 'Add a student'}</h2><p>Enter the student information used by the performance model.</p></div><button type="button" className="icon-action" onClick={onClose}><X size={18}/></button></div><div className="modal-scroll">{studentFields.map(group=><section className="form-section" key={group.title}><h3>{group.title}</h3><div className="form-grid">{group.fields.map(renderField)}</div></section>)}</div><div className="modal-foot"><button type="button" className="button button-secondary" onClick={onClose}>Cancel</button><button className="button button-primary" disabled={busy}>{busy ? 'Saving…' : editing ? 'Save changes' : 'Add student'}</button></div></form></div>;
}

createRoot(document.getElementById('root')).render(<App />);

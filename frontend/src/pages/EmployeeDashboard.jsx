import { useCallback, useEffect, useMemo, useState } from 'react';
import api from '../api/axios';
import { useAuth } from '../context/useAuth';
import { Icon } from '../components/Icons';
import StatusBadge from '../components/StatusBadge';
import LoadingState from '../components/LoadingState';

const formatTime = (value) => {
  if (!value) return '—';
  return new Date(value).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' });
};

const formatDate = (value) => {
  if (!value) return '—';
  const date = new Date(`${value}T00:00:00`);
  return date.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
};

const getErrorMessage = (error, fallback) => error.response?.data?.message || fallback;

export default function EmployeeDashboard() {
  const { user } = useAuth();
  const [today, setToday] = useState(null);
  const [history, setHistory] = useState([]);
  const [summary, setSummary] = useState(null);
  const [leaves, setLeaves] = useState([]);
  const [leaveForm, setLeaveForm] = useState({ fromDate: '', toDate: '', reason: '' });
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState({ type: '', text: '' });

  const loadAll = useCallback(async () => {
    const [todayRes, historyRes, summaryRes, leaveRes] = await Promise.all([
      api.get('/attendance/today'),
      api.get('/attendance/history'),
      api.get('/dashboard/employee'),
      api.get('/leave/my'),
    ]);

    setToday(todayRes.data.attendance);
    setHistory(historyRes.data.records || []);
    setSummary(summaryRes.data);
    setLeaves(leaveRes.data.leaves || []);
  }, []);

  useEffect(() => {
    let active = true;

    const fetchData = async () => {
      try {
        await loadAll();
      } catch (error) {
        if (active) setMessage({ type: 'error', text: getErrorMessage(error, 'Unable to load dashboard data.') });
      } finally {
        if (active) setLoading(false);
      }
    };

    fetchData();
    return () => { active = false; };
  }, [loadAll]);

  const runAttendanceAction = async (endpoint, successMessage) => {
    setBusy(true);
    setMessage({ type: '', text: '' });

    try {
      await api.post(endpoint);
      await loadAll();
      setMessage({ type: 'success', text: successMessage });
    } catch (error) {
      setMessage({ type: 'error', text: getErrorMessage(error, 'Attendance update failed.') });
    } finally {
      setBusy(false);
    }
  };

  const handleLeaveSubmit = async (event) => {
    event.preventDefault();
    setBusy(true);
    setMessage({ type: '', text: '' });

    try {
      await api.post('/leave/apply', leaveForm);
      setLeaveForm({ fromDate: '', toDate: '', reason: '' });
      await loadAll();
      setMessage({ type: 'success', text: 'Leave request submitted successfully.' });
    } catch (error) {
      setMessage({ type: 'error', text: getErrorMessage(error, 'Unable to submit leave request.') });
    } finally {
      setBusy(false);
    }
  };

  const attendanceRate = useMemo(() => {
    const marked = (summary?.summary?.Present || 0) + (summary?.summary?.Late || 0) + (summary?.summary?.['Half-day'] || 0);
    if (!marked) return 0;
    const present = (summary?.summary?.Present || 0) + (summary?.summary?.Late || 0);
    return Math.round((present / marked) * 100);
  }, [summary]);

  if (loading) return <LoadingState />;

  return (
    <div className="dashboard-page">
      <section className="page-heading employee-heading">
        <div>
          <span className="eyebrow eyebrow-blue">EMPLOYEE DASHBOARD</span>
          <h1>Good {getGreeting()}, {user?.name?.split(' ')[0] || 'there'}!</h1>
          <p>Here&apos;s your attendance overview for today.</p>
        </div>
        <div className="employee-id-chip">
          <span className="avatar avatar-small">{user?.name?.charAt(0)?.toUpperCase() || 'U'}</span>
          <div><strong>{user?.employeeId || 'Employee'}</strong><span>{user?.department || 'General'}</span></div>
        </div>
      </section>

      {message.text && <div className={`alert ${message.type === 'error' ? 'alert-error' : 'alert-success'}`}>{message.text}</div>}

      <section className="hero-attendance-card">
        <div className="hero-attendance-main">
          <div className="hero-icon"><Icon name="clock" size={27} /></div>
          <div>
            <span className="card-kicker">TODAY&apos;S ATTENDANCE</span>
            <h2>{today?.status || 'Not marked yet'}</h2>
            <p>
              {today?.checkIn ? `Checked in at ${formatTime(today.checkIn)}` : 'Start your workday by checking in.'}
              {today?.checkOut ? ` · Checked out at ${formatTime(today.checkOut)}` : ''}
            </p>
          </div>
        </div>
        <div className="attendance-actions">
          <button
            className="primary-button"
            type="button"
            disabled={busy || Boolean(today?.checkIn)}
            onClick={() => runAttendanceAction('/attendance/check-in', 'Checked in successfully.')}
          >
            <Icon name="check" size={18} /> Check in
          </button>
          <button
            className="secondary-button"
            type="button"
            disabled={busy || !today?.checkIn || Boolean(today?.checkOut)}
            onClick={() => runAttendanceAction('/attendance/check-out', 'Checked out successfully.')}
          >
            Check out
          </button>
        </div>
      </section>

      <section className="stats-grid employee-stats">
        <StatCard icon="clock" label="Working hours" value={`${summary?.totalHours ?? 0} hrs`} note="This month" />
        <StatCard icon="leave" label="Leave balance" value={summary?.leaveBalance ?? 0} note="Days available" />
        <StatCard icon="check" label="Present days" value={summary?.summary?.Present || 0} note="This month" />
        <StatCard icon="trendUp" label="Attendance rate" value={`${attendanceRate}%`} note="Based on marked days" />
      </section>

      <div className="content-grid two-column">
        <section className="panel leave-panel">
          <PanelHeader title="Apply for leave" subtitle="Submit a new leave request for HR review." icon="leave" />
          <form onSubmit={handleLeaveSubmit} className="leave-form">
            <div className="form-grid-two">
              <Field label="From" htmlFor="leave-from"><input id="leave-from" type="date" required value={leaveForm.fromDate} onChange={(e) => setLeaveForm({ ...leaveForm, fromDate: e.target.value })} /></Field>
              <Field label="To" htmlFor="leave-to"><input id="leave-to" type="date" required value={leaveForm.toDate} onChange={(e) => setLeaveForm({ ...leaveForm, toDate: e.target.value })} /></Field>
            </div>
            <Field label="Reason" htmlFor="leave-reason"><textarea id="leave-reason" required rows="4" value={leaveForm.reason} onChange={(e) => setLeaveForm({ ...leaveForm, reason: e.target.value })} placeholder="Tell HR why you need leave..." /></Field>
            <button className="primary-button" type="submit" disabled={busy}><Icon name="plus" size={17} /> Submit request</button>
          </form>
        </section>

        <section className="panel">
          <PanelHeader title="Leave requests" subtitle="Track the status of your submitted requests." icon="calendar" />
          <div className="list-container">
            {leaves.length === 0 ? <EmptyState text="No leave requests yet." /> : leaves.slice(0, 6).map((leave) => (
              <div className="leave-row" key={leave._id}>
                <div>
                  <strong>{formatDate(leave.fromDate)} — {formatDate(leave.toDate)}</strong>
                  <span>{leave.daysCount} {leave.daysCount === 1 ? 'day' : 'days'} · {leave.reason}</span>
                </div>
                <StatusBadge status={leave.status} />
              </div>
            ))}
          </div>
        </section>
      </div>

      <section className="panel attendance-history-panel">
        <PanelHeader title="Recent attendance" subtitle="Your latest attendance records and working hours." icon="calendar" action={<span className="panel-count">{history.length} records</span>} />
        <div className="table-wrap">
          <table className="data-table">
            <thead><tr><th>Date</th><th>Check in</th><th>Check out</th><th>Working hours</th><th>Status</th></tr></thead>
            <tbody>
              {history.length === 0 ? <tr><td colSpan="5"><EmptyState text="No attendance records yet." /></td></tr> : history.slice(0, 10).map((record) => (
                <tr key={record._id}>
                  <td><strong>{formatDate(record.date)}</strong></td>
                  <td>{formatTime(record.checkIn)}</td>
                  <td>{formatTime(record.checkOut)}</td>
                  <td>{record.workingHours || 0} hrs</td>
                  <td><StatusBadge status={record.status} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}

function getGreeting() {
  const hour = new Date().getHours();
  if (hour < 12) return 'morning';
  if (hour < 18) return 'afternoon';
  return 'evening';
}

function StatCard({ icon, label, value, note }) {
  return <div className="stat-card"><div className="stat-icon"><Icon name={icon} size={20} /></div><div className="stat-value">{value}</div><div className="stat-label">{label}</div><div className="stat-note">{note}</div></div>;
}

function PanelHeader({ title, subtitle, icon, action }) {
  return <div className="panel-header"><div className="panel-title-wrap"><div className="panel-icon"><Icon name={icon} size={18} /></div><div><h2>{title}</h2><p>{subtitle}</p></div></div>{action}</div>;
}

function Field({ label, htmlFor, children }) {
  return <div className="field-group"><label className="field-label" htmlFor={htmlFor}>{label}</label>{children}</div>;
}

function EmptyState({ text }) {
  return <div className="empty-state">{text}</div>;
}

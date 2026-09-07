import { useCallback, useEffect, useMemo, useState } from 'react';
import api from '../api/axios';
import { useAuth } from '../context/useAuth';
import { Icon } from '../components/Icons';
import StatusBadge from '../components/StatusBadge';
import LoadingState from '../components/LoadingState';

const getErrorMessage = (error, fallback) => error.response?.data?.message || fallback;

export default function HRDashboard() {
  const { user } = useAuth();
  const [summary, setSummary] = useState(null);
  const [employees, setEmployees] = useState([]);
  const [leaves, setLeaves] = useState([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState({ type: '', text: '' });

  const loadAll = useCallback(async () => {
    const [summaryRes, employeesRes, leavesRes] = await Promise.all([
      api.get('/dashboard/hr'),
      api.get('/dashboard/employees'),
      api.get('/leave/all', { params: { status: 'Pending' } }),
    ]);

    setSummary(summaryRes.data);
    setEmployees(employeesRes.data.employees || []);
    setLeaves(leavesRes.data.leaves || []);
  }, []);

  useEffect(() => {
    let active = true;

    const fetchData = async () => {
      try {
        await loadAll();
      } catch (error) {
        if (active) setMessage({ type: 'error', text: getErrorMessage(error, 'Unable to load HR dashboard.') });
      } finally {
        if (active) setLoading(false);
      }
    };

    fetchData();
    return () => { active = false; };
  }, [loadAll]);

  const handleReview = async (id, decision) => {
    setBusy(true);
    setMessage({ type: '', text: '' });

    try {
      await api.put(`/leave/${id}/review`, { decision });
      await loadAll();
      setMessage({ type: 'success', text: `Leave request ${decision.toLowerCase()} successfully.` });
    } catch (error) {
      setMessage({ type: 'error', text: getErrorMessage(error, 'Unable to review leave request.') });
    } finally {
      setBusy(false);
    }
  };

  const handleMarkAbsentees = async () => {
    setBusy(true);
    setMessage({ type: '', text: '' });

    try {
      const { data } = await api.post('/attendance/mark-absentees');
      await loadAll();
      setMessage({ type: 'success', text: data.message || 'Absentees marked successfully.' });
    } catch (error) {
      setMessage({ type: 'error', text: getErrorMessage(error, 'Unable to mark absentees.') });
    } finally {
      setBusy(false);
    }
  };

  const filteredEmployees = useMemo(() => {
    const value = search.trim().toLowerCase();
    if (!value) return employees;
    return employees.filter((employee) => [employee.name, employee.email, employee.employeeId, employee.department].some((field) => String(field || '').toLowerCase().includes(value)));
  }, [employees, search]);

  if (loading) return <LoadingState label="Loading HR dashboard..." />;

  const counts = summary?.statusCounts || {};
  const marked = Object.values(counts).reduce((total, value) => total + (value || 0), 0);
  const attendanceRate = summary?.totalEmployees ? Math.round(((counts.Present || 0) + (counts.Late || 0)) / summary.totalEmployees * 100) : 0;

  return (
    <div className="dashboard-page">
      <section className="page-heading">
        <div>
          <span className="eyebrow eyebrow-blue">HR ADMINISTRATION</span>
          <h1>Good {getGreeting()}, {user?.name?.split(' ')[0] || 'Admin'}!</h1>
          <p>Manage your team&apos;s attendance, leave requests and employee records.</p>
        </div>
        <button className="secondary-button refresh-button" type="button" onClick={loadAll} disabled={busy}><Icon name="refresh" size={17} /> Refresh</button>
      </section>

      {message.text && <div className={`alert ${message.type === 'error' ? 'alert-error' : 'alert-success'}`}>{message.text}</div>}

      <section className="stats-grid hr-stats">
        <StatCard icon="users" label="Total employees" value={summary?.totalEmployees || 0} note="Active employees" />
        <StatCard icon="check" label="Present today" value={counts.Present || 0} note="Checked in" />
        <StatCard icon="clock" label="Late today" value={counts.Late || 0} note="After configured time" />
        <StatCard icon="leave" label="Pending leaves" value={summary?.pendingLeaves || 0} note="Need review" />
      </section>

      <div className="content-grid hr-main-grid">
        <section className="panel attendance-overview-panel">
          <PanelHeader title="Today&apos;s attendance" subtitle={summary?.date ? `Attendance status for ${formatDate(summary.date)}` : 'Current attendance overview'} icon="calendar" action={<span className="panel-count">{marked} marked</span>} />
          <div className="attendance-overview">
            <div className="overview-ring" style={{ '--progress': `${attendanceRate * 3.6}deg` }}>
              <div><strong>{attendanceRate}%</strong><span>attendance</span></div>
            </div>
            <div className="overview-list">
              <OverviewRow label="Present" value={counts.Present || 0} className="present" />
              <OverviewRow label="Late" value={counts.Late || 0} className="late" />
              <OverviewRow label="Half-day" value={counts['Half-day'] || 0} className="half" />
              <OverviewRow label="On leave" value={counts['On Leave'] || 0} className="leave" />
              <OverviewRow label="Not marked" value={summary?.notMarked || 0} className="neutral" />
            </div>
          </div>
          <button className="secondary-button full-width-button" type="button" onClick={handleMarkAbsentees} disabled={busy}>
            <Icon name="check" size={17} /> Mark today&apos;s absentees
          </button>
        </section>

        <section className="panel pending-panel">
          <PanelHeader title="Pending leave requests" subtitle="Review employee requests waiting for approval." icon="leave" action={<span className="notification-count">{leaves.length}</span>} />
          <div className="request-list">
            {leaves.length === 0 ? <EmptyState text="No pending leave requests." /> : leaves.slice(0, 5).map((leave) => (
              <div className="request-card" key={leave._id}>
                <div className="request-topline">
                  <div className="request-person"><span className="avatar avatar-small">{leave.employee?.name?.charAt(0)?.toUpperCase() || 'E'}</span><div><strong>{leave.employee?.name || 'Employee'}</strong><span>{leave.employee?.employeeId || leave.employee?.department || '—'}</span></div></div>
                  <span className="request-days">{leave.daysCount}d</span>
                </div>
                <div className="request-dates">{formatDate(leave.fromDate)} — {formatDate(leave.toDate)}</div>
                <p>{leave.reason}</p>
                <div className="request-actions">
                  <button className="approve-button" type="button" disabled={busy} onClick={() => handleReview(leave._id, 'Approved')}><Icon name="check" size={15} /> Approve</button>
                  <button className="reject-button" type="button" disabled={busy} onClick={() => handleReview(leave._id, 'Rejected')}><Icon name="close" size={15} /> Reject</button>
                </div>
              </div>
            ))}
          </div>
        </section>
      </div>

      <section className="panel employee-directory-panel">
        <div className="panel-header directory-header">
          <div className="panel-title-wrap"><div className="panel-icon"><Icon name="users" size={18} /></div><div><h2>Employee directory</h2><p>Active employee accounts and their current leave balance.</p></div></div>
          <div className="search-box"><Icon name="search" size={17} /><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search employees..." aria-label="Search employees" /></div>
        </div>
        <div className="table-wrap">
          <table className="data-table employee-table">
            <thead><tr><th>Employee</th><th>Employee ID</th><th>Department</th><th>Email</th><th>Leave balance</th><th>Status</th></tr></thead>
            <tbody>
              {filteredEmployees.length === 0 ? <tr><td colSpan="6"><EmptyState text="No employees match your search." /></td></tr> : filteredEmployees.map((employee) => (
                <tr key={employee._id}>
                  <td><div className="table-person"><span className="avatar avatar-small">{employee.name?.charAt(0)?.toUpperCase() || 'E'}</span><strong>{employee.name}</strong></div></td>
                  <td>{employee.employeeId || '—'}</td>
                  <td>{employee.department || 'General'}</td>
                  <td>{employee.email}</td>
                  <td><strong>{employee.leaveBalance ?? 0}</strong> days</td>
                  <td><StatusBadge status={employee.isActive ? 'Present' : 'Absent'} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className="panel today-records-panel">
        <PanelHeader title="Attendance records" subtitle="Employees who have an attendance record for today." icon="clock" action={<span className="panel-count">{summary?.todayRecords?.length || 0} records</span>} />
        <div className="table-wrap">
          <table className="data-table">
            <thead><tr><th>Employee</th><th>Department</th><th>Check in</th><th>Check out</th><th>Hours</th><th>Status</th></tr></thead>
            <tbody>
              {(summary?.todayRecords || []).length === 0 ? <tr><td colSpan="6"><EmptyState text="No attendance records marked today." /></td></tr> : summary.todayRecords.map((record) => (
                <tr key={record._id}>
                  <td><strong>{record.employee?.name || '—'}</strong><span className="table-subtext">{record.employee?.employeeId || ''}</span></td>
                  <td>{record.employee?.department || '—'}</td>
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

function formatDate(value) {
  if (!value) return '—';
  return new Date(`${value}T00:00:00`).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
}

function formatTime(value) {
  if (!value) return '—';
  return new Date(value).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' });
}

function StatCard({ icon, label, value, note }) {
  return <div className="stat-card"><div className="stat-icon"><Icon name={icon} size={20} /></div><div className="stat-value">{value}</div><div className="stat-label">{label}</div><div className="stat-note">{note}</div></div>;
}

function PanelHeader({ title, subtitle, icon, action }) {
  return <div className="panel-header"><div className="panel-title-wrap"><div className="panel-icon"><Icon name={icon} size={18} /></div><div><h2>{title}</h2><p>{subtitle}</p></div></div>{action}</div>;
}

function OverviewRow({ label, value, className }) {
  return <div className="overview-row"><span><i className={`overview-dot ${className}`} />{label}</span><strong>{value}</strong></div>;
}

function EmptyState({ text }) {
  return <div className="empty-state">{text}</div>;
}

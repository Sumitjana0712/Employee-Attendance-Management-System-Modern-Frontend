const statusClass = {
  Present: 'status-present',
  Late: 'status-late',
  'Half-day': 'status-half',
  Absent: 'status-absent',
  'On Leave': 'status-leave',
  Approved: 'status-present',
  Rejected: 'status-absent',
  Pending: 'status-late',
};

export default function StatusBadge({ status }) {
  return (
    <span className={`status-badge ${statusClass[status] || 'status-neutral'}`}>
      <span className="status-dot" />
      {status || 'Not marked'}
    </span>
  );
}

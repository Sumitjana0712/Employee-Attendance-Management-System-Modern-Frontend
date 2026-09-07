export default function LoadingState({ label = 'Loading your dashboard...' }) {
  return (
    <div className="loading-state">
      <span className="spinner" />
      <span>{label}</span>
    </div>
  );
}

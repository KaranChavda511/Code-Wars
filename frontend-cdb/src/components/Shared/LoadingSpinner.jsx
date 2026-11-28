/**
 * Centered spinner with a visible label, for a page or panel that is loading.
 * @param {{ label?: string, size?: 'small' | 'medium' | 'large', className?: string }} props
 */
const LoadingSpinner = ({ label = 'Loading…', size = 'medium', className = '' }) => {
  const sizeClass = size === 'small' ? 'spinner-sm' : size === 'large' ? 'spinner-lg' : '';
  return (
    <div className={`state ${className}`} role="status" aria-live="polite">
      <span className={`spinner ${sizeClass}`} aria-hidden="true" />
      {label && <span>{label}</span>}
    </div>
  );
};

export default LoadingSpinner;

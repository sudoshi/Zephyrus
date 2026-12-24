import { forwardRef, type ComponentPropsWithoutRef } from 'react';
import { Button } from 'neumorui';

// Keep the dashboard controls on Zephyrus theme tokens without installing
// a second global theme provider or the package's global utility styles.
type CommandButtonProps = Omit<ComponentPropsWithoutRef<typeof Button>, 'variant'> & {
  variant?: 'flat' | 'inset' | 'raised';
};

export const CommandButton = forwardRef<HTMLButtonElement, CommandButtonProps>(
  function CommandButton({ variant = 'raised', className = '', ...props }, ref) {
    return (
      <Button
        {...props}
        ref={ref}
        type="button"
        variant={variant}
        size="sm"
        ripple={false}
        className={`z-command-button ${className}`}
        style={{
          borderRadius: '999px',
          transition: 'var(--command-transition)',
          transform: 'none',
          padding: '0.5rem 0.875rem',
          fontSize: '0.8125rem',
        }}
      />
    );
  },
);

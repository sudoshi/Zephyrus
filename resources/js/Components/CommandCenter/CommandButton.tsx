import { forwardRef, type ButtonHTMLAttributes } from 'react';

// Compact pill button for the command centre's desk controls. Styling lives
// in resources/css/components/shell.css (.z-command-button) so it follows the
// theme tokens: raised by default, inset when pressed or selected.
type CommandButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: 'flat' | 'inset' | 'raised';
};

export const CommandButton = forwardRef<HTMLButtonElement, CommandButtonProps>(
  function CommandButton({ variant = 'raised', className = '', ...props }, ref) {
    return (
      <button
        {...props}
        ref={ref}
        type="button"
        data-variant={variant}
        className={`z-command-button ${className}`}
      />
    );
  },
);

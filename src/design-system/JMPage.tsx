
import type { ReactNode } from "react";

type JMPageProps = {
  title: string;
  description?: string;
  actions?: ReactNode;
  children: ReactNode;
  className?: string;
};

export default function JMPage({
  title,
  description,
  actions,
  children,
  className = "",
}: JMPageProps) {
  return (
    <main className={`jm-page ${className}`.trim()}>
      <header className="jm-page-header">
        <div className="jm-page-heading">
          <h1 className="jm-page-title">{title}</h1>

          {description && (
            <p className="jm-page-description">{description}</p>
          )}
        </div>

        {actions && <div className="jm-page-actions">{actions}</div>}
      </header>

      <div className="jm-content">{children}</div>
    </main>
  );
}


import type { ReactNode } from "react";

type JMAppLayoutProps = {
  sidebar: ReactNode;
  header?: ReactNode;
  children: ReactNode;
  className?: string;
};

export default function JMAppLayout({
  sidebar,
  header,
  children,
  className = "",
}: JMAppLayoutProps) {
  return (
    <div className={`jm-app-layout ${className}`.trim()}>
      <aside className="jm-app-layout__sidebar">
        {sidebar}
      </aside>

      <div className="jm-app-layout__main">
        {header && (
          <header className="jm-app-layout__header">
            {header}
          </header>
        )}

        <div className="jm-app-layout__content">
          {children}
        </div>
      </div>
    </div>
  );
}

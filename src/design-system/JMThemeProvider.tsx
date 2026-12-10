
import type { CSSProperties, ReactNode } from "react";

type JMThemeProviderProps = {
  children: ReactNode;
  className?: string;
};

export default function JMThemeProvider({
  children,
  className = "",
}: JMThemeProviderProps) {
  return (
    <div
      className={`jm-theme ${className}`.trim()}
      style={
        {
          "--jm-primary": "#8F1D1D",
          "--jm-primary-hover": "#751616",
          "--jm-primary-dark": "#5F0F0F",
          "--jm-primary-light": "#F4E2E2",
          "--jm-black": "#171717",
          "--jm-white": "#FFFFFF",
        } as CSSProperties
      }
    >
      {children}
    </div>
  );
}

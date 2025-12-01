
'use client';

/**
 * @fileoverview A simple, site-wide footer component for the Chiari Connects application.
 * 
 * This component is designed to be placed at the bottom of the main layout.
 * It displays a copyright notice and attribution to its parent foundation.
 * The `print:hidden` class ensures it does not appear on printed pages, such as
 * the Symptom Tracker report.
 */
export function Footer() {
  return (
    <footer className="w-full py-4 px-8 mt-auto text-center text-xs text-muted-foreground border-t bg-background/50 backdrop-blur-sm print:hidden">
      <p>© 2024 Chiari Connects™, a Chiari Voices Foundation affiliate. All rights reserved.</p>
    </footer>
  );
}

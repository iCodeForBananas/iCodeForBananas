import styles from "./songwriter.module.css";
import { SongbookPortalHost } from "./portal";

/**
 * The songwriting routes.
 *
 * Colors follow the app-wide iTerm schemes and the light/dark switch like
 * every other page (see tokens/README.md).
 *
 * The command palette lives in the root layout; the library and a song add
 * their own commands to it while they are open.
 */
export default function LeadSheetLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className={`flex min-h-full flex-1 flex-col font-sans ${styles.root}`}>
      <SongbookPortalHost>{children}</SongbookPortalHost>
    </div>
  );
}

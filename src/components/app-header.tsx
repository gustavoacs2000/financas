import { ThemeToggle } from '@/components/theme-toggle';
import { UserMenu } from '@/components/user-menu';
import {
  WorkspaceSwitcher,
  type WorkspaceOption,
} from '@/components/workspace/workspace-switcher';

export function AppHeader({
  workspaces,
  currentWorkspaceId,
  userName,
  userEmail,
}: {
  workspaces: WorkspaceOption[];
  currentWorkspaceId?: string;
  userName: string;
  userEmail: string;
}) {
  return (
    <header className="sticky top-0 z-40 flex items-center justify-between gap-2 border-b bg-background/80 px-4 py-2 backdrop-blur md:px-8">
      <WorkspaceSwitcher
        workspaces={workspaces}
        currentWorkspaceId={currentWorkspaceId}
      />
      <div className="flex items-center gap-1">
        {/* Desktop already has a toggle in the sidebar; keep one reachable on mobile. */}
        <div className="md:hidden">
          <ThemeToggle />
        </div>
        <UserMenu name={userName} email={userEmail} />
      </div>
    </header>
  );
}

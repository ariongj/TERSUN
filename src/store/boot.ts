// Server mode start-up: a signed-in team member syncs; a visitor gets the current catalogue and content.
import { useUi } from './ui';
import { loadPublic, startSync } from './remote';

export async function bootServer() {
  const ui = useUi.getState();
  if (ui.adminAuthed && ui.adminUser) {
    startSync(ui.adminUser);
    return;
  }
  // a sign-in left over from the browser demo is not a server session
  if (ui.adminAuthed) ui.logout();
  // show the page with what this device has after 2.5 s at the latest; the rest arrives when it arrives
  await Promise.race([loadPublic().catch(() => undefined), new Promise((r) => setTimeout(r, 2500))]);
}

import { injectable } from '@theia/core/shared/inversify';
import { TabBarToolbarRegistry } from '@theia/core/lib/browser/shell/tab-bar-toolbar';
import { TabBarToolbarItem } from '@theia/core/lib/browser/shell/tab-bar-toolbar/tab-toolbar-item';
import { OutputToolbarContribution as TheiaOutputToolbarContribution } from '@theia/output/lib/browser/output-toolbar-contribution';

@injectable()
export class OutputToolbarContribution extends TheiaOutputToolbarContribution {
  override async registerToolbarItems(
    registry: TabBarToolbarRegistry
  ): Promise<void> {
    await super.registerToolbarItems(registry); // Why is it async?
    // It's a hack. Currently, it's not possible to unregister a toolbar contribution via API.
    (
      (registry as any).items as Map<
        string,
        TabBarToolbarItem
      >
    ).delete('channels');
    (registry as any).fireOnDidChange();
  }
}

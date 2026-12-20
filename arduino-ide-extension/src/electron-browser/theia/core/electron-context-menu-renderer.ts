import {
  Anchor,
  ContextMenuAccess,
  coordinateFromAnchor,
  RenderContextMenuOptions,
} from '@theia/core/lib/browser/context-menu-renderer';
import { ContextMatcher } from '@theia/core/lib/browser/context-key-service';
import {
  CompoundMenuNode,
  MenuPath,
} from '@theia/core/lib/common/menu';
import {
  ElectronContextMenuAccess,
  ElectronContextMenuRenderer as TheiaElectronContextMenuRenderer,
} from '@theia/core/lib/electron-browser/menu/electron-context-menu-renderer';
import { injectable } from '@theia/core/shared/inversify';
import { ElectronMainMenuFactory } from './electron-main-menu-factory';

@injectable()
export class ElectronContextMenuRenderer extends TheiaElectronContextMenuRenderer {
  private pendingShowDisabled = false;

  override render(options: RenderContextMenuOptions): ContextMenuAccess {
    this.pendingShowDisabled = this.showDisabled(options);
    return super.render(options);
  }

  protected override doRender(params: {
    menuPath: MenuPath;
    menu: CompoundMenuNode;
    anchor: Anchor;
    contextMatcher: ContextMatcher;
    args?: any;
    context?: HTMLElement;
    onHide?: () => void;
  }): ContextMenuAccess {
    if (this.useNativeStyle) {
      const factory = this.electronMenuFactory as ElectronMainMenuFactory;
      factory.setShowDisabled(this.pendingShowDisabled);
      const menu = this.electronMenuFactory.createElectronContextMenu(
        params.menuPath,
        params.menu,
        params.contextMatcher,
        params.args,
        params.context
      );
      const { x, y } = coordinateFromAnchor(params.anchor);
      const windowName = params.context?.ownerDocument.defaultView?.name;
      const menuHandle = window.electronTheiaCore.popup(
        menu,
        x,
        y,
        () => {
          if (params.onHide) {
            params.onHide();
          }
        },
        windowName
      );
      // native context menu stops the event loop, so there is no keyboard events
      this.context.resetAltPressed();
      return new ElectronContextMenuAccess(menuHandle);
    }
    return super.doRender(params);
  }

  /**
   * Theia does not allow selectively control whether disabled menu items are visible or not. This is a workaround.
   * Attach the `showDisabled: true` to the `RenderContextMenuOptions` object, and you can control it.
   */
  private showDisabled(options: RenderContextMenuOptions): boolean {
    if ('showDisabled' in options) {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const object = options as any;
      const showDisabled = object['showDisabled'] as unknown;
      return typeof showDisabled === 'boolean' && Boolean(showDisabled);
    }
    return false;
  }
}

import { ContextMatcher } from '@theia/core/lib/browser/context-key-service';
import { FrontendApplicationConfigProvider } from '@theia/core/lib/browser/frontend-application-config-provider';
import { FrontendApplicationStateService } from '@theia/core/lib/browser/frontend-application-state';
import { AcceleratorSource } from '@theia/core/lib/browser/menu/action-menu-node';
import {
  CommandMenu,
  CompoundMenuNode,
  Group,
  MAIN_MENU_BAR,
  MenuNode,
  MenuPath,
  RenderedMenuNode,
} from '@theia/core/lib/common/menu';
import { isOSX } from '@theia/core/lib/common/os';
import {
  ElectronMenuOptions,
  ElectronMainMenuFactory as TheiaElectronMainMenuFactory,
} from '@theia/core/lib/electron-browser/menu/electron-main-menu-factory';
import type {
  MenuDto,
  MenuRole,
} from '@theia/core/lib/electron-common/electron-api';
import { inject, injectable } from '@theia/core/shared/inversify';
import {
  ArduinoMenus,
  PlaceholderMenuNode,
} from '../../../browser/menu/arduino-menus';
import debounce from 'lodash.debounce';

@injectable()
export class ElectronMainMenuFactory extends TheiaElectronMainMenuFactory {
  @inject(FrontendApplicationStateService)
  private readonly appStateService: FrontendApplicationStateService;

  private appReady = false;
  private updateWhenReady = false;
  private showDisabled = true;

  setShowDisabled(showDisabled: boolean): void {
    this.showDisabled = showDisabled;
  }

  override postConstruct(): void {
    // #region Theia `postConstruct` customizations with calling IDE2 `setMenu`
    this.preferencesService.onPreferenceChanged(
      debounce((e) => {
        if (e.preferenceName === 'window.menuBarVisibility') {
          this.doSetMenuBar();
        }
        if (this.menu) {
          this.doSetMenuBar();
        }
      }, 10)
    );
    this.keybindingRegistry.onKeybindingsChanged(() => {
      this.doSetMenuBar();
    });
    this.menuProvider.onDidChange(() => {
      this.doSetMenuBar();
    });
    // #endregion Theia `postConstruct`
    this.appStateService.reachedState('ready').then(() => {
      this.appReady = true;
      if (this.updateWhenReady) {
        this.doSetMenuBar();
      }
    });
  }

  override createElectronMenuBar(): MenuDto[] {
    const menuModel = this.menuProvider.getMenu(MAIN_MENU_BAR);
    if (!menuModel) {
      return [];
    }
    const menu = this.fillMenuTemplate(
      [],
      MAIN_MENU_BAR,
      menuModel,
      [],
      this.contextKeyService,
      { honorDisabled: false },
      false
    );
    if (isOSX) {
      menu.unshift(this.createOSXMenu());
    }
    const escapedMenu = this.escapeAmpersand(menu);
    this.menu = escapedMenu;
    return escapedMenu;
  }

  override async doSetMenuBar(): Promise<void> {
    // Avoid updating menu items when the app is not ready.
    // Getting the current electron window is not free and synchronous.
    // Here, we defer all menu update requests, and fire one when the app is ready.
    if (!this.appReady) {
      this.updateWhenReady = true;
      return;
    }
    await this.preferencesService.ready;
    const createdMenuBar = this.createElectronMenuBar();
    window.electronArduino.setMenu(createdMenuBar);
  }

  override createElectronContextMenu(
    menuPath: MenuPath,
    menu: CompoundMenuNode,
    contextMatcher: ContextMatcher,
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    args?: any[],
    context?: HTMLElement,
    skipSingleRootNode?: boolean
  ): MenuDto[] {
    return this.fillMenuTemplate(
      [],
      menuPath,
      menu,
      args,
      contextMatcher,
      {
        showDisabled: this.showDisabled,
        context,
      },
      skipSingleRootNode ?? true
    );
  }

  // TODO: remove after https://github.com/eclipse-theia/theia/pull/9231
  private escapeAmpersand(template: MenuDto[]): MenuDto[] {
    for (const option of template) {
      if (option.label) {
        option.label = option.label.replace(/\&+/g, '&$&');
      }
      if (option.submenu) {
        this.escapeAmpersand(option.submenu);
      }
    }
    return template;
  }

  protected override createOSXMenu(): MenuDto {
    const { submenu } = super.createOSXMenu();
    const label = FrontendApplicationConfigProvider.get().applicationName;
    if (!!submenu && Array.isArray(submenu)) {
      const [, , /* about */ /* preferences */ ...rest] = submenu;
      const aboutMenu = this.menuProvider.getMenu(
        ArduinoMenus.HELP__ABOUT_GROUP
      );
      const preferencesMenu = this.menuProvider.getMenu(
        ArduinoMenus.FILE__PREFERENCES_GROUP
      );
      const advancedMenu = this.menuProvider.getMenu(
        ArduinoMenus.FILE__ADVANCED_GROUP
      );
      const about = aboutMenu
        ? this.fillMenuTemplate(
            [],
            ArduinoMenus.HELP__ABOUT_GROUP,
            aboutMenu,
            [],
            this.contextKeyService,
            {},
            true
          )
        : [];
      const preferences = preferencesMenu
        ? this.fillMenuTemplate(
            [],
            ArduinoMenus.FILE__PREFERENCES_GROUP,
            preferencesMenu,
            [],
            this.contextKeyService,
            {},
            true
          )
        : [];
      const advanced = advancedMenu
        ? this.fillMenuTemplate(
            [],
            ArduinoMenus.FILE__ADVANCED_GROUP,
            advancedMenu,
            [],
            this.contextKeyService,
            {},
            true
          )
        : [];
      return {
        label,
        submenu: [
          ...about,
          { type: 'separator' },
          ...preferences,
          ...advanced,
          { type: 'separator' },
          ...rest,
        ],
      };
    }
    return { label, submenu };
  }

  // eslint-disable-next-line @typescript-eslint/no-unused-vars, unused-imports/no-unused-vars
  protected override roleFor(id: string): MenuRole | undefined {
    // MenuItem `roles` are completely broken on macOS:
    //  - https://github.com/eclipse-theia/theia/issues/11217,
    //  - https://github.com/arduino/arduino-ide/issues/969
    // IDE2 uses commands instead.
    return undefined;
  }

  protected override fillMenuTemplate(
    parentItems: MenuDto[],
    menuPath: MenuPath,
    menu: MenuNode,
    args: unknown[] | undefined,
    contextMatcher: ContextMatcher,
    options: ElectronMenuOptions,
    skipRoot: boolean
  ): MenuDto[] {
    if (menu instanceof PlaceholderMenuNode) {
      parentItems.push({
        label: menu.label,
        enabled: false,
        visible: true,
      });
      return parentItems;
    }
    return this.superFillMenuTemplate(
      parentItems,
      menuPath,
      menu,
      args ?? [],
      contextMatcher,
      options,
      skipRoot
    );
  }

  // Adapted from Theia 1.74 to keep Arduino's empty-submenu and enablement behavior.
  // See https://github.com/arduino/arduino-ide/issues/1533
  private superFillMenuTemplate(
    parentItems: MenuDto[],
    menuPath: MenuPath,
    menu: MenuNode,
    args: unknown[] = [],
    contextMatcher: ContextMatcher,
    options: ElectronMenuOptions,
    skipRoot: boolean
  ): MenuDto[] {
    const showDisabled = options?.showDisabled !== false;
    const honorDisabled = options?.honorDisabled !== false;
    const effectivePath = menu.effectiveMenuPath || menuPath;

    if (
      CompoundMenuNode.is(menu) &&
      this.visibleSubmenu(menu) &&
      menu.isVisible(effectivePath, contextMatcher, options.context, ...args)
    ) {
      if (Group.is(menu) && menu.id === 'inline') {
        return parentItems;
      }

      if (menu.contextKeyOverlays) {
        const overlays = menu.contextKeyOverlays;
        contextMatcher = this.contextKeyService.createOverlay(
          Object.keys(overlays).map((key) => [key, overlays[key]])
        );
      }
      const myItems: MenuDto[] = [];
      menu.children.forEach((child) =>
        this.fillMenuTemplate(
          myItems,
          [...effectivePath, child.id],
          child,
          args,
          contextMatcher,
          options,
          false
        )
      );
      if (myItems.length === 0 && !this.visibleLeafSubmenu(menu)) {
        return parentItems;
      }
      if (!skipRoot && RenderedMenuNode.is(menu)) {
        parentItems.push({
          label: menu.label,
          submenu: myItems,
          enabled: !this.visibleLeafSubmenu(menu), // customization for #569 and #655
        });
      } else {
        if (
          parentItems.length &&
          parentItems[parentItems.length - 1].type !== 'separator'
        ) {
          parentItems.push({ type: 'separator' });
        }
        parentItems.push(...myItems);
        parentItems.push({ type: 'separator' });
      }
    } else if (CommandMenu.is(menu)) {
      if (!menu.isVisible(effectivePath, contextMatcher, options.context, ...args)) {
        return parentItems;
      }

      // We should omit rendering context-menu items which are disabled.
      if (!showDisabled && !menu.isEnabled(effectivePath, ...args)) {
        return parentItems;
      }

      const acceleratorParts = AcceleratorSource.is(menu)
        ? menu.getAccelerator(options.context)
        : [];
      const accelerator = acceleratorParts.length
        ? acceleratorParts.join(' ')
        : undefined;

      const menuItem: MenuDto = {
        id: menu.id,
        label: menu.label,
        type: menu.isToggled(effectivePath, ...args) ? 'checkbox' : 'normal',
        checked: menu.isToggled(effectivePath, ...args),
        // Unlike Theia, IDE2 keeps the command enablement even when disabled
        // items are shown. See https://github.com/arduino/arduino-ide/issues/1533
        enabled: menu.isEnabled(effectivePath, ...args),
        visible: true,
        accelerator,
        execute: async () => {
          if (!menu.isEnabled(effectivePath, ...args)) {
            return;
          }
          const wasToggled = menuItem.checked;
          await menu.run(effectivePath, ...args);
          const isToggled = menu.isToggled(effectivePath, ...args);
          if (
            this.menu &&
            menu.isVisible(effectivePath, contextMatcher, options.context, ...args)
          ) {
            menuItem.type = isToggled ? 'checkbox' : 'normal';
            menuItem.checked = isToggled;
            if (isToggled !== wasToggled || honorDisabled) {
              window.electronArduino.setMenu(this.menu);
            }
          }
        },
      };

      parentItems.push(menuItem);
    }
    return parentItems;
  }

  /**
   * `true` if either has at least `children`, or was forced to be visible.
   */
  private visibleSubmenu(node: MenuNode & CompoundMenuNode): boolean {
    return node.children.length > 0 || this.visibleLeafSubmenu(node);
  }

  /**
   * The node is a visible submenu if is a compound node but has zero children.
   */
  private visibleLeafSubmenu(node: MenuNode): boolean {
    if (CompoundMenuNode.is(node)) {
      return (
        node.children.length === 0 &&
        AlwaysVisibleSubmenus.findIndex(
          (menuPath) => menuPath[menuPath.length - 1] === node.id
        ) >= 0
      );
    }
    return false;
  }
}

const AlwaysVisibleSubmenus: MenuPath[] = [
  ArduinoMenus.TOOLS__PORTS_SUBMENU, // #655
  ArduinoMenus.FILE__SKETCHBOOK_SUBMENU, // #569
];

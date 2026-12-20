import React from '@theia/core/shared/react';
import {
  TabBarToolbar,
  TabBarToolbarAction,
  TabBarToolbarRegistry,
  RenderedToolbarAction,
} from '@theia/core/lib/browser/shell/tab-bar-toolbar';
import {
  ReactToolbarItemImpl,
  RenderedToolbarItemImpl,
  TabBarToolbarItem,
} from '@theia/core/lib/browser/shell/tab-bar-toolbar/tab-toolbar-item';
import { CommandRegistry } from '@theia/core/lib/common/command';
import { ReactWidget } from '@theia/core/lib/browser';
import { LabelParser, LabelIcon } from '@theia/core/lib/browser/label-parser';

export const ARDUINO_TOOLBAR_ITEM_CLASS = 'arduino-tool-item';

export interface ArduinoToolbarItemExtras {
  readonly tooltipWhenShiftPressed?: string;
}

export namespace ArduinoToolbarComponent {
  export interface Props {
    side: 'left' | 'right';
    items: TabBarToolbarItem[];
    commands: CommandRegistry;
    labelParser: LabelParser;
    commandIsEnabled: (id: string) => boolean;
    commandIsToggled: (id: string) => boolean;
    executeCommand: (e: React.MouseEvent<HTMLElement>) => void;
  }
  export interface State {
    hoveredItemId?: string;
    shiftPressed: boolean;
  }
}
export class ArduinoToolbarComponent extends React.Component<
  ArduinoToolbarComponent.Props,
  ArduinoToolbarComponent.State
> {
  constructor(props: ArduinoToolbarComponent.Props) {
    super(props);
    this.state = { shiftPressed: false };
  }

  override componentDidMount(): void {
    document.addEventListener('keydown', this.onShiftChange, true);
    document.addEventListener('keyup', this.onShiftChange, true);
  }

  override componentWillUnmount(): void {
    document.removeEventListener('keydown', this.onShiftChange, true);
    document.removeEventListener('keyup', this.onShiftChange, true);
  }

  private readonly onShiftChange = (e: KeyboardEvent) => {
    if (e.key === 'Shift' && this.state.shiftPressed !== e.shiftKey) {
      this.setState({ shiftPressed: e.shiftKey });
    }
  };

  private renderedAction(
    item: TabBarToolbarItem
  ): (RenderedToolbarAction & ArduinoToolbarItemExtras) | undefined {
    if (item instanceof RenderedToolbarItemImpl) {
      return (item as unknown as { action: RenderedToolbarAction }).action;
    }
    return undefined;
  }

  private resolveTooltip(item: TabBarToolbarItem): string {
    const action = this.renderedAction(item);
    const alt = action?.tooltipWhenShiftPressed;
    return (this.state.shiftPressed && alt) || action?.tooltip || '';
  }

  protected renderItem = (item: TabBarToolbarItem) => {
    const action = this.renderedAction(item);
    let innerText = '';
    let className = `arduino-tool-icon ${item.id}-icon`;
    if (action?.text) {
      for (const labelPart of this.props.labelParser.parse(action.text)) {
        if (typeof labelPart !== 'string' && LabelIcon.is(labelPart)) {
          className += ` fa fa-${labelPart.name}`;
        } else {
          innerText = labelPart;
        }
      }
    }
    const command =
      action?.command && this.props.commands.getCommand(action.command);
    const cls = `${ARDUINO_TOOLBAR_ITEM_CLASS} ${
      TabBarToolbar.Styles.TAB_BAR_TOOLBAR_ITEM
    } ${command && this.props.commandIsEnabled(command.id) ? 'enabled' : ''} ${
      command && this.props.commandIsToggled(command.id) ? 'toggled' : ''
    }`;
    const isHovered = this.state.hoveredItemId === item.id;
    const resolvedTooltip = this.resolveTooltip(item);
    return (
      <div key={item.id} className={cls}>
        <div className={item.id}>
          <div
            key={item.id + '-icon'}
            id={item.id}
            className={className}
            onClick={this.props.executeCommand}
            onMouseOver={(e) =>
              this.setState({
                hoveredItemId: item.id,
                shiftPressed: e.shiftKey,
              })
            }
            onMouseOut={() => this.setState({ hoveredItemId: undefined })}
            title={isHovered ? resolvedTooltip : action?.tooltip}
          >
            {innerText}
          </div>
        </div>
      </div>
    );
  };

  override render(): React.ReactNode {
    const hoveredItem = this.state.hoveredItemId
      ? this.props.items.find((it) => it.id === this.state.hoveredItemId)
      : undefined;
    const tooltipText = hoveredItem ? this.resolveTooltip(hoveredItem) : '';
    const tooltip = (
      <div key="arduino-toolbar-tooltip" className={'arduino-toolbar-tooltip'}>
        {tooltipText}
      </div>
    );
    const items = [
      <React.Fragment key={this.props.side + '-arduino-toolbar-tooltip'}>
        {[...this.props.items].map((item) =>
          item instanceof ReactToolbarItemImpl
            ? item.render()
            : this.renderItem(item)
        )}
      </React.Fragment>,
    ];
    if (this.props.side === 'left') {
      items.unshift(tooltip);
    } else {
      items.push(tooltip);
    }
    return items;
  }
}

export class ArduinoToolbar extends ReactWidget {
  protected items = new Map<string, TabBarToolbarItem>();

  constructor(
    protected readonly tabBarToolbarRegistry: TabBarToolbarRegistry,
    protected readonly commands: CommandRegistry,
    protected readonly labelParser: LabelParser,
    public readonly side: 'left' | 'right'
  ) {
    super();
    this.id = side + '-arduino-toolbar';
    this.addClass(TabBarToolbar.Styles.TAB_BAR_TOOLBAR);
    this.init();
    this.tabBarToolbarRegistry.onDidChange(() => this.updateToolbar());
  }

  protected updateItems(items: Array<TabBarToolbarItem>): void {
    this.items.clear();
    const revItems = items
      .sort(TabBarToolbarAction.PRIORITY_COMPARATOR)
      .reverse();
    for (const item of revItems) {
      this.items.set(item.id, item);
    }
    this.update();
  }

  protected updateToolbar(): void {
    const items = this ? this.tabBarToolbarRegistry.visibleItems(this) : [];
    this.updateItems(items);
  }

  protected init(): void {
    this.node.classList.add('theia-arduino-toolbar', this.side);
    this.update();
  }

  protected readonly doCommandIsEnabled = (id: string) =>
    this.commandIsEnabled(id);
  protected commandIsEnabled(command: string): boolean {
    return this.commands.isEnabled(command, this);
  }
  protected readonly doCommandIsToggled = (id: string) =>
    this.commandIsToggled(id);
  protected commandIsToggled(command: string): boolean {
    return this.commands.isToggled(command, this);
  }

  protected render(): React.ReactNode {
    return (
      <ArduinoToolbarComponent
        key="arduino-toolbar-component"
        side={this.side}
        labelParser={this.labelParser}
        items={[...this.items.values()]}
        commands={this.commands}
        commandIsEnabled={this.doCommandIsEnabled}
        commandIsToggled={this.doCommandIsToggled}
        executeCommand={this.executeCommand}
      />
    );
  }

  protected executeCommand = (e: React.MouseEvent<HTMLElement>) => {
    const item = this.items.get(e.currentTarget.id);
    const command =
      item instanceof RenderedToolbarItemImpl
        ? (item as unknown as { action: RenderedToolbarAction }).action.command
        : undefined;
    if (command) {
      this.commands.executeCommand(command, this, e.target, {
        shiftKey: e.shiftKey,
      });
    }
  };
}

export namespace ArduinoToolbar {
  export function is(
    maybeToolbarWidget: any
  ): maybeToolbarWidget is ArduinoToolbar {
    return maybeToolbarWidget instanceof ArduinoToolbar;
  }
}

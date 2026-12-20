import { interfaces } from '@theia/core/shared/inversify';
import {
  DebugSession as TheiaDebugSession,
  DebugSessionData,
  DebugSessionStopTimeout,
} from '@theia/debug/lib/browser/debug-session';
import { DebugSessionConnection } from '@theia/debug/lib/browser/debug-session-connection';

export class DebugSession extends TheiaDebugSession {
  static override createContainer(
    parent: interfaces.Container,
    data: DebugSessionData,
    connection: DebugSessionConnection
  ): interfaces.Container {
    const child = TheiaDebugSession.createContainer(parent, data, connection);
    child.rebind(TheiaDebugSession).to(DebugSession).inSingletonScope();
    // Keep the shorter stop timeout Arduino used before Theia moved session
    // construction onto a child container.
    child.rebind(DebugSessionStopTimeout).toConstantValue(2_000);
    return child;
  }

  // eslint-disable-next-line unused-imports/no-unused-vars, @typescript-eslint/no-unused-vars
  protected override handleDisconnectError(err: unknown): void {
    // NOOP
  }
  // eslint-disable-next-line unused-imports/no-unused-vars, @typescript-eslint/no-unused-vars
  protected override handleTerminateError(err: unknown): void {
    // NOOP
  }
}

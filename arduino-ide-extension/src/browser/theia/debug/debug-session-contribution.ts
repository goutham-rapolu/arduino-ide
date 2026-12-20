import { injectable } from '@theia/core/shared/inversify';
import {
  RemoteConnectionProvider,
  ServiceConnectionProvider,
} from '@theia/core/lib/browser/messaging/service-connection-provider';
import { DebugSessionConnection } from '@theia/debug/lib/browser/debug-session-connection';
import { DefaultDebugSessionFactory as TheiaDefaultDebugSessionFactory } from '@theia/debug/lib/browser/debug-session-contribution';
import { DebugSession as TheiaDebugSession } from '@theia/debug/lib/browser/debug-session';
import { DebugConfigurationSessionOptions } from '@theia/debug/lib/browser/debug-session-options';
import {
  DebugAdapterPath,
  DebugChannel,
  ForwardingDebugChannel,
} from '@theia/debug/lib/common/debug-service';
import { DebugSession } from './debug-session';

@injectable()
export class DefaultDebugSessionFactory extends TheiaDefaultDebugSessionFactory {
  override createSession(
    sessionId: string,
    options: DebugConfigurationSessionOptions,
    parentSession?: TheiaDebugSession
  ): TheiaDebugSession {
    const connectionProvider = this.container.get<ServiceConnectionProvider>(
      RemoteConnectionProvider
    );
    const connection = new DebugSessionConnection(
      sessionId,
      () =>
        new Promise<DebugChannel>((resolve) =>
          connectionProvider.listen(
            `${DebugAdapterPath}/${sessionId}`,
            (_path, wsChannel) => {
              resolve(new ForwardingDebugChannel(wsChannel));
            },
            false
          )
        ),
      this.getTraceOutputChannel()
    );
    const child = DebugSession.createContainer(
      this.container,
      {
        id: sessionId,
        options,
        parentSession,
      },
      connection
    );
    return child.get(DebugSession);
  }
}

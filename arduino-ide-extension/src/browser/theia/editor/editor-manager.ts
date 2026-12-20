import { injectable } from '@theia/core/shared/inversify';
import URI from '@theia/core/lib/common/uri';
import { EditorManager as TheiaEditorManager } from '@theia/editor/lib/browser/editor-manager';

@injectable()
export class EditorManager extends TheiaEditorManager {
  protected override getCounterForUri(_uri: URI): number {
    return 0;
  }
}

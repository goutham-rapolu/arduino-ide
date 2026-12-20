import { inject, injectable } from '@theia/core/shared/inversify';
import URI from '@theia/core/lib/common/uri';
import { PreferenceScope } from '@theia/core/lib/common/preferences';
import { WorkspaceTrustService as TheiaWorkspaceTrustService } from '@theia/workspace/lib/browser/workspace-trust-service';
import { WORKSPACE_TRUST_TRUSTED_FOLDERS } from '@theia/workspace/lib/common/workspace-trust-preferences';
import { ArduinoPreferences } from '../../arduino-preferences';

/**
 * Unsaved sketches are created in a new temporary folder on every launch.
 * Theia trusts folders by URI, so allowing one launch does not cover the next.
 * After the user allows a temporary sketch, later temporary sketches stay trusted.
 */
const TEMP_SKETCH_MARKER = '.arduinoIDE-unsaved';
const TEMPORARY_SKETCH_TRUST = 'arduino.workspace.trust.temporarySketches';

@injectable()
export class WorkspaceTrustService extends TheiaWorkspaceTrustService {
  @inject(ArduinoPreferences)
  protected readonly arduinoPreferences: ArduinoPreferences;

  protected override async doInit(): Promise<void> {
    await this.arduinoPreferences.ready;
    await super.doInit();
  }

  protected override async calculateWorkspaceTrust(): Promise<
    boolean | undefined
  > {
    if (
      this.isTemporarySketchWorkspace() &&
      this.temporarySketchesAlreadyAllowed()
    ) {
      return true;
    }
    return super.calculateWorkspaceTrust();
  }

  protected override isUriTrusted(uri: URI): boolean {
    if (
      this.isTemporarySketchUri(uri) &&
      this.temporarySketchesAlreadyAllowed()
    ) {
      return true;
    }
    return super.isUriTrusted(uri);
  }

  override async addToTrustedFolders(): Promise<void> {
    if (this.isTemporarySketchWorkspace()) {
      await this.rememberTemporarySketchTrust(true);
      return;
    }
    await super.addToTrustedFolders();
  }

  override async setWorkspaceTrust(
    trusted: boolean,
    reload = true
  ): Promise<void> {
    await super.setWorkspaceTrust(trusted, reload);
    if (this.isTemporarySketchWorkspace()) {
      await this.rememberTemporarySketchTrust(trusted);
    }
  }

  protected temporarySketchesAlreadyAllowed(): boolean {
    if (this.arduinoPreferences[TEMPORARY_SKETCH_TRUST]) {
      return true;
    }
    const trustedFolders =
      this.workspaceTrustPref[WORKSPACE_TRUST_TRUSTED_FOLDERS] || [];
    return trustedFolders.some((folder) => folder.includes(TEMP_SKETCH_MARKER));
  }

  protected isTemporarySketchWorkspace(): boolean {
    return this.getWorkspaceUris().some((uri) => this.isTemporarySketchUri(uri));
  }

  protected isTemporarySketchUri(uri: URI): boolean {
    return uri.path.toString().includes(TEMP_SKETCH_MARKER);
  }

  protected async rememberTemporarySketchTrust(trusted: boolean): Promise<void> {
    if (this.arduinoPreferences[TEMPORARY_SKETCH_TRUST] === trusted) {
      return;
    }
    await this.preferences.set(
      TEMPORARY_SKETCH_TRUST,
      trusted,
      PreferenceScope.User
    );
  }
}

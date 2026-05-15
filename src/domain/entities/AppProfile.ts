import { FilterProfile } from '@/domain/types/enums';
import { Result, ok, err, ValidationError } from '@/domain/types/Result';

/**
 * Entity representing per-app VPN control profile.
 * Determines how the VPN filter behaves for a specific application.
 */
export class AppProfile {
  public readonly bundleId: string;
  public readonly appName: string;
  public readonly icon: string;
  public readonly isWhitelisted: boolean;
  public readonly filterProfile: FilterProfile;

  private constructor(props: {
    bundleId: string;
    appName: string;
    icon: string;
    isWhitelisted: boolean;
    filterProfile: FilterProfile;
  }) {
    this.bundleId = props.bundleId;
    this.appName = props.appName;
    this.icon = props.icon;
    this.isWhitelisted = props.isWhitelisted;
    this.filterProfile = props.filterProfile;
    Object.freeze(this);
  }

  /**
   * Factory method to create a new AppProfile.
   * Returns Result<T> so callers can handle validation errors without try/catch.
   */
  public static create(props: {
    bundleId: string;
    appName: string;
    icon?: string;
    isWhitelisted?: boolean;
    filterProfile?: FilterProfile;
  }): Result<AppProfile> {
    if (!props.bundleId.trim()) {
      return err(new ValidationError('AppProfile bundleId cannot be empty'));
    }

    if (!props.appName.trim()) {
      return err(new ValidationError('AppProfile appName cannot be empty'));
    }

    return ok(
      new AppProfile({
        bundleId: props.bundleId.trim(),
        appName: props.appName.trim(),
        icon: props.icon ?? '',
        isWhitelisted: props.isWhitelisted ?? false,
        filterProfile: props.filterProfile ?? FilterProfile.Default,
      }),
    );
  }

  /**
   * Reconstitute an AppProfile from persistence.
   */
  public static reconstitute(props: {
    bundleId: string;
    appName: string;
    icon: string;
    isWhitelisted: boolean;
    filterProfile: FilterProfile;
  }): AppProfile {
    return new AppProfile(props);
  }

  /**
   * Create a new profile with updated whitelist status.
   */
  public withWhitelisted(isWhitelisted: boolean): AppProfile {
    return new AppProfile({
      bundleId: this.bundleId,
      appName: this.appName,
      icon: this.icon,
      isWhitelisted,
      filterProfile: this.filterProfile,
    });
  }

  /**
   * Create a new profile with updated filter profile.
   */
  public withFilterProfile(filterProfile: FilterProfile): AppProfile {
    return new AppProfile({
      bundleId: this.bundleId,
      appName: this.appName,
      icon: this.icon,
      isWhitelisted: this.isWhitelisted,
      filterProfile,
    });
  }

  /**
   * Whether this app bypasses the VPN entirely.
   */
  public get bypassesVpn(): boolean {
    return this.filterProfile === FilterProfile.None;
  }

  /**
   * Whether this app uses strict filtering (blocks more categories).
   */
  public get usesStrictFiltering(): boolean {
    return this.filterProfile === FilterProfile.Strict;
  }
}

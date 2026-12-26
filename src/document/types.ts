export type CoverStyle = 'linen' | 'leather' | 'pastel' | 'kraft';

export type CoverType = 'palette' | 'preset' | 'custom';

export type PaperPattern = 'plain' | 'lined' | 'grid' | 'dots';

export type PageType = 'freeform' | 'diary' | 'scrapbook' | 'bullet';

export type TextFontCategory = 'serif' | 'handwriting' | 'sans' | 'typewriter';

export type TextFontId =
  | 'handwriting'
  | 'script'
  | 'serif'
  | 'clean'
  // Elegant / Serif
  | 'playfair-display'
  | 'lora'
  | 'cormorant-garamond'
  | 'merriweather'
  | 'libre-baskerville'
  // Handwriting / Script
  | 'dancing-script'
  | 'caveat'
  | 'sacramento'
  | 'pacifico'
  | 'satisfy'
  | 'kalam'
  | 'patrick-hand'
  // Modern / Sans-serif
  | 'poppins'
  | 'nunito'
  | 'montserrat'
  | 'raleway'
  | 'quicksand'
  | 'josefin-sans'
  // Typewriter / Vintage
  | 'special-elite'
  | 'courier-prime'
  | 'ibm-plex-mono'
  | 'jetbrains-mono';

export type PhotoFrameStyle = 'clean' | 'rounded' | 'polaroid' | 'taped';

export type StickyNoteStyle = 'classic' | 'torn' | 'taped';

export type DecorativeVariant =
  | 'washi_tape'
  | 'ribbon_banner'
  | 'wax_seal'
  | 'paper_clip'
  | 'divider_line';

export type PageObjectType =
  | 'text'
  | 'photo'
  | 'sticker'
  | 'sticky_note'
  | 'drawing'
  | 'decorative';

export interface PageDimensions {
  width: number;
  height: number;
}

export interface Position {
  x: number;
  y: number;
}

export interface Dimensions {
  width: number;
  height: number;
}

export interface PaperBackground {
  backgroundId: string;
  label: string;
  color: string;
  pattern: PaperPattern;
  patternColor: string;
  textureOpacity: number;
  themeAssetId?: string;
}

export type JournalTypeLabel =
  | 'Personal Diary'
  | 'Planner'
  | 'Travel Memories'
  | 'Scrapbook'
  | 'Project Journal';

export type JournalVisibility = 'private' | 'shared';
export type JournalMemberRole = 'owner' | 'editor' | 'viewer';
export type JournalMemberStatus = 'active' | 'removed';
export type JournalInvitationKind = 'invitation' | 'join_request';
export type JournalInvitationStatus =
  | 'pending'
  | 'accepted'
  | 'declined'
  | 'cancelled'
  | 'expired';
export type NotificationType =
  | 'journal_invitation'
  | 'join_request'
  | 'invitation_accepted'
  | 'invitation_declined'
  | 'member_joined'
  | 'member_removed'
  | 'role_changed';

export interface JournalUserRef {
  id: string;
  name: string;
  avatarColor?: string;
  avatarUrl?: string;
}

export interface JournalCollaborator extends JournalUserRef {
  role: 'editor' | 'viewer';
  status?: JournalMemberStatus;
  canEditOthers?: boolean;
  canDeleteOthers?: boolean;
  addedAt?: number;
}

export interface JournalCurrentUserPermissions {
  canEditOthers: boolean;
  canDeleteOthers: boolean;
}

export interface JournalInvitation {
  id: string;
  journalId: string;
  senderId: string;
  recipientId: string;
  kind: JournalInvitationKind;
  role: 'editor' | 'viewer';
  message?: string;
  status: JournalInvitationStatus;
  createdAt: number;
  respondedAt?: number;
  expiresAt: number;
  journalTitle: string;
  journalCoverId?: string;
  journalCoverType?: CoverType;
  journalCoverColor: string;
  journalAccentColor: string;
  journalCoverStyle: CoverStyle;
  journalCoverImageUri?: string;
  senderName: string;
  senderAvatarUrl?: string;
  recipientName: string;
  recipientAvatarUrl?: string;
}

export interface AppNotification {
  id: string;
  userId: string;
  actorId?: string;
  journalId?: string;
  invitationId?: string;
  type: NotificationType;
  title: string;
  body: string;
  metadata?: Record<string, unknown>;
  readAt?: number;
  createdAt: number;
}

export interface JoinCodeResult {
  outcome:
    | 'already_owner'
    | 'already_member'
    | 'already_pending'
    | 'has_invitation'
    | 'request_sent';
  invitationId: string | null;
  journalId: string;
  journalTitle: string;
  existingRole: string | null;
}

export interface InviteUserPreview {
  userId: string;
  fullName: string;
  avatarUrl?: string;
}

export interface JournalPermissions {
  canEdit: boolean;
  canRename: boolean;
  canChangeCover: boolean;
  canManageSharing: boolean;
  canDuplicate: boolean;
  canDelete: boolean;
}

export type AppearancePreference = 'light' | 'dark' | 'system';

export interface UserPreferences {
  appearance: AppearancePreference;
  dailyReminderEnabled: boolean;
  weeklyDigestEnabled: boolean;
  autoLocalBackup: boolean;
}

export interface UserProfile {
  id: string;
  displayName: string;
  avatarColor: string;
  avatarUri?: string;
}

export interface JournalSharingPermissions {
  allowCollaboration: boolean;
  allowEditOthers: boolean;
  allowDeleteOthers: boolean;
}

export interface Journal {
  id: string;
  title: string;
  subtitle?: string;
  journalType?: JournalTypeLabel;
  coverStyle: CoverStyle;
  coverColor: string;
  accentColor: string;
  coverId?: string;
  coverType?: CoverType;
  coverImageUri?: string;
  defaultBackground: PaperBackground;
  pageIds: string[];
  ownerId?: string;
  ownerName?: string;
  ownerAvatarUrl?: string;
  visibility?: JournalVisibility;
  shareCode?: string;
  currentUserRole?: JournalMemberRole;
  currentUserPermissions?: JournalCurrentUserPermissions;
  isSharedWithMe?: boolean;
  sharedBy?: JournalUserRef;
  collaborators?: JournalCollaborator[];
  permissions?: JournalPermissions;
  sharingPermissions?: JournalSharingPermissions;
  createdAt: number;
  updatedAt: number;
}

export interface NormalizedCropRect {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface BasePageObject {
  id: string;
  name?: string;
  creatorId?: string;
  objectType: PageObjectType;
  position: Position;
  dimensions: Dimensions;
  rotation: number;
  layerOrder: number;
  opacity: number;
  locked?: boolean;
}

export interface TextObjectContent {
  text: string;
  fontId: TextFontId;
  fontSize: number;
  color: string;
  align: 'left' | 'center' | 'right';
  highlightColor?: string;
  bold?: boolean;
  italic?: boolean;
  underline?: boolean;
  strikethrough?: boolean;
  lineHeightMultiplier?: number;
  paragraphSpacing?: number;
  listMode?: 'none' | 'bullet';
}

export interface PhotoObjectContent {
  assetId: string;
  /** Canonical remote path in Supabase Storage (`<journalId>/<assetId>.<ext>`). */
  storagePath?: string;
  sourceWidth: number;
  sourceHeight: number;
  crop: NormalizedCropRect;
  frameStyle: PhotoFrameStyle;
  caption?: string;
}

export interface StickerObjectContent {
  stickerId: string;
  assetPath?: string;
  collectionId?: string;
  creatorId?: string;
  createdAt?: number;
  flipX?: boolean;
}

export interface StickyNoteObjectContent {
  text: string;
  noteColor: string;
  textColor: string;
  fontId: TextFontId;
  style: StickyNoteStyle;
}

export type DrawingToolType =
  | 'ballpoint'
  | 'pencil'
  | 'fountain'
  | 'brush'
  | 'highlighter'
  | 'marker';

export type EraserMode = 'stroke' | 'pixel';

export interface DrawingPoint {
  x: number;
  y: number;
  pressure?: number;
}

export interface DrawingStroke {
  id?: string;
  tool?: DrawingToolType;
  points: DrawingPoint[];
  color: string;
  strokeWidth: number;
  opacity?: number;
}

export interface DrawingObjectContent {
  baseWidth: number;
  baseHeight: number;
  tool?: DrawingToolType;
  color?: string;
  strokeWidth?: number;
  opacity?: number;
  userId?: string;
  createdAt?: number;
  strokes: DrawingStroke[];
}

export interface DecorativeObjectContent {
  variant: DecorativeVariant;
  primaryColor: string;
  secondaryColor?: string;
  label?: string;
}

export interface TextObject extends BasePageObject {
  objectType: 'text';
  content: TextObjectContent;
}

export interface PhotoObject extends BasePageObject {
  objectType: 'photo';
  content: PhotoObjectContent;
}

export interface StickerObject extends BasePageObject {
  objectType: 'sticker';
  content: StickerObjectContent;
}

export interface StickyNoteObject extends BasePageObject {
  objectType: 'sticky_note';
  content: StickyNoteObjectContent;
}

export interface DrawingObject extends BasePageObject {
  objectType: 'drawing';
  content: DrawingObjectContent;
}

export interface DecorativeObject extends BasePageObject {
  objectType: 'decorative';
  content: DecorativeObjectContent;
}

export type PageObject =
  | TextObject
  | PhotoObject
  | StickerObject
  | StickyNoteObject
  | DrawingObject
  | DecorativeObject;

export interface JournalPage {
  schemaVersion: 1;
  id: string;
  journalId: string;
  orderIndex: number;
  pageType: PageType;
  title: string;
  entryDate: string;
  background: PaperBackground;
  dimensions: PageDimensions;
  objects: PageObject[];
  thumbnailAssetId?: string;
  createdAt: number;
  updatedAt: number;
}

export type PageDocument = JournalPage;

export type LocalAssetKind = 'photo' | 'thumbnail' | 'export';

export interface LocalAsset {
  id: string;
  journalId: string;
  kind: LocalAssetKind;
  relativePath: string;
  mimeType: string;
  width: number;
  height: number;
  byteSize: number;
  createdAt: number;
}

export type StickerCategory =
  | 'flowers'
  | 'plants'
  | 'cute'
  | 'weather_seasons'
  | 'work'
  | 'entertainment'
  | 'study'
  | 'agenda'
  | 'festival'
  | 'love'
  | 'party'
  | 'fashion'
  | 'text'
  | 'activities'
  | 'alphabets';

export interface StickerCollection {
  id: string;
  name: string;
  category: StickerCategory;
  cardColor: string;
  previewStickerIds: string[];
  stickerIds: string[];
}

export interface StickerDefinition {
  id: string;
  collectionId: string;
  name: string;
  category: StickerCategory;
  assetPath: string;
  sourceWidth: number;
  sourceHeight: number;
  defaultWidth: number;
  defaultHeight: number;
}

export interface DecorativePreset {
  id: string;
  name: string;
  variant: DecorativeVariant;
  primaryColor: string;
  secondaryColor?: string;
  label?: string;
  defaultWidth: number;
  defaultHeight: number;
}

export interface PageTemplate {
  id: string;
  name: string;
  description: string;
  pageType: PageType;
  background: PaperBackground;
  createObjects: () => PageObject[];
}

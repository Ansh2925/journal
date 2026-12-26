export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[];

export type JournalVisibilityDb = 'private' | 'shared';
export type JournalMemberRoleDb = 'owner' | 'editor' | 'viewer';
export type JournalMemberStatusDb = 'active' | 'removed';
export type JournalInvitationKindDb = 'invitation' | 'join_request';
export type JournalInvitationStatusDb =
  | 'pending'
  | 'accepted'
  | 'declined'
  | 'cancelled'
  | 'expired';
export type NotificationTypeDb =
  | 'journal_invitation'
  | 'join_request'
  | 'invitation_accepted'
  | 'invitation_declined'
  | 'member_joined'
  | 'member_removed'
  | 'role_changed';
export type ElementTypeDb =
  | 'text'
  | 'image'
  | 'sticker'
  | 'drawing'
  | 'sticky_note'
  | 'decorative';

export type Database = {
  __InternalSupabase: {
    PostgrestVersion: '17.1';
  };
  public: {
    Tables: {
      profiles: {
        Row: {
          id: string;
          full_name: string;
          email: string;
          avatar_url: string | null;
          created_at: string;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          id: string;
          full_name: string;
          email: string;
          avatar_url?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          full_name?: string;
          email?: string;
          avatar_url?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      journals: {
        Row: {
          id: string;
          owner_id: string;
          title: string;
          description: string | null;
          cover_url: string | null;
          cover_id: string | null;
          cover_type: string;
          visibility: JournalVisibilityDb;
          share_code: string | null;
          metadata: Json;
          created_at: string;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          id?: string;
          owner_id: string;
          title: string;
          description?: string | null;
          cover_url?: string | null;
          cover_id?: string | null;
          cover_type?: string;
          visibility?: JournalVisibilityDb;
          share_code?: string | null;
          metadata?: Json;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          owner_id?: string;
          title?: string;
          description?: string | null;
          cover_url?: string | null;
          cover_id?: string | null;
          cover_type?: string;
          visibility?: JournalVisibilityDb;
          share_code?: string | null;
          metadata?: Json;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'journals_owner_id_fkey';
            columns: ['owner_id'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
        ];
      };
      journal_members: {
        Row: {
          id: string;
          journal_id: string;
          user_id: string;
          role: JournalMemberRoleDb;
          status: JournalMemberStatusDb;
          can_edit_others: boolean;
          can_delete_others: boolean;
          joined_at: string;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          id?: string;
          journal_id: string;
          user_id: string;
          role?: JournalMemberRoleDb;
          status?: JournalMemberStatusDb;
          can_edit_others?: boolean;
          can_delete_others?: boolean;
          joined_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          journal_id?: string;
          user_id?: string;
          role?: JournalMemberRoleDb;
          status?: JournalMemberStatusDb;
          can_edit_others?: boolean;
          can_delete_others?: boolean;
          joined_at?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'journal_members_journal_id_fkey';
            columns: ['journal_id'];
            isOneToOne: false;
            referencedRelation: 'journals';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'journal_members_user_id_fkey';
            columns: ['user_id'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
        ];
      };
      pages: {
        Row: {
          id: string;
          journal_id: string;
          title: string;
          page_order: number;
          background: Json;
          page_type: string;
          entry_date: string | null;
          dimensions: Json;
          created_at: string;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          id?: string;
          journal_id: string;
          title: string;
          page_order?: number;
          background?: Json;
          page_type?: string;
          entry_date?: string | null;
          dimensions?: Json;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          journal_id?: string;
          title?: string;
          page_order?: number;
          background?: Json;
          page_type?: string;
          entry_date?: string | null;
          dimensions?: Json;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'pages_journal_id_fkey';
            columns: ['journal_id'];
            isOneToOne: false;
            referencedRelation: 'journals';
            referencedColumns: ['id'];
          },
        ];
      };
      elements: {
        Row: {
          id: string;
          page_id: string;
          user_id: string | null;
          type: ElementTypeDb;
          content: Json;
          position_x: number;
          position_y: number;
          width: number;
          height: number;
          rotation: number;
          z_index: number;
          created_at: string;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          id?: string;
          page_id: string;
          user_id?: string | null;
          type: ElementTypeDb;
          content?: Json;
          position_x: number;
          position_y: number;
          width: number;
          height: number;
          rotation?: number;
          z_index?: number;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          page_id?: string;
          user_id?: string | null;
          type?: ElementTypeDb;
          content?: Json;
          position_x?: number;
          position_y?: number;
          width?: number;
          height?: number;
          rotation?: number;
          z_index?: number;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'elements_page_id_fkey';
            columns: ['page_id'];
            isOneToOne: false;
            referencedRelation: 'pages';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'elements_user_id_fkey';
            columns: ['user_id'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
        ];
      };
      element_history: {
        Row: {
          id: string;
          element_id: string;
          user_id: string | null;
          previous_data: Json;
          created_at: string;
        };
        ComputedFields: never;
        Insert: {
          id?: string;
          element_id: string;
          user_id?: string | null;
          previous_data: Json;
          created_at?: string;
        };
        Update: {
          id?: string;
          element_id?: string;
          user_id?: string | null;
          previous_data?: Json;
          created_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'element_history_element_id_fkey';
            columns: ['element_id'];
            isOneToOne: false;
            referencedRelation: 'elements';
            referencedColumns: ['id'];
          },
        ];
      };
      journal_settings: {
        Row: {
          id: string;
          journal_id: string;
          allow_collaboration: boolean;
          can_edit_others: boolean;
          can_delete_others: boolean;
          created_at: string;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          id?: string;
          journal_id: string;
          allow_collaboration?: boolean;
          can_edit_others?: boolean;
          can_delete_others?: boolean;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          journal_id?: string;
          allow_collaboration?: boolean;
          can_edit_others?: boolean;
          can_delete_others?: boolean;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'journal_settings_journal_id_fkey';
            columns: ['journal_id'];
            isOneToOne: true;
            referencedRelation: 'journals';
            referencedColumns: ['id'];
          },
        ];
      };
      journal_invitations: {
        Row: {
          id: string;
          journal_id: string;
          sender_id: string;
          recipient_id: string;
          kind: JournalInvitationKindDb;
          role: 'editor' | 'viewer';
          message: string | null;
          status: JournalInvitationStatusDb;
          created_at: string;
          responded_at: string | null;
          expires_at: string;
        };
        ComputedFields: never;
        Insert: {
          id?: string;
          journal_id: string;
          sender_id: string;
          recipient_id: string;
          kind?: JournalInvitationKindDb;
          role?: 'editor' | 'viewer';
          message?: string | null;
          status?: JournalInvitationStatusDb;
          created_at?: string;
          responded_at?: string | null;
          expires_at?: string;
        };
        Update: {
          id?: string;
          journal_id?: string;
          sender_id?: string;
          recipient_id?: string;
          kind?: JournalInvitationKindDb;
          role?: 'editor' | 'viewer';
          message?: string | null;
          status?: JournalInvitationStatusDb;
          created_at?: string;
          responded_at?: string | null;
          expires_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'journal_invitations_journal_id_fkey';
            columns: ['journal_id'];
            isOneToOne: false;
            referencedRelation: 'journals';
            referencedColumns: ['id'];
          },
        ];
      };
      notifications: {
        Row: {
          id: string;
          user_id: string;
          actor_id: string | null;
          journal_id: string | null;
          invitation_id: string | null;
          type: NotificationTypeDb;
          title: string;
          body: string;
          metadata: Json;
          dedupe_key: string | null;
          read_at: string | null;
          created_at: string;
        };
        ComputedFields: never;
        Insert: {
          id?: string;
          user_id: string;
          actor_id?: string | null;
          journal_id?: string | null;
          invitation_id?: string | null;
          type: NotificationTypeDb;
          title: string;
          body?: string;
          metadata?: Json;
          dedupe_key?: string | null;
          read_at?: string | null;
          created_at?: string;
        };
        Update: {
          id?: string;
          user_id?: string;
          actor_id?: string | null;
          journal_id?: string | null;
          invitation_id?: string | null;
          type?: NotificationTypeDb;
          title?: string;
          body?: string;
          metadata?: Json;
          dedupe_key?: string | null;
          read_at?: string | null;
          created_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'notifications_journal_id_fkey';
            columns: ['journal_id'];
            isOneToOne: false;
            referencedRelation: 'journals';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'notifications_invitation_id_fkey';
            columns: ['invitation_id'];
            isOneToOne: false;
            referencedRelation: 'journal_invitations';
            referencedColumns: ['id'];
          },
        ];
      };
      element_locks: {
        Row: {
          id: string;
          journal_id: string;
          element_id: string;
          user_id: string;
          locked_at: string;
          expires_at: string;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          id?: string;
          journal_id: string;
          element_id: string;
          user_id: string;
          locked_at?: string;
          expires_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          journal_id?: string;
          element_id?: string;
          user_id?: string;
          locked_at?: string;
          expires_at?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'element_locks_journal_id_fkey';
            columns: ['journal_id'];
            isOneToOne: false;
            referencedRelation: 'journals';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'element_locks_element_id_fkey';
            columns: ['element_id'];
            isOneToOne: true;
            referencedRelation: 'elements';
            referencedColumns: ['id'];
          },
        ];
      };
    };
    Views: {
      [_ in never]: never;
    };
    Functions: {
      share_journal_by_email: {
        Args: {
          target_journal_id: string;
          target_email: string;
          target_role?: string;
          edit_others?: boolean;
          delete_others?: boolean;
        };
        Returns: {
          user_id: string;
          full_name: string;
          email: string;
          avatar_url: string | null;
          role: string;
          joined_at: string;
        }[];
      };
      enable_journal_sharing: {
        Args: {
          target_journal_id: string;
          allow_collab?: boolean;
        };
        Returns: {
          journal_id: string;
          visibility: string;
          share_code: string | null;
          allow_collaboration: boolean;
        }[];
      };
      disable_journal_sharing: {
        Args: {
          target_journal_id: string;
          revoke_members?: boolean;
        };
        Returns: {
          journal_id: string;
          visibility: string;
          share_code: string | null;
          allow_collaboration: boolean;
        }[];
      };
      regenerate_journal_share_code: {
        Args: {
          target_journal_id: string;
        };
        Returns: string;
      };
      update_journal_collaboration_settings: {
        Args: {
          target_journal_id: string;
          p_allow_collaboration: boolean;
          p_can_edit_others: boolean;
          p_can_delete_others: boolean;
        };
        Returns: Database['public']['Tables']['journal_settings']['Row'];
      };
      find_user_for_invite: {
        Args: {
          target_email: string;
        };
        Returns: {
          user_id: string;
          full_name: string;
          avatar_url: string | null;
        }[];
      };
      send_journal_invitation: {
        Args: {
          target_journal_id: string;
          target_recipient_email: string;
          target_role?: string;
          p_message?: string | null;
        };
        Returns: Database['public']['Tables']['journal_invitations']['Row'];
      };
      request_join_journal_by_code: {
        Args: {
          raw_code: string;
          p_message?: string | null;
        };
        Returns: {
          outcome: string;
          invitation_id: string | null;
          journal_id: string;
          journal_title: string;
          existing_role: string | null;
        }[];
      };
      respond_to_journal_invitation: {
        Args: {
          target_invitation_id: string;
          decision: string;
          approved_role?: string | null;
        };
        Returns: Database['public']['Tables']['journal_invitations']['Row'];
      };
      cancel_journal_invitation: {
        Args: {
          target_invitation_id: string;
        };
        Returns: Database['public']['Tables']['journal_invitations']['Row'];
      };
      update_journal_member_permissions: {
        Args: {
          target_journal_id: string;
          target_member_user_id: string;
          next_role: string;
          next_can_edit_others?: boolean | null;
          next_can_delete_others?: boolean | null;
        };
        Returns: Database['public']['Tables']['journal_members']['Row'];
      };
      remove_journal_member: {
        Args: {
          target_journal_id: string;
          target_member_user_id: string;
        };
        Returns: undefined;
      };
      get_my_invitations: {
        Args: Record<PropertyKey, never>;
        Returns: {
          id: string;
          journal_id: string;
          sender_id: string;
          recipient_id: string;
          kind: string;
          role: string;
          message: string | null;
          status: string;
          created_at: string;
          responded_at: string | null;
          expires_at: string;
          journal_title: string;
          journal_cover_id: string | null;
          journal_cover_type: string | null;
          journal_cover_url: string | null;
          journal_metadata: Json;
          sender_name: string;
          sender_avatar_url: string | null;
          recipient_name: string;
          recipient_avatar_url: string | null;
        }[];
      };
      mark_notifications_read: {
        Args: {
          notification_ids?: string[] | null;
        };
        Returns: number;
      };
      acquire_element_lock: {
        Args: {
          p_journal_id: string;
          p_element_id: string;
        };
        Returns: {
          success: boolean;
          lock_id: string | null;
          journal_id: string;
          element_id: string;
          locked_by: string | null;
          username: string | null;
          avatar_url: string | null;
          locked_at: string | null;
          expires_at: string | null;
          reason: string;
        }[];
      };
      renew_element_lock: {
        Args: {
          p_journal_id: string;
          p_element_id: string;
        };
        Returns: {
          success: boolean;
          locked_by: string | null;
          username: string | null;
          avatar_url: string | null;
          expires_at: string | null;
        }[];
      };
      release_element_lock: {
        Args: {
          p_journal_id: string;
          p_element_id: string;
        };
        Returns: boolean;
      };
      release_my_journal_element_locks: {
        Args: {
          p_journal_id: string;
        };
        Returns: number;
      };
      get_journal_element_locks: {
        Args: {
          p_journal_id: string;
        };
        Returns: {
          id: string;
          journal_id: string;
          element_id: string;
          user_id: string;
          username: string;
          avatar_url: string | null;
          locked_at: string;
          expires_at: string;
          updated_at: string;
        }[];
      };
    };
    Enums: {
      [_ in never]: never;
    };
    CompositeTypes: {
      [_ in never]: never;
    };
  };
};

export type ProfileRow = Database['public']['Tables']['profiles']['Row'];
export type JournalDbRow = Database['public']['Tables']['journals']['Row'];
export type JournalMemberRow = Database['public']['Tables']['journal_members']['Row'];
export type PageDbRow = Database['public']['Tables']['pages']['Row'];
export type ElementDbRow = Database['public']['Tables']['elements']['Row'];
export type ElementHistoryRow = Database['public']['Tables']['element_history']['Row'];
export type JournalSettingsRow = Database['public']['Tables']['journal_settings']['Row'];
export type JournalInvitationRow = Database['public']['Tables']['journal_invitations']['Row'];
export type NotificationRow = Database['public']['Tables']['notifications']['Row'];
export type ElementLockRow = Database['public']['Tables']['element_locks']['Row'];

export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[];

export type Database = {
  public: {
    Tables: {
      users: {
        Row: {
          id: string;
          phone_number: string | null;
          display_name: string;
          avatar_url: string | null;
          expo_push_token: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id: string;
          phone_number?: string | null;
          display_name: string;
          avatar_url?: string | null;
          expo_push_token?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          phone_number?: string;
          display_name?: string;
          avatar_url?: string | null;
          expo_push_token?: string | null;
          updated_at?: string;
        };
        Relationships: [];
      };
      groups: {
        Row: {
          id: string;
          name: string;
          invite_code: string;
          owner_id: string;
          created_at: string;
        };
        Insert: {
          id?: string;
          name: string;
          invite_code: string;
          owner_id: string;
          created_at?: string;
        };
        Update: {
          name?: string;
          invite_code?: string;
          owner_id?: string;
        };
        Relationships: [];
      };
      group_members: {
        Row: {
          id: string;
          group_id: string;
          user_id: string;
          role: "owner" | "admin" | "member" | "viewer";
          notifications_enabled: boolean;
          joined_at: string;
        };
        Insert: {
          id?: string;
          group_id: string;
          user_id: string;
          role?: "owner" | "admin" | "member" | "viewer";
          notifications_enabled?: boolean;
          joined_at?: string;
        };
        Update: {
          role?: "owner" | "admin" | "member" | "viewer";
          notifications_enabled?: boolean;
        };
        Relationships: [];
      };
      subjects: {
        Row: {
          id: string;
          group_id: string;
          name: string;
          date_of_birth: string | null;
          avatar_url: string | null;
          created_by: string;
          created_at: string;
        };
        Insert: {
          id?: string;
          group_id: string;
          name: string;
          date_of_birth?: string | null;
          avatar_url?: string | null;
          created_by: string;
          created_at?: string;
        };
        Update: {
          name?: string;
          date_of_birth?: string | null;
          avatar_url?: string | null;
        };
        Relationships: [];
      };
      photos: {
        Row: {
          id: string;
          group_id: string;
          uploader_id: string;
          original_hash: string | null;
          file_url: string;
          thumb_url: string;
          media_type: "photo" | "video";
          duration_sec: number | null;
          mime_type: string;
          file_size_bytes: number;
          width_px: number | null;
          height_px: number | null;
          taken_at: string | null;
          status: "uploaded" | "processing" | "ready" | "failed";
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          group_id: string;
          uploader_id: string;
          original_hash?: string | null;
          file_url: string;
          thumb_url: string;
          media_type: "photo" | "video";
          duration_sec?: number | null;
          mime_type: string;
          file_size_bytes: number;
          width_px?: number | null;
          height_px?: number | null;
          taken_at?: string | null;
          status?: "uploaded" | "processing" | "ready" | "failed";
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          file_url?: string;
          thumb_url?: string;
          status?: "uploaded" | "processing" | "ready" | "failed";
          updated_at?: string;
        };
        Relationships: [];
      };
      photo_subjects: {
        Row: {
          id: string;
          photo_id: string;
          subject_id: string;
          confidence_score: number;
          tagged_by: string;
          tagged_at: string;
        };
        Insert: {
          id?: string;
          photo_id: string;
          subject_id: string;
          confidence_score?: number;
          tagged_by: string;
          tagged_at?: string;
        };
        Update: {
          confidence_score?: number;
        };
        Relationships: [];
      };
      reactions: {
        Row: {
          id: string;
          photo_id: string;
          user_id: string;
          emoji: "❤️" | "😍" | "😂" | "🥹";
          created_at: string;
        };
        Insert: {
          id?: string;
          photo_id: string;
          user_id: string;
          emoji: "❤️" | "😍" | "😂" | "🥹";
          created_at?: string;
        };
        Update: never;
        Relationships: [];
      };
      comments: {
        Row: {
          id: string;
          photo_id: string;
          user_id: string;
          body: string;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          photo_id: string;
          user_id: string;
          body: string;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          body?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      push_notifications: {
        Row: {
          id: string;
          photo_id: string;
          recipient_id: string;
          status: "sent" | "failed";
          sent_at: string;
        };
        Insert: {
          id?: string;
          photo_id: string;
          recipient_id: string;
          status: "sent" | "failed";
          sent_at?: string;
        };
        Update: {
          status?: "sent" | "failed";
        };
        Relationships: [];
      };
    };
    Views: Record<string, never>;
    Functions: Record<string, never>;
    Enums: Record<string, never>;
  };
};

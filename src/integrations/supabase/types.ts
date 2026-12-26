export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "14.18"
  }
  graphql_public: {
    Tables: {
      [_ in never]: never
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      graphql: {
        Args: {
          extensions?: Json
          operationName?: string
          query?: string
          variables?: Json
        }
        Returns: Json
      }
    }
    Enums: {
      [_ in never]: never
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
  public: {
    Tables: {
      account_deletion_requests: {
        Row: {
          created_at: string
          email: string
          id: string
          reason: string | null
          status: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          email: string
          id?: string
          reason?: string | null
          status?: string
        }
        Update: {
          created_at?: string
          email?: string
          id?: string
          reason?: string | null
          status?: string
        }
        Relationships: []
      }
      announcements: {
        Row: {
          content: string
          created_at: string | null
          created_by: string | null
          expires_at: string | null
          group_id: string | null
          id: string
          is_active: boolean | null
          priority: string
          title: string
        }
        ComputedFields: never
        Insert: {
          content: string
          created_at?: string | null
          created_by?: string | null
          expires_at?: string | null
          group_id?: string | null
          id?: string
          is_active?: boolean | null
          priority?: string
          title: string
        }
        Update: {
          content?: string
          created_at?: string | null
          created_by?: string | null
          expires_at?: string | null
          group_id?: string | null
          id?: string
          is_active?: boolean | null
          priority?: string
          title?: string
        }
        Relationships: [
          {
            foreignKeyName: "announcements_group_id_fkey"
            columns: ["group_id"]
            isOneToOne: false
            referencedRelation: "music_groups"
            referencedColumns: ["id"]
          },
        ]
      }
      app_settings: {
        Row: {
          key: string
          value: string
        }
        ComputedFields: never
        Insert: {
          key: string
          value: string
        }
        Update: {
          key?: string
          value?: string
        }
        Relationships: []
      }
      chat_messages: {
        Row: {
          author_id: string
          content: string
          created_at: string | null
          file_type: string | null
          file_url: string | null
          group_id: string | null
          id: string
          updated_at: string | null
        }
        ComputedFields: never
        Insert: {
          author_id: string
          content: string
          created_at?: string | null
          file_type?: string | null
          file_url?: string | null
          group_id?: string | null
          id?: string
          updated_at?: string | null
        }
        Update: {
          author_id?: string
          content?: string
          created_at?: string | null
          file_type?: string | null
          file_url?: string | null
          group_id?: string | null
          id?: string
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "chat_messages_group_id_fkey"
            columns: ["group_id"]
            isOneToOne: false
            referencedRelation: "music_groups"
            referencedColumns: ["id"]
          },
        ]
      }
      events: {
        Row: {
          created_at: string | null
          created_by: string | null
          description: string | null
          event_date: string
          event_type: Database["public"]["Enums"]["event_type"] | null
          group_id: string | null
          id: string
          location: string | null
          songs_to_practice: string[] | null
          title: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string | null
          created_by?: string | null
          description?: string | null
          event_date: string
          event_type?: Database["public"]["Enums"]["event_type"] | null
          group_id?: string | null
          id?: string
          location?: string | null
          songs_to_practice?: string[] | null
          title: string
        }
        Update: {
          created_at?: string | null
          created_by?: string | null
          description?: string | null
          event_date?: string
          event_type?: Database["public"]["Enums"]["event_type"] | null
          group_id?: string | null
          id?: string
          location?: string | null
          songs_to_practice?: string[] | null
          title?: string
        }
        Relationships: [
          {
            foreignKeyName: "events_group_id_fkey"
            columns: ["group_id"]
            isOneToOne: false
            referencedRelation: "music_groups"
            referencedColumns: ["id"]
          },
        ]
      }
      favorite_songs: {
        Row: {
          created_at: string
          id: string
          song_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          song_id: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          song_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "favorite_songs_song_id_fkey"
            columns: ["song_id"]
            isOneToOne: false
            referencedRelation: "songs"
            referencedColumns: ["id"]
          },
        ]
      }
      forum_likes: {
        Row: {
          created_at: string | null
          id: string
          post_id: string | null
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string | null
          id?: string
          post_id?: string | null
          user_id?: string | null
        }
        Update: {
          created_at?: string | null
          id?: string
          post_id?: string | null
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "forum_likes_post_id_fkey"
            columns: ["post_id"]
            isOneToOne: false
            referencedRelation: "forum_posts"
            referencedColumns: ["id"]
          },
        ]
      }
      forum_posts: {
        Row: {
          author_id: string
          category: string | null
          content: string
          created_at: string | null
          file_type: string | null
          file_url: string | null
          group_id: string | null
          id: string
          likes: number | null
          title: string
          updated_at: string | null
        }
        ComputedFields: never
        Insert: {
          author_id: string
          category?: string | null
          content: string
          created_at?: string | null
          file_type?: string | null
          file_url?: string | null
          group_id?: string | null
          id?: string
          likes?: number | null
          title: string
          updated_at?: string | null
        }
        Update: {
          author_id?: string
          category?: string | null
          content?: string
          created_at?: string | null
          file_type?: string | null
          file_url?: string | null
          group_id?: string | null
          id?: string
          likes?: number | null
          title?: string
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "forum_posts_group_id_fkey"
            columns: ["group_id"]
            isOneToOne: false
            referencedRelation: "music_groups"
            referencedColumns: ["id"]
          },
        ]
      }
      forum_replies: {
        Row: {
          author_id: string
          content: string
          created_at: string | null
          id: string
          post_id: string
        }
        ComputedFields: never
        Insert: {
          author_id: string
          content: string
          created_at?: string | null
          id?: string
          post_id: string
        }
        Update: {
          author_id?: string
          content?: string
          created_at?: string | null
          id?: string
          post_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "forum_replies_post_id_fkey"
            columns: ["post_id"]
            isOneToOne: false
            referencedRelation: "forum_posts"
            referencedColumns: ["id"]
          },
        ]
      }
      group_join_requests: {
        Row: {
          created_at: string | null
          display_name: string
          group_id: string
          id: string
          instrument: string | null
          message: string | null
          reviewed_at: string | null
          reviewed_by: string | null
          status: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string | null
          display_name: string
          group_id: string
          id?: string
          instrument?: string | null
          message?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          status?: string
          user_id: string
        }
        Update: {
          created_at?: string | null
          display_name?: string
          group_id?: string
          id?: string
          instrument?: string | null
          message?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          status?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "fk_group_join_requests_profiles"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "group_join_requests_group_id_fkey"
            columns: ["group_id"]
            isOneToOne: false
            referencedRelation: "music_groups"
            referencedColumns: ["id"]
          },
        ]
      }
      group_members: {
        Row: {
          bio: string | null
          created_at: string | null
          display_name: string | null
          group_id: string
          id: string
          instrument: string | null
          joined_at: string | null
          role: string
          status: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          bio?: string | null
          created_at?: string | null
          display_name?: string | null
          group_id: string
          id?: string
          instrument?: string | null
          joined_at?: string | null
          role?: string
          status?: string
          user_id: string
        }
        Update: {
          bio?: string | null
          created_at?: string | null
          display_name?: string | null
          group_id?: string
          id?: string
          instrument?: string | null
          joined_at?: string | null
          role?: string
          status?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "fk_group_members_profiles"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "group_members_group_id_fkey"
            columns: ["group_id"]
            isOneToOne: false
            referencedRelation: "music_groups"
            referencedColumns: ["id"]
          },
        ]
      }
      group_payments: {
        Row: {
          amount: number
          created_at: string | null
          currency: string | null
          group_id: string
          id: string
          payer_email: string | null
          payment_id: string | null
          payment_type: string | null
          plan: string
          preference_id: string | null
          status: string
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          amount: number
          created_at?: string | null
          currency?: string | null
          group_id: string
          id?: string
          payer_email?: string | null
          payment_id?: string | null
          payment_type?: string | null
          plan: string
          preference_id?: string | null
          status: string
          user_id?: string | null
        }
        Update: {
          amount?: number
          created_at?: string | null
          currency?: string | null
          group_id?: string
          id?: string
          payer_email?: string | null
          payment_id?: string | null
          payment_type?: string | null
          plan?: string
          preference_id?: string | null
          status?: string
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "group_payments_group_id_fkey"
            columns: ["group_id"]
            isOneToOne: false
            referencedRelation: "music_groups"
            referencedColumns: ["id"]
          },
        ]
      }
      live_comments: {
        Row: {
          created_at: string | null
          id: string
          message: string
          session_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string | null
          id?: string
          message: string
          session_id: string
          user_id: string
        }
        Update: {
          created_at?: string | null
          id?: string
          message?: string
          session_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "live_comments_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: false
            referencedRelation: "live_sessions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "live_comments_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      live_session_participants: {
        Row: {
          created_at: string | null
          id: string
          role_in_service: string | null
          session_id: string | null
          status: string | null
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string | null
          id?: string
          role_in_service?: string | null
          session_id?: string | null
          status?: string | null
          user_id?: string | null
        }
        Update: {
          created_at?: string | null
          id?: string
          role_in_service?: string | null
          session_id?: string | null
          status?: string | null
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "live_session_participants_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: false
            referencedRelation: "live_sessions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "live_session_participants_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      live_sessions: {
        Row: {
          created_at: string | null
          created_by: string | null
          current_position: number | null
          current_song_id: string | null
          ended_at: string | null
          id: string
          is_active: boolean | null
          setlist_id: string
          started_at: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string | null
          created_by?: string | null
          current_position?: number | null
          current_song_id?: string | null
          ended_at?: string | null
          id?: string
          is_active?: boolean | null
          setlist_id: string
          started_at?: string | null
        }
        Update: {
          created_at?: string | null
          created_by?: string | null
          current_position?: number | null
          current_song_id?: string | null
          ended_at?: string | null
          id?: string
          is_active?: boolean | null
          setlist_id?: string
          started_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "live_sessions_current_song_id_fkey"
            columns: ["current_song_id"]
            isOneToOne: false
            referencedRelation: "songs"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "live_sessions_setlist_id_fkey"
            columns: ["setlist_id"]
            isOneToOne: false
            referencedRelation: "setlists"
            referencedColumns: ["id"]
          },
        ]
      }
      music_groups: {
        Row: {
          ai_requests_reset_at: string | null
          ai_requests_today: number | null
          created_at: string | null
          created_by: string | null
          description: string | null
          id: string
          is_public: boolean | null
          logo_url: string | null
          name: string
          slug: string
          subscription_ends_at: string | null
          subscription_plan: string | null
          subscription_status: string | null
          trial_ends_at: string | null
          updated_at: string | null
        }
        ComputedFields: never
        Insert: {
          ai_requests_reset_at?: string | null
          ai_requests_today?: number | null
          created_at?: string | null
          created_by?: string | null
          description?: string | null
          id?: string
          is_public?: boolean | null
          logo_url?: string | null
          name: string
          slug: string
          subscription_ends_at?: string | null
          subscription_plan?: string | null
          subscription_status?: string | null
          trial_ends_at?: string | null
          updated_at?: string | null
        }
        Update: {
          ai_requests_reset_at?: string | null
          ai_requests_today?: number | null
          created_at?: string | null
          created_by?: string | null
          description?: string | null
          id?: string
          is_public?: boolean | null
          logo_url?: string | null
          name?: string
          slug?: string
          subscription_ends_at?: string | null
          subscription_plan?: string | null
          subscription_status?: string | null
          trial_ends_at?: string | null
          updated_at?: string | null
        }
        Relationships: []
      }
      notification_logs: {
        Row: {
          body: string
          data: Json | null
          id: string
          recipients_count: number | null
          sent_at: string | null
          title: string
          type: string
        }
        ComputedFields: never
        Insert: {
          body: string
          data?: Json | null
          id?: string
          recipients_count?: number | null
          sent_at?: string | null
          title: string
          type: string
        }
        Update: {
          body?: string
          data?: Json | null
          id?: string
          recipients_count?: number | null
          sent_at?: string | null
          title?: string
          type?: string
        }
        Relationships: []
      }
      profiles: {
        Row: {
          avatar_url: string | null
          bio: string | null
          created_at: string | null
          full_name: string
          id: string
          role: string | null
          updated_at: string | null
        }
        ComputedFields: never
        Insert: {
          avatar_url?: string | null
          bio?: string | null
          created_at?: string | null
          full_name: string
          id: string
          role?: string | null
          updated_at?: string | null
        }
        Update: {
          avatar_url?: string | null
          bio?: string | null
          created_at?: string | null
          full_name?: string
          id?: string
          role?: string | null
          updated_at?: string | null
        }
        Relationships: []
      }
      push_subscriptions: {
        Row: {
          auth: string
          created_at: string | null
          endpoint: string
          id: string
          p256dh: string
          updated_at: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          auth: string
          created_at?: string | null
          endpoint: string
          id?: string
          p256dh: string
          updated_at?: string | null
          user_id: string
        }
        Update: {
          auth?: string
          created_at?: string | null
          endpoint?: string
          id?: string
          p256dh?: string
          updated_at?: string | null
          user_id?: string
        }
        Relationships: []
      }
      service_feedback: {
        Row: {
          comment: string | null
          created_at: string | null
          id: string
          rating: number
          service_id: string | null
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          comment?: string | null
          created_at?: string | null
          id?: string
          rating: number
          service_id?: string | null
          user_id?: string | null
        }
        Update: {
          comment?: string | null
          created_at?: string | null
          id?: string
          rating?: number
          service_id?: string | null
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "service_feedback_service_id_fkey"
            columns: ["service_id"]
            isOneToOne: false
            referencedRelation: "setlists"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "service_feedback_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      service_participants: {
        Row: {
          created_at: string | null
          id: string
          participant_name: string
          role_in_service: string
          service_report_id: string
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string | null
          id?: string
          participant_name: string
          role_in_service?: string
          service_report_id: string
          user_id?: string | null
        }
        Update: {
          created_at?: string | null
          id?: string
          participant_name?: string
          role_in_service?: string
          service_report_id?: string
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "service_participants_service_report_id_fkey"
            columns: ["service_report_id"]
            isOneToOne: false
            referencedRelation: "service_reports"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "service_participants_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      service_ratings: {
        Row: {
          comment: string | null
          created_at: string | null
          id: string
          rating: number
          service_report_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          comment?: string | null
          created_at?: string | null
          id?: string
          rating: number
          service_report_id: string
          user_id: string
        }
        Update: {
          comment?: string | null
          created_at?: string | null
          id?: string
          rating?: number
          service_report_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "service_ratings_service_report_id_fkey"
            columns: ["service_report_id"]
            isOneToOne: false
            referencedRelation: "service_reports"
            referencedColumns: ["id"]
          },
        ]
      }
      service_reports: {
        Row: {
          attendance_count: number | null
          created_at: string | null
          duration_minutes: number | null
          finalized_by: string | null
          id: string
          live_session_id: string | null
          notes: string | null
          service_date: string
          setlist_id: string
        }
        ComputedFields: never
        Insert: {
          attendance_count?: number | null
          created_at?: string | null
          duration_minutes?: number | null
          finalized_by?: string | null
          id?: string
          live_session_id?: string | null
          notes?: string | null
          service_date: string
          setlist_id: string
        }
        Update: {
          attendance_count?: number | null
          created_at?: string | null
          duration_minutes?: number | null
          finalized_by?: string | null
          id?: string
          live_session_id?: string | null
          notes?: string | null
          service_date?: string
          setlist_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "service_reports_live_session_id_fkey"
            columns: ["live_session_id"]
            isOneToOne: false
            referencedRelation: "live_sessions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "service_reports_setlist_id_fkey"
            columns: ["setlist_id"]
            isOneToOne: false
            referencedRelation: "setlists"
            referencedColumns: ["id"]
          },
        ]
      }
      service_songs: {
        Row: {
          created_at: string | null
          id: string
          key_played: string | null
          position: number
          service_report_id: string
          song_id: string
          was_improvised: boolean | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string | null
          id?: string
          key_played?: string | null
          position?: number
          service_report_id: string
          song_id: string
          was_improvised?: boolean | null
        }
        Update: {
          created_at?: string | null
          id?: string
          key_played?: string | null
          position?: number
          service_report_id?: string
          song_id?: string
          was_improvised?: boolean | null
        }
        Relationships: [
          {
            foreignKeyName: "service_songs_service_report_id_fkey"
            columns: ["service_report_id"]
            isOneToOne: false
            referencedRelation: "service_reports"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "service_songs_song_id_fkey"
            columns: ["song_id"]
            isOneToOne: false
            referencedRelation: "songs"
            referencedColumns: ["id"]
          },
        ]
      }
      setlist_participants: {
        Row: {
          created_at: string | null
          id: string
          participant_name: string | null
          role_in_service: string | null
          setlist_id: string | null
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string | null
          id?: string
          participant_name?: string | null
          role_in_service?: string | null
          setlist_id?: string | null
          user_id?: string | null
        }
        Update: {
          created_at?: string | null
          id?: string
          participant_name?: string | null
          role_in_service?: string | null
          setlist_id?: string | null
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "setlist_participants_setlist_id_fkey"
            columns: ["setlist_id"]
            isOneToOne: false
            referencedRelation: "setlists"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "setlist_participants_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      setlist_songs: {
        Row: {
          assigned_to: string | null
          created_at: string | null
          id: string
          key_override: string | null
          notes: string | null
          position: number
          section: string | null
          setlist_id: string
          song_id: string
          special_instructions: string | null
        }
        ComputedFields: never
        Insert: {
          assigned_to?: string | null
          created_at?: string | null
          id?: string
          key_override?: string | null
          notes?: string | null
          position: number
          section?: string | null
          setlist_id: string
          song_id: string
          special_instructions?: string | null
        }
        Update: {
          assigned_to?: string | null
          created_at?: string | null
          id?: string
          key_override?: string | null
          notes?: string | null
          position?: number
          section?: string | null
          setlist_id?: string
          song_id?: string
          special_instructions?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "setlist_songs_setlist_id_fkey"
            columns: ["setlist_id"]
            isOneToOne: false
            referencedRelation: "setlists"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "setlist_songs_song_id_fkey"
            columns: ["song_id"]
            isOneToOne: false
            referencedRelation: "songs"
            referencedColumns: ["id"]
          },
        ]
      }
      setlists: {
        Row: {
          created_at: string | null
          created_by: string | null
          description: string | null
          event_id: string | null
          group_id: string | null
          id: string
          preacher: string | null
          sections_config: Json | null
          service_date: string
          service_director: string | null
          status: string | null
          theme_verse: string | null
          title: string
          updated_at: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string | null
          created_by?: string | null
          description?: string | null
          event_id?: string | null
          group_id?: string | null
          id?: string
          preacher?: string | null
          sections_config?: Json | null
          service_date: string
          service_director?: string | null
          status?: string | null
          theme_verse?: string | null
          title: string
          updated_at?: string | null
        }
        Update: {
          created_at?: string | null
          created_by?: string | null
          description?: string | null
          event_id?: string | null
          group_id?: string | null
          id?: string
          preacher?: string | null
          sections_config?: Json | null
          service_date?: string
          service_director?: string | null
          status?: string | null
          theme_verse?: string | null
          title?: string
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "setlists_event_id_fkey"
            columns: ["event_id"]
            isOneToOne: false
            referencedRelation: "events"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "setlists_group_id_fkey"
            columns: ["group_id"]
            isOneToOne: false
            referencedRelation: "music_groups"
            referencedColumns: ["id"]
          },
        ]
      }
      song_comments: {
        Row: {
          content: string
          created_at: string | null
          id: string
          song_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          content: string
          created_at?: string | null
          id?: string
          song_id: string
          user_id: string
        }
        Update: {
          content?: string
          created_at?: string | null
          id?: string
          song_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "song_comments_song_id_fkey"
            columns: ["song_id"]
            isOneToOne: false
            referencedRelation: "songs"
            referencedColumns: ["id"]
          },
        ]
      }
      songs: {
        Row: {
          audio_url: string | null
          author: string | null
          bpm: string | null
          category: Database["public"]["Enums"]["song_category"]
          chords: string | null
          created_at: string | null
          created_by: string | null
          group_id: string | null
          id: string
          key: string | null
          lyrics: string | null
          status: string | null
          title: string
          updated_at: string | null
          youtube_url: string | null
        }
        ComputedFields: never
        Insert: {
          audio_url?: string | null
          author?: string | null
          bpm?: string | null
          category?: Database["public"]["Enums"]["song_category"]
          chords?: string | null
          created_at?: string | null
          created_by?: string | null
          group_id?: string | null
          id?: string
          key?: string | null
          lyrics?: string | null
          status?: string | null
          title: string
          updated_at?: string | null
          youtube_url?: string | null
        }
        Update: {
          audio_url?: string | null
          author?: string | null
          bpm?: string | null
          category?: Database["public"]["Enums"]["song_category"]
          chords?: string | null
          created_at?: string | null
          created_by?: string | null
          group_id?: string | null
          id?: string
          key?: string | null
          lyrics?: string | null
          status?: string | null
          title?: string
          updated_at?: string | null
          youtube_url?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "songs_created_by_profile_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "songs_group_id_fkey"
            columns: ["group_id"]
            isOneToOne: false
            referencedRelation: "music_groups"
            referencedColumns: ["id"]
          },
        ]
      }
      theory_categories: {
        Row: {
          color_gradient: string
          created_at: string | null
          description: string | null
          icon: string
          id: string
          name: string
          slug: string
          sort_order: number | null
        }
        ComputedFields: never
        Insert: {
          color_gradient?: string
          created_at?: string | null
          description?: string | null
          icon?: string
          id?: string
          name: string
          slug: string
          sort_order?: number | null
        }
        Update: {
          color_gradient?: string
          created_at?: string | null
          description?: string | null
          icon?: string
          id?: string
          name?: string
          slug?: string
          sort_order?: number | null
        }
        Relationships: []
      }
      theory_completions: {
        Row: {
          completed_at: string
          id: string
          resource_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          completed_at?: string
          id?: string
          resource_id: string
          user_id: string
        }
        Update: {
          completed_at?: string
          id?: string
          resource_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "theory_completions_resource_id_fkey"
            columns: ["resource_id"]
            isOneToOne: false
            referencedRelation: "theory_resources"
            referencedColumns: ["id"]
          },
        ]
      }
      theory_favorites: {
        Row: {
          created_at: string | null
          id: string
          resource_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string | null
          id?: string
          resource_id: string
          user_id: string
        }
        Update: {
          created_at?: string | null
          id?: string
          resource_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "theory_favorites_resource_id_fkey"
            columns: ["resource_id"]
            isOneToOne: false
            referencedRelation: "theory_resources"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "theory_favorites_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      theory_resources: {
        Row: {
          article_body: string | null
          category_id: string | null
          content_type: string
          created_at: string | null
          created_by: string | null
          description: string | null
          duration_minutes: number | null
          file_name: string | null
          file_url: string | null
          id: string
          instrument: string | null
          target_level: string | null
          title: string
          updated_at: string | null
          youtube_url: string | null
        }
        ComputedFields: never
        Insert: {
          article_body?: string | null
          category_id?: string | null
          content_type?: string
          created_at?: string | null
          created_by?: string | null
          description?: string | null
          duration_minutes?: number | null
          file_name?: string | null
          file_url?: string | null
          id?: string
          instrument?: string | null
          target_level?: string | null
          title: string
          updated_at?: string | null
          youtube_url?: string | null
        }
        Update: {
          article_body?: string | null
          category_id?: string | null
          content_type?: string
          created_at?: string | null
          created_by?: string | null
          description?: string | null
          duration_minutes?: number | null
          file_name?: string | null
          file_url?: string | null
          id?: string
          instrument?: string | null
          target_level?: string | null
          title?: string
          updated_at?: string | null
          youtube_url?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "theory_resources_category_id_fkey"
            columns: ["category_id"]
            isOneToOne: false
            referencedRelation: "theory_categories"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "theory_resources_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      user_roles: {
        Row: {
          id: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        ComputedFields: never
        Insert: {
          id?: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Update: {
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          user_id?: string
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      activate_group_subscription: {
        Args: {
          p_amount: number
          p_group_id: string
          p_payer_email: string
          p_payment_id: string
          p_payment_type: string
          p_plan: string
          p_preference_id: string
          p_user_id: string
        }
        Returns: Json
      }
      bytea_to_text: { Args: { data: string }; Returns: string }
      check_and_increment_group_ai_usage: {
        Args: { p_group_id: string }
        Returns: Json
      }
      delete_user_completely: {
        Args: { user_id_to_delete: string }
        Returns: undefined
      }
      duplicate_setlist: {
        Args: { creator_id: string; source_id: string }
        Returns: string
      }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      http: {
        Args: { request: Database["public"]["CompositeTypes"]["http_request"] }
        Returns: Database["public"]["CompositeTypes"]["http_response"]
        SetofOptions: {
          from: "http_request"
          to: "http_response"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      http_delete:
        | {
            Args: { uri: string }
            Returns: Database["public"]["CompositeTypes"]["http_response"]
            SetofOptions: {
              from: "*"
              to: "http_response"
              isOneToOne: true
              isSetofReturn: false
            }
          }
        | {
            Args: { content: string; content_type: string; uri: string }
            Returns: Database["public"]["CompositeTypes"]["http_response"]
            SetofOptions: {
              from: "*"
              to: "http_response"
              isOneToOne: true
              isSetofReturn: false
            }
          }
      http_get:
        | {
            Args: { uri: string }
            Returns: Database["public"]["CompositeTypes"]["http_response"]
            SetofOptions: {
              from: "*"
              to: "http_response"
              isOneToOne: true
              isSetofReturn: false
            }
          }
        | {
            Args: { data: Json; uri: string }
            Returns: Database["public"]["CompositeTypes"]["http_response"]
            SetofOptions: {
              from: "*"
              to: "http_response"
              isOneToOne: true
              isSetofReturn: false
            }
          }
      http_head: {
        Args: { uri: string }
        Returns: Database["public"]["CompositeTypes"]["http_response"]
        SetofOptions: {
          from: "*"
          to: "http_response"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      http_header: {
        Args: { field: string; value: string }
        Returns: Database["public"]["CompositeTypes"]["http_header"]
        SetofOptions: {
          from: "*"
          to: "http_header"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      http_list_curlopt: {
        Args: Record<PropertyKey, never>
        Returns: {
          curlopt: string
          value: string
        }[]
      }
      http_patch: {
        Args: { content: string; content_type: string; uri: string }
        Returns: Database["public"]["CompositeTypes"]["http_response"]
        SetofOptions: {
          from: "*"
          to: "http_response"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      http_post:
        | {
            Args: { content: string; content_type: string; uri: string }
            Returns: Database["public"]["CompositeTypes"]["http_response"]
            SetofOptions: {
              from: "*"
              to: "http_response"
              isOneToOne: true
              isSetofReturn: false
            }
          }
        | {
            Args: { data: Json; uri: string }
            Returns: Database["public"]["CompositeTypes"]["http_response"]
            SetofOptions: {
              from: "*"
              to: "http_response"
              isOneToOne: true
              isSetofReturn: false
            }
          }
      http_put: {
        Args: { content: string; content_type: string; uri: string }
        Returns: Database["public"]["CompositeTypes"]["http_response"]
        SetofOptions: {
          from: "*"
          to: "http_response"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      http_reset_curlopt: { Args: Record<PropertyKey, never>; Returns: boolean }
      http_set_curlopt: {
        Args: { curlopt: string; value: string }
        Returns: boolean
      }
      is_group_admin: {
        Args: { _group_id: string; _user_id: string }
        Returns: boolean
      }
      is_group_member: {
        Args: { _group_id: string; _user_id: string }
        Returns: boolean
      }
      is_theory_admin: { Args: { _user_id: string }; Returns: boolean }
      swap_song_positions: {
        Args: {
          song_a_id: string
          song_a_pos: number
          song_b_id: string
          song_b_pos: number
        }
        Returns: undefined
      }
      text_to_bytea: { Args: { data: string }; Returns: string }
      urlencode:
        | { Args: { data: Json }; Returns: string }
        | {
            Args: { string: string }
            Returns: {
              error: true
            } & "Could not choose the best candidate function between: public.urlencode(string => bytea), public.urlencode(string => varchar). Try renaming the parameters or the function itself in the database so function overloading can be resolved"
          }
        | {
            Args: { string: string }
            Returns: {
              error: true
            } & "Could not choose the best candidate function between: public.urlencode(string => bytea), public.urlencode(string => varchar). Try renaming the parameters or the function itself in the database so function overloading can be resolved"
          }
    }
    Enums: {
      app_role:
        | "admin"
        | "vocalista"
        | "guitarrista"
        | "baterista"
        | "tecladista"
        | "bajista"
        | "sonidista"
        | "otro"
        | "lider"
        | "pastor"
        | "moderador"
      event_type: "ensayo" | "presentacion" | "reunion" | "servicio" | "otro"
      song_category:
        | "alabanza"
        | "adoracion"
        | "especial"
        | "otro"
        | "enganchado"
    }
    CompositeTypes: {
      http_header: {
        field: string | null
        value: string | null
      }
      http_request: {
        method: unknown
        uri: string | null
        headers: Database["public"]["CompositeTypes"]["http_header"][] | null
        content_type: string | null
        content: string | null
      }
      http_response: {
        status: number | null
        content_type: string | null
        headers: Database["public"]["CompositeTypes"]["http_header"][] | null
        content: string | null
      }
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I
      }
      ? I
      : never
    : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U
      }
      ? U
      : never
    : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  graphql_public: {
    Enums: {},
  },
  public: {
    Enums: {
      app_role: [
        "admin",
        "vocalista",
        "guitarrista",
        "baterista",
        "tecladista",
        "bajista",
        "sonidista",
        "otro",
        "lider",
        "pastor",
        "moderador",
      ],
      event_type: ["ensayo", "presentacion", "reunion", "servicio", "otro"],
      song_category: [
        "alabanza",
        "adoracion",
        "especial",
        "otro",
        "enganchado",
      ],
    },
  },
} as const
export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[]

type Role = "admin" | "member"
type Slot = "breakfast" | "lunch" | "dinner"
type Status = "present" | "absent" | "maybe"

export type Database = {
  __InternalSupabase: { PostgrestVersion: "17.1" }
  public: {
    Tables: {
      families: {
        Row: { created_at: string; created_by: string | null; id: string; name: string }
        Insert: { created_at?: string; created_by?: string | null; id?: string; name: string }
        Update: { created_at?: string; created_by?: string | null; id?: string; name?: string }
        Relationships: []
      }
      family_members: {
        Row: { family_id: string; joined_at: string; role: Role; user_id: string }
        Insert: { family_id: string; joined_at?: string; role?: Role; user_id: string }
        Update: { family_id?: string; joined_at?: string; role?: Role; user_id?: string }
        Relationships: [
          { foreignKeyName: "family_members_family_id_fkey"; columns: ["family_id"]; isOneToOne: false; referencedRelation: "families"; referencedColumns: ["id"] },
          { foreignKeyName: "family_members_profile_fkey"; columns: ["user_id"]; isOneToOne: false; referencedRelation: "profiles"; referencedColumns: ["id"] },
        ]
      }
      meal_attendance: {
        Row: { family_id: string; guests: number; id: string; meal: Slot; meal_date: string; note: string | null; status: Status; updated_at: string; user_id: string }
        Insert: { family_id: string; guests?: number; id?: string; meal: Slot; meal_date: string; note?: string | null; status: Status; updated_at?: string; user_id: string }
        Update: { family_id?: string; guests?: number; id?: string; meal?: Slot; meal_date?: string; note?: string | null; status?: Status; updated_at?: string; user_id?: string }
        Relationships: [
          { foreignKeyName: "meal_attendance_family_id_fkey"; columns: ["family_id"]; isOneToOne: false; referencedRelation: "families"; referencedColumns: ["id"] },
        ]
      }
      family_events: {
        Row: { id: string; family_id: string; title: string; event_date: string; start_time: string | null; end_time: string | null; location: string | null; notes: string | null; participants: string[]; created_by: string | null; created_at: string }
        Insert: { id?: string; family_id: string; title: string; event_date: string; start_time?: string | null; end_time?: string | null; location?: string | null; notes?: string | null; participants?: string[]; created_by?: string | null; created_at?: string }
        Update: { id?: string; family_id?: string; title?: string; event_date?: string; start_time?: string | null; end_time?: string | null; location?: string | null; notes?: string | null; participants?: string[]; created_by?: string | null; created_at?: string }
        Relationships: []
      }
      shopping_items: {
        Row: { id: string; family_id: string; name: string; quantity: string | null; category: string; checked: boolean; added_by: string | null; checked_at: string | null; created_at: string }
        Insert: { id?: string; family_id: string; name: string; quantity?: string | null; category?: string; checked?: boolean; added_by?: string | null; checked_at?: string | null; created_at?: string }
        Update: { id?: string; family_id?: string; name?: string; quantity?: string | null; category?: string; checked?: boolean; added_by?: string | null; checked_at?: string | null; created_at?: string }
        Relationships: []
      }
      profiles: {
        Row: { avatar_url: string | null; created_at: string; display_name: string; id: string }
        Insert: { avatar_url?: string | null; created_at?: string; display_name?: string; id: string }
        Update: { avatar_url?: string | null; created_at?: string; display_name?: string; id?: string }
        Relationships: []
      }
    }
    Views: { [_ in never]: never }
    Functions: {
      create_family: { Args: { family_name: string }; Returns: string }
      add_family_member: { Args: { fid: string; member_email: string; member_role?: Role }; Returns: string }
    }
    Enums: { attendance_status: Status; family_role: Role; meal_slot: Slot }
    CompositeTypes: { [_ in never]: never }
  }
}

export type MealSlot = Slot
export type AttendanceStatus = Status
export type FamilyRole = Role
export type MealAttendance = Database["public"]["Tables"]["meal_attendance"]["Row"]
export type FamilyEvent = Database["public"]["Tables"]["family_events"]["Row"]
export type ShoppingItem = Database["public"]["Tables"]["shopping_items"]["Row"]

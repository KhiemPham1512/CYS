// Sinh từ Supabase (generate_typescript_types), rút gọn phần helper. Đổi schema → sinh lại.
export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[];

export type Database = {
  __InternalSupabase: {
    PostgrestVersion: "14.18";
  };
  public: {
    Tables: {
      branch_settings: {
        Row: {
          branch_id: string;
          branch_name: string;
          is_sample: boolean;
          sheet: Json;
          shifts: string[];
          topping_layout: string[] | null; // 9 khay topping; null = mặc định của app. Ghi qua set_topping_layout
        };
        Insert: {
          branch_id: string;
          branch_name: string;
          sheet?: Json;
          shifts?: string[];
          topping_layout?: string[] | null;
        };
        Update: {
          branch_id?: string;
          branch_name?: string;
          sheet?: Json;
          shifts?: string[];
          topping_layout?: string[] | null;
        };
        Relationships: [
          {
            foreignKeyName: "branch_settings_branch_id_fkey";
            columns: ["branch_id"];
            isOneToOne: true;
            referencedRelation: "branches";
            referencedColumns: ["id"];
          },
        ];
      };
      branches: {
        Row: { catalog_source: string | null; created_at: string; id: string };
        Insert: { created_at?: string; id?: string };
        Update: { created_at?: string; id?: string };
        Relationships: [];
      };
      item_groups: {
        Row: {
          sheet: Json;
          branch_id: string;
          id: string;
          name: string;
          name_zh: string | null;
          sort_order: number;
        };
        Insert: {
          sheet?: Json;
          branch_id: string;
          id?: string;
          name: string;
          name_zh?: string | null;
          sort_order?: number;
        };
        Update: {
          sheet?: Json;
          branch_id?: string;
          id?: string;
          name?: string;
          name_zh?: string | null;
          sort_order?: number;
        };
        Relationships: [
          {
            foreignKeyName: "item_groups_branch_id_fkey";
            columns: ["branch_id"];
            isOneToOne: false;
            referencedRelation: "branches";
            referencedColumns: ["id"];
          },
        ];
      };
      items: {
        Row: {
          sheet: Json;
          branch_id: string;
          case_size: number | null;
          created_at: string;
          group_id: string;
          id: string;
          is_hidden: boolean;
          name: string;
          name_zh: string | null;
          record_by_percent: boolean;
          shelf_life_after_open: number | null;
          shelf_life_after_open_unit: "day" | "month";
          shelf_life: number | null;
          shelf_life_unit: "day" | "month";
          shelf_life_from_receipt_days: number | null;
          skip_count: boolean;
          storage: Json; // Bảo quản: {usage?, note?, open?, sealed?}, xem src/catalog/storage.ts
          units: Json; // Đơn vị phụ: [{name, size}] = 1 unit chính bằng size <name>, xem src/stock/qty.ts
          sort_order: number;
          track_in_use: boolean | null; // null = tự theo hạn sau khui (> 7 ngày)
          track_mfg_date: boolean;
          unit: string;
          unit_zh: string | null;
          updated_at: string;
        };
        Insert: {
          sheet?: Json;
          branch_id: string;
          case_size?: number | null;
          created_at?: string;
          group_id: string;
          id?: string;
          is_hidden?: boolean;
          name: string;
          name_zh?: string | null;
          record_by_percent?: boolean;
          shelf_life_after_open?: number | null;
          shelf_life_after_open_unit?: "day" | "month";
          shelf_life?: number | null;
          shelf_life_unit?: "day" | "month";
          shelf_life_from_receipt_days?: number | null;
          skip_count?: boolean;
          storage?: Json;
          units?: Json;
          sort_order?: number;
          track_in_use?: boolean | null;
          track_mfg_date?: boolean;
          unit: string;
          unit_zh?: string | null;
          updated_at?: string;
        };
        Update: {
          sheet?: Json;
          branch_id?: string;
          case_size?: number | null;
          created_at?: string;
          group_id?: string;
          id?: string;
          is_hidden?: boolean;
          name?: string;
          name_zh?: string | null;
          record_by_percent?: boolean;
          shelf_life_after_open?: number | null;
          shelf_life_after_open_unit?: "day" | "month";
          shelf_life?: number | null;
          shelf_life_unit?: "day" | "month";
          shelf_life_from_receipt_days?: number | null;
          skip_count?: boolean;
          storage?: Json;
          units?: Json;
          sort_order?: number;
          track_in_use?: boolean | null;
          track_mfg_date?: boolean;
          unit?: string;
          unit_zh?: string | null;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "items_branch_id_fkey";
            columns: ["branch_id"];
            isOneToOne: false;
            referencedRelation: "branches";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "items_branch_id_group_id_fkey";
            columns: ["branch_id", "group_id"];
            isOneToOne: false;
            referencedRelation: "item_groups";
            referencedColumns: ["branch_id", "id"];
          },
        ];
      };
      purchase_orders: {
        Row: {
          branch_id: string;
          created_at: string;
          created_by: string;
          group_id: string;
          id: string;
          placed_at: string | null;
        };
        Insert: { branch_id: string; group_id: string };
        Update: { placed_at?: string };
        Relationships: [];
      };
      purchase_order_lines: {
        Row: {
          branch_id: string;
          id: string;
          item_id: string;
          order_id: string;
          qty: number;
        };
        Insert: {
          branch_id: string;
          item_id: string;
          order_id: string;
          qty: number;
        };
        Update: { qty?: number };
        Relationships: [
          {
            foreignKeyName: "purchase_order_lines_branch_id_order_id_fkey";
            columns: ["branch_id", "order_id"];
            isOneToOne: false;
            referencedRelation: "purchase_orders";
            referencedColumns: ["branch_id", "id"];
          },
        ];
      };
      purchase_receipts: {
        Row: {
          id: string;
          branch_id: string;
          order_line_id: string;
          good_qty: number;
          short_qty: number;
          damaged_qty: number;
          note: string | null; // Lý do thiếu khi nhận
          created_by: string;
          created_at: string;
        };
        Insert: never;
        Update: never;
        Relationships: [
          {
            foreignKeyName: "purchase_receipts_order_line_id_fkey";
            columns: ["order_line_id"];
            isOneToOne: true;
            referencedRelation: "purchase_order_lines";
            referencedColumns: ["id"];
          },
        ];
      };
      tea_out_lines: {
        Row: {
          id: string;
          branch_id: string;
          day: string;
          slot: "ca12" | "ca3";
          item_id: string;
          mfg_date: string | null;
          qty: number;
          created_by: string;
          created_at: string;
        };
        Insert: never;
        Update: never;
        Relationships: [];
      };
      in_use: {
        Row: {
          id: string;
          branch_id: string;
          item_id: string;
          opened_on: string;
          ended_at: string | null;
          ended_reason: "manual" | "replaced"; // replaced: khui món mới nên hệ thống tự Hết
          created_by: string;
          created_at: string;
          use_id: string | null; // lần Ghi dùng đã khui dòng này; hủy lần đó thì dòng tự gỡ
          replaced_id: string | null; // dòng cũ bị dòng này thay (máy chủ đặt)
        };
        Insert: { branch_id: string; item_id: string; use_id?: string | null };
        Update: { ended_at?: string | null };
        Relationships: [];
      };
      // Công thức dùng chung mọi Chi nhánh; chỉ Quản trị cấp cao ghi. steps/amount kiểm bằng src/recipes/parse.ts.
      recipes: {
        Row: {
          id: string;
          name: string;
          group_name: string;
          sort: number;
          sizes: string[];
          sugars: number[];
          ices: string[];
          addons: boolean;
          steps: Json;
          notes: string[];
          hidden: boolean;
          updated_at: string;
        };
        Insert: {
          id?: string;
          name: string;
          group_name: string;
          sort?: number;
          sizes: string[];
          sugars: number[];
          ices: string[];
          addons?: boolean;
          steps: Json;
          notes?: string[];
          hidden?: boolean;
        };
        Update: {
          name?: string;
          group_name?: string;
          sort?: number;
          sizes?: string[];
          sugars?: number[];
          ices?: string[];
          addons?: boolean;
          steps?: Json;
          notes?: string[];
          hidden?: boolean;
        };
        Relationships: [];
      };
      recipe_toppings: {
        Row: {
          item: string;
          amount: Json;
          coat: boolean;
          grams: number | null;
          sort: number;
        };
        Insert: {
          item: string;
          amount: Json;
          coat?: boolean;
          grams?: number | null;
          sort?: number;
        };
        Update: {
          amount?: Json;
          coat?: boolean;
          grams?: number | null;
          sort?: number;
        };
        Relationships: [];
      };
      shift_messages: {
        Row: {
          id: string;
          branch_id: string;
          body: string;
          image_path: string | null; // ảnh ở bucket shift-images, giữ 7 ngày
          created_by: string;
          created_at: string;
        };
        Insert: { branch_id: string; body?: string; image_path?: string };
        Update: never; // không sửa tin; Quản trị quán chỉ xóa
        Relationships: [];
      };
      supplier_owed: {
        Row: {
          id: string;
          branch_id: string;
          item_id: string;
          kind: "short" | "damaged" | "settled";
          qty: number;
          receipt_id: string | null;
          note: string | null;
          created_by: string;
          created_at: string;
        };
        Insert: never;
        Update: never;
        Relationships: [
          {
            foreignKeyName: "supplier_owed_receipt_id_fkey";
            columns: ["receipt_id"];
            isOneToOne: false;
            referencedRelation: "purchase_receipts";
            referencedColumns: ["id"];
          },
        ];
      };
      supplier_aliases: {
        Row: {
          alias_key: string;
          branch_id: string;
          created_at: string;
          created_by: string;
          item_id: string;
        };
        Insert: { alias_key: string; branch_id: string; item_id: string };
        Update: { item_id?: string };
        Relationships: [];
      };
      stock_movements: {
        Row: {
          batch_id: string | null;
          branch_id: string;
          created_at: string;
          created_by: string;
          entered_on: string | null;
          expected_qty: number | null;
          from_mfg_date: string | null;
          id: string;
          item_id: string;
          kind: MovementKind;
          mfg_date: string | null;
          note: string | null;
          order_line_id: string | null;
          qty: number;
          qty_text: string | null;
          seq: number;
          voids_id: string | null;
        };
        Insert: {
          batch_id?: string | null;
          voids_id?: string | null;
          branch_id: string;
          entered_on?: string | null;
          expected_qty?: number | null;
          from_mfg_date?: string | null;
          item_id: string;
          kind: MovementKind;
          mfg_date?: string | null;
          note?: string | null;
          qty: number;
          qty_text?: string | null;
        };
        Update: never;
        Relationships: [];
      };
      members: {
        Row: {
          branch_id: string;
          created_at: string;
          is_admin: boolean;
          is_locked: boolean;
          user_id: string;
        };
        Insert: {
          branch_id: string;
          created_at?: string;
          is_admin?: boolean;
          is_locked?: boolean;
          user_id: string;
        };
        Update: {
          branch_id?: string;
          created_at?: string;
          is_admin?: boolean;
          is_locked?: boolean;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "members_branch_id_fkey";
            columns: ["branch_id"];
            isOneToOne: false;
            referencedRelation: "branches";
            referencedColumns: ["id"];
          },
        ];
      };
      profiles: {
        Row: {
          avatar: string | null;
          display_name: string | null;
          updated_at: string;
          user_id: string;
        };
        Insert: {
          avatar?: string | null;
          display_name?: string | null;
          updated_at?: string;
          user_id: string;
        };
        Update: {
          avatar?: string | null;
          display_name?: string | null;
          updated_at?: string;
          user_id?: string;
        };
        Relationships: [];
      };
    };
    Views: { [_ in never]: never };
    Functions: {
      // Chỉ service_role (Edge Function admin-users) gọi được.
      admin_member_write: {
        Args: {
          p_actor: string;
          p_op: "create" | "update" | "password";
          p_branch: string;
          p_user: string;
          p_is_admin?: boolean | null;
          p_is_locked?: boolean | null;
        };
        Returns: undefined;
      };
      undo_receipts: {
        Args: { p_receipts: string[] };
        Returns: undefined;
      };
      delete_order_line: {
        Args: { p_line: string };
        Returns: undefined;
      };
      register_push_device: {
        Args: { p_token: string };
        Returns: undefined;
      };
      unregister_push_device: {
        Args: { p_token: string };
        Returns: undefined;
      };
      register_web_push: {
        Args: { p_endpoint: string; p_p256dh: string; p_auth: string };
        Returns: undefined;
      };
      audit_feed: {
        Args: {
          p_branch: string;
          p_actor?: string | null;
          p_from?: string | null;
          p_to?: string | null;
          p_item?: string | null;
          p_limit?: number;
          p_category?: string | null;
        };
        Returns: {
          logged_at: string;
          actor: string | null;
          actor_email: string | null;
          table_name: string;
          action: string;
          item_id: string | null;
          item_name: string | null;
          old_data: Json | null;
          new_data: Json | null;
        }[];
      };
      branch_member_emails: {
        Args: { p_branch_id: string };
        Returns: { user_id: string; email: string }[];
      };
      is_owner: { Args: never; Returns: boolean };
      create_branch: {
        Args: { p_name: string; p_template: string };
        Returns: string;
      };
      move_member: {
        Args: { p_user: string; p_to: string };
        Returns: undefined;
      };
      delete_branch: {
        Args: { p_branch: string; p_confirm: string };
        Returns: undefined;
      };
      set_owner: {
        Args: { p_user: string; p_owner: boolean };
        Returns: undefined;
      };
      set_topping_layout: {
        Args: { p_branch: string; p_layout: string[] };
        Returns: undefined;
      };
      update_branch: {
        Args: {
          p_branch: string;
          p_name: string;
          p_title: string;
          p_order_zh: string;
          p_stock_zh: string;
          p_shifts?: string[];
          p_tea_out_zh?: string;
          p_tea_stock_zh?: string;
        };
        Returns: undefined;
      };
      save_tea_out: {
        Args: {
          p_branch: string;
          p_day: string;
          p_slot: "ca12" | "ca3";
          p_lines: Json;
        };
        Returns: undefined;
      };
      receive_order_line: {
        Args: {
          p_line_id: string;
          p_received: number;
          p_damaged: number;
          p_mfg: string | null;
        };
        Returns: void;
      };
      receive_order_lines: {
        Args: { p_lines: Json };
        Returns: void;
      };
      return_damaged: {
        Args: {
          p_item_id: string;
          p_qty: number;
          p_mfg: string | null;
          p_entered_on: string | null;
          p_note?: string | null;
        };
        Returns: void;
      };
      discard_stock: {
        Args: {
          p_item_id: string;
          p_qty: number;
          p_mfg: string | null;
          p_entered_on: string | null;
        };
        Returns: void;
      };
      reset_branch_activity: {
        Args: {
          p_branch: string;
          p_confirm: string;
        };
        Returns: undefined;
      };
      restore_rollback: {
        Args: {
          p_branch: string;
          p_batch: string;
        };
        Returns: number;
      };
      rollback_stock: {
        Args: {
          p_branch: string;
          p_since: string;
          p_actor?: string | null;
        };
        Returns: number;
      };
      settle_owed: {
        Args: {
          p_item_id: string;
          p_qty: number;
          p_mfg: string | null;
        };
        Returns: void;
      };
      settle_owed_lines: {
        Args: { p_lines: Json };
        Returns: void;
      };
    };
    Enums: { [_ in never]: never };
    CompositeTypes: { [_ in never]: never };
  };
};

type PublicTables = Database["public"]["Tables"];
export type Tables<T extends keyof PublicTables> = PublicTables[T]["Row"];
export type TablesInsert<T extends keyof PublicTables> =
  PublicTables[T]["Insert"];
export type ShelfLifeUnit = "day" | "month";
export type MovementKind =
  | "count"
  | "adjust"
  | "assign_mfg"
  | "use"
  | "void"
  | "receive"
  | "return_damaged"
  | "discard";
export type TablesUpdate<T extends keyof PublicTables> =
  PublicTables[T]["Update"];

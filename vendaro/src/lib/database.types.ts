
export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[]

export type Database = {
  
  "public": {
          Tables: {
            "account_deletion_requests": {
                  Row: {
                    "closed_at": string | null,"id": string,"reason": string | null,"requested_at": string,"status": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "closed_at"?: string | null,"id"?: string,"reason"?: string | null,"requested_at"?: string,"status"?: string,"user_id": string
                  }
                  Update: {
                    "closed_at"?: string | null,"id"?: string,"reason"?: string | null,"requested_at"?: string,"status"?: string,"user_id"?: string
                  }
                  Relationships: [
                    
                  ]
                },"admin_log": {
                  Row: {
                    "action": string,"admin_id": string | null,"created_at": string,"details": NonNullable<Json>,"id": number,"target_id": string,"target_type": string
                  }
                  ComputedFields: never
                  Insert: {
                    "action": string,"admin_id"?: string | null,"created_at"?: string,"details"?: NonNullable<Json>,"id"?: never,"target_id": string,"target_type": string
                  }
                  Update: {
                    "action"?: string,"admin_id"?: string | null,"created_at"?: string,"details"?: NonNullable<Json>,"id"?: never,"target_id"?: string,"target_type"?: string
                  }
                  Relationships: [
                    
                  ]
                },"admins": {
                  Row: {
                    "created_at": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"user_id": string
                  }
                  Update: {
                    "created_at"?: string,"user_id"?: string
                  }
                  Relationships: [
                    
                  ]
                },"application_events": {
                  Row: {
                    "application_id": string,"created_at": string,"id": number,"kind": string
                  }
                  ComputedFields: never
                  Insert: {
                    "application_id": string,"created_at"?: string,"id"?: never,"kind": string
                  }
                  Update: {
                    "application_id"?: string,"created_at"?: string,"id"?: never,"kind"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "application_events_application_id_fkey"
      columns: ["application_id"]
isOneToOne: false
      referencedRelation: "applications"
      referencedColumns: ["id"]
    }
                  ]
                },"application_notes": {
                  Row: {
                    "application_id": string,"author_id": string | null,"body": string,"checked_on": string | null,"created_at": string,"id": string,"kind": string
                  }
                  ComputedFields: never
                  Insert: {
                    "application_id": string,"author_id"?: string | null,"body": string,"checked_on"?: string | null,"created_at"?: string,"id"?: string,"kind": string
                  }
                  Update: {
                    "application_id"?: string,"author_id"?: string | null,"body"?: string,"checked_on"?: string | null,"created_at"?: string,"id"?: string,"kind"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "application_notes_application_id_fkey"
      columns: ["application_id"]
isOneToOne: false
      referencedRelation: "applications"
      referencedColumns: ["id"]
    }
                  ]
                },"applications": {
                  Row: {
                    "created_at": string,"decided_at": string | null,"id": string,"lead_time_max_days": number | null,"lead_time_min_days": number | null,"machines": string | null,"makers": string | null,"monthly_capacity": number | null,"moq_max": number | null,"moq_min": number | null,"reapply_on": string | null,"rejected_from": string | null,"rejection_reason": string | null,"sourcing_method": string | null,"status": string,"submitted_at": string | null,"supplier_id": string,"unit": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"decided_at"?: string | null,"id"?: string,"lead_time_max_days"?: number | null,"lead_time_min_days"?: number | null,"machines"?: string | null,"makers"?: string | null,"monthly_capacity"?: number | null,"moq_max"?: number | null,"moq_min"?: number | null,"reapply_on"?: string | null,"rejected_from"?: string | null,"rejection_reason"?: string | null,"sourcing_method"?: string | null,"status"?: string,"submitted_at"?: string | null,"supplier_id": string,"unit"?: string,"updated_at"?: string
                  }
                  Update: {
                    "created_at"?: string,"decided_at"?: string | null,"id"?: string,"lead_time_max_days"?: number | null,"lead_time_min_days"?: number | null,"machines"?: string | null,"makers"?: string | null,"monthly_capacity"?: number | null,"moq_max"?: number | null,"moq_min"?: number | null,"reapply_on"?: string | null,"rejected_from"?: string | null,"rejection_reason"?: string | null,"sourcing_method"?: string | null,"status"?: string,"submitted_at"?: string | null,"supplier_id"?: string,"unit"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "applications_supplier_id_fkey"
      columns: ["supplier_id"]
isOneToOne: false
      referencedRelation: "suppliers"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "applications_unit_fkey"
      columns: ["unit"]
isOneToOne: false
      referencedRelation: "units"
      referencedColumns: ["code"]
    }
                  ]
                },"categories": {
                  Row: {
                    "field_schema": NonNullable<Json>,"id": string,"is_active": boolean,"names": NonNullable<Json>,"parent_id": string | null,"search_terms": string,"slug": string,"sort_order": number
                  }
                  ComputedFields: never
                  Insert: {
                    "field_schema"?: NonNullable<Json>,"id"?: string,"is_active"?: boolean,"names": NonNullable<Json>,"parent_id"?: string | null,"search_terms"?: string,"slug": string,"sort_order"?: number
                  }
                  Update: {
                    "field_schema"?: NonNullable<Json>,"id"?: string,"is_active"?: boolean,"names"?: NonNullable<Json>,"parent_id"?: string | null,"search_terms"?: string,"slug"?: string,"sort_order"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "categories_parent_id_fkey"
      columns: ["parent_id"]
isOneToOne: false
      referencedRelation: "categories"
      referencedColumns: ["id"]
    }
                  ]
                },"cities": {
                  Row: {
                    "country_code": string,"id": string,"is_active": boolean,"names": NonNullable<Json>,"slug": string
                  }
                  ComputedFields: never
                  Insert: {
                    "country_code": string,"id"?: string,"is_active"?: boolean,"names": NonNullable<Json>,"slug": string
                  }
                  Update: {
                    "country_code"?: string,"id"?: string,"is_active"?: boolean,"names"?: NonNullable<Json>,"slug"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "cities_country_code_fkey"
      columns: ["country_code"]
isOneToOne: false
      referencedRelation: "countries"
      referencedColumns: ["code"]
    }
                  ]
                },"conversation_blocks": {
                  Row: {
                    "blocked_by": string | null,"conversation_id": string,"created_at": string,"side": string
                  }
                  ComputedFields: never
                  Insert: {
                    "blocked_by"?: string | null,"conversation_id": string,"created_at"?: string,"side": string
                  }
                  Update: {
                    "blocked_by"?: string | null,"conversation_id"?: string,"created_at"?: string,"side"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "conversation_blocks_blocked_by_fkey"
      columns: ["blocked_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "conversation_blocks_conversation_id_fkey"
      columns: ["conversation_id"]
isOneToOne: false
      referencedRelation: "conversations"
      referencedColumns: ["id"]
    }
                  ]
                },"conversation_reads": {
                  Row: {
                    "conversation_id": string,"last_read_at": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "conversation_id": string,"last_read_at": string,"user_id": string
                  }
                  Update: {
                    "conversation_id"?: string,"last_read_at"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "conversation_reads_conversation_id_fkey"
      columns: ["conversation_id"]
isOneToOne: false
      referencedRelation: "conversations"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "conversation_reads_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"conversation_reports": {
                  Row: {
                    "closed_at": string | null,"closed_by": string | null,"conversation_id": string,"created_at": string,"details": string | null,"id": string,"note": string | null,"reason": string,"reporter_id": string,"side": string
                  }
                  ComputedFields: never
                  Insert: {
                    "closed_at"?: string | null,"closed_by"?: string | null,"conversation_id": string,"created_at"?: string,"details"?: string | null,"id"?: string,"note"?: string | null,"reason": string,"reporter_id": string,"side": string
                  }
                  Update: {
                    "closed_at"?: string | null,"closed_by"?: string | null,"conversation_id"?: string,"created_at"?: string,"details"?: string | null,"id"?: string,"note"?: string | null,"reason"?: string,"reporter_id"?: string,"side"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "conversation_reports_conversation_id_fkey"
      columns: ["conversation_id"]
isOneToOne: false
      referencedRelation: "conversations"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "conversation_reports_reporter_id_fkey"
      columns: ["reporter_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"conversations": {
                  Row: {
                    "buyer_id": string,"closed_at": string | null,"created_at": string,"id": string,"last_message_at": string,"supplier_id": string,"waiting_since": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "buyer_id": string,"closed_at"?: string | null,"created_at"?: string,"id"?: string,"last_message_at"?: string,"supplier_id": string,"waiting_since"?: string | null
                  }
                  Update: {
                    "buyer_id"?: string,"closed_at"?: string | null,"created_at"?: string,"id"?: string,"last_message_at"?: string,"supplier_id"?: string,"waiting_since"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "conversations_buyer_id_fkey"
      columns: ["buyer_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "conversations_supplier_id_fkey"
      columns: ["supplier_id"]
isOneToOne: false
      referencedRelation: "suppliers"
      referencedColumns: ["id"]
    }
                  ]
                },"countries": {
                  Row: {
                    "code": string,"is_active": boolean,"names": NonNullable<Json>
                  }
                  ComputedFields: never
                  Insert: {
                    "code": string,"is_active"?: boolean,"names": NonNullable<Json>
                  }
                  Update: {
                    "code"?: string,"is_active"?: boolean,"names"?: NonNullable<Json>
                  }
                  Relationships: [
                    
                  ]
                },"currencies": {
                  Row: {
                    "code": string,"is_active": boolean,"names": NonNullable<Json>
                  }
                  ComputedFields: never
                  Insert: {
                    "code": string,"is_active"?: boolean,"names": NonNullable<Json>
                  }
                  Update: {
                    "code"?: string,"is_active"?: boolean,"names"?: NonNullable<Json>
                  }
                  Relationships: [
                    
                  ]
                },"customisation_options": {
                  Row: {
                    "code": string,"names": NonNullable<Json>,"sort_order": number
                  }
                  ComputedFields: never
                  Insert: {
                    "code": string,"names": NonNullable<Json>,"sort_order"?: number
                  }
                  Update: {
                    "code"?: string,"names"?: NonNullable<Json>,"sort_order"?: number
                  }
                  Relationships: [
                    
                  ]
                },"information_requests": {
                  Row: {
                    "answer": string | null,"answered_at": string | null,"application_id": string,"created_at": string,"id": string,"message": string
                  }
                  ComputedFields: never
                  Insert: {
                    "answer"?: string | null,"answered_at"?: string | null,"application_id": string,"created_at"?: string,"id"?: string,"message": string
                  }
                  Update: {
                    "answer"?: string | null,"answered_at"?: string | null,"application_id"?: string,"created_at"?: string,"id"?: string,"message"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "information_requests_application_id_fkey"
      columns: ["application_id"]
isOneToOne: false
      referencedRelation: "applications"
      referencedColumns: ["id"]
    }
                  ]
                },"interview_bookings": {
                  Row: {
                    "application_id": string,"booked_at": string,"cancelled_at": string | null,"id": string,"slot_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "application_id": string,"booked_at"?: string,"cancelled_at"?: string | null,"id"?: string,"slot_id": string
                  }
                  Update: {
                    "application_id"?: string,"booked_at"?: string,"cancelled_at"?: string | null,"id"?: string,"slot_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "interview_bookings_application_id_fkey"
      columns: ["application_id"]
isOneToOne: false
      referencedRelation: "applications"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "interview_bookings_slot_id_fkey"
      columns: ["slot_id"]
isOneToOne: false
      referencedRelation: "interview_slots"
      referencedColumns: ["id"]
    }
                  ]
                },"interview_slots": {
                  Row: {
                    "cancelled_at": string | null,"created_at": string,"created_by": string | null,"id": string,"method": string,"minutes": number,"place": string,"starts_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "cancelled_at"?: string | null,"created_at"?: string,"created_by"?: string | null,"id"?: string,"method": string,"minutes": number,"place": string,"starts_at": string
                  }
                  Update: {
                    "cancelled_at"?: string | null,"created_at"?: string,"created_by"?: string | null,"id"?: string,"method"?: string,"minutes"?: number,"place"?: string,"starts_at"?: string
                  }
                  Relationships: [
                    
                  ]
                },"languages": {
                  Row: {
                    "code": string,"direction": string,"is_active": boolean,"name": string
                  }
                  ComputedFields: never
                  Insert: {
                    "code": string,"direction": string,"is_active"?: boolean,"name": string
                  }
                  Update: {
                    "code"?: string,"direction"?: string,"is_active"?: boolean,"name"?: string
                  }
                  Relationships: [
                    
                  ]
                },"legal_documents": {
                  Row: {
                    "kind": string,"published_at": string,"version": string
                  }
                  ComputedFields: never
                  Insert: {
                    "kind": string,"published_at"?: string,"version": string
                  }
                  Update: {
                    "kind"?: string,"published_at"?: string,"version"?: string
                  }
                  Relationships: [
                    
                  ]
                },"message_attachments": {
                  Row: {
                    "bytes": number,"content_type": string,"conversation_id": string,"id": string,"message_id": string,"name": string,"storage_path": string
                  }
                  ComputedFields: never
                  Insert: {
                    "bytes": number,"content_type": string,"conversation_id": string,"id"?: string,"message_id": string,"name": string,"storage_path": string
                  }
                  Update: {
                    "bytes"?: number,"content_type"?: string,"conversation_id"?: string,"id"?: string,"message_id"?: string,"name"?: string,"storage_path"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "message_attachments_conversation_id_fkey"
      columns: ["conversation_id"]
isOneToOne: false
      referencedRelation: "conversations"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "message_attachments_message_id_fkey"
      columns: ["message_id"]
isOneToOne: false
      referencedRelation: "messages"
      referencedColumns: ["id"]
    }
                  ]
                },"messages": {
                  Row: {
                    "body": string,"client_key": string,"conversation_id": string,"created_at": string,"id": string,"product_id": string | null,"request_id": string | null,"sender_id": string,"sender_side": string
                  }
                  ComputedFields: never
                  Insert: {
                    "body": string,"client_key"?: string,"conversation_id": string,"created_at"?: string,"id"?: string,"product_id"?: string | null,"request_id"?: string | null,"sender_id"?: string,"sender_side": string
                  }
                  Update: {
                    "body"?: string,"client_key"?: string,"conversation_id"?: string,"created_at"?: string,"id"?: string,"product_id"?: string | null,"request_id"?: string | null,"sender_id"?: string,"sender_side"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "messages_conversation_id_fkey"
      columns: ["conversation_id"]
isOneToOne: false
      referencedRelation: "conversations"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "messages_product_id_fkey"
      columns: ["product_id"]
isOneToOne: false
      referencedRelation: "products"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "messages_request_id_fkey"
      columns: ["request_id"]
isOneToOne: false
      referencedRelation: "sourcing_requests"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "messages_sender_id_fkey"
      columns: ["sender_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"notification_channels": {
                  Row: {
                    "code": string,"is_active": boolean
                  }
                  ComputedFields: never
                  Insert: {
                    "code": string,"is_active"?: boolean
                  }
                  Update: {
                    "code"?: string,"is_active"?: boolean
                  }
                  Relationships: [
                    
                  ]
                },"notification_deliveries": {
                  Row: {
                    "attempts": number,"channel": string,"created_at": string,"error": string | null,"finished_at": string | null,"id": string,"next_attempt_at": string,"notification_id": string,"status": string
                  }
                  ComputedFields: never
                  Insert: {
                    "attempts"?: number,"channel": string,"created_at"?: string,"error"?: string | null,"finished_at"?: string | null,"id"?: string,"next_attempt_at"?: string,"notification_id": string,"status"?: string
                  }
                  Update: {
                    "attempts"?: number,"channel"?: string,"created_at"?: string,"error"?: string | null,"finished_at"?: string | null,"id"?: string,"next_attempt_at"?: string,"notification_id"?: string,"status"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "notification_deliveries_channel_fkey"
      columns: ["channel"]
isOneToOne: false
      referencedRelation: "notification_channels"
      referencedColumns: ["code"]
    },{
      foreignKeyName: "notification_deliveries_notification_id_fkey"
      columns: ["notification_id"]
isOneToOne: false
      referencedRelation: "notifications"
      referencedColumns: ["id"]
    }
                  ]
                },"notification_kinds": {
                  Row: {
                    "code": string,"delay": string,"topic": string
                  }
                  ComputedFields: never
                  Insert: {
                    "code": string,"delay"?: string,"topic": string
                  }
                  Update: {
                    "code"?: string,"delay"?: string,"topic"?: string
                  }
                  Relationships: [
                    
                  ]
                },"notification_preferences": {
                  Row: {
                    "channel": string,"enabled": boolean,"topic": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "channel": string,"enabled": boolean,"topic": string,"user_id"?: string
                  }
                  Update: {
                    "channel"?: string,"enabled"?: boolean,"topic"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "notification_preferences_channel_fkey"
      columns: ["channel"]
isOneToOne: false
      referencedRelation: "notification_channels"
      referencedColumns: ["code"]
    },{
      foreignKeyName: "notification_preferences_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"notifications": {
                  Row: {
                    "conversation_id": string | null,"created_at": string,"group_key": string,"id": string,"kind": string,"product_id": string | null,"read_at": string | null,"request_id": string | null,"supplier_id": string | null,"times": number,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "conversation_id"?: string | null,"created_at"?: string,"group_key": string,"id"?: string,"kind": string,"product_id"?: string | null,"read_at"?: string | null,"request_id"?: string | null,"supplier_id"?: string | null,"times"?: number,"user_id": string
                  }
                  Update: {
                    "conversation_id"?: string | null,"created_at"?: string,"group_key"?: string,"id"?: string,"kind"?: string,"product_id"?: string | null,"read_at"?: string | null,"request_id"?: string | null,"supplier_id"?: string | null,"times"?: number,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "notifications_conversation_id_fkey"
      columns: ["conversation_id"]
isOneToOne: false
      referencedRelation: "conversations"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "notifications_kind_fkey"
      columns: ["kind"]
isOneToOne: false
      referencedRelation: "notification_kinds"
      referencedColumns: ["code"]
    },{
      foreignKeyName: "notifications_product_id_fkey"
      columns: ["product_id"]
isOneToOne: false
      referencedRelation: "products"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "notifications_request_id_fkey"
      columns: ["request_id"]
isOneToOne: false
      referencedRelation: "sourcing_requests"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "notifications_supplier_id_fkey"
      columns: ["supplier_id"]
isOneToOne: false
      referencedRelation: "suppliers"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "notifications_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"plan_settings": {
                  Row: {
                    "currency_code": string,"free_days": number,"grace_days": number,"id": boolean,"instructions": NonNullable<Json>,"is_example": boolean,"price": number | null,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "currency_code"?: string,"free_days"?: number,"grace_days"?: number,"id"?: boolean,"instructions"?: NonNullable<Json>,"is_example"?: boolean,"price"?: number | null,"updated_at"?: string
                  }
                  Update: {
                    "currency_code"?: string,"free_days"?: number,"grace_days"?: number,"id"?: boolean,"instructions"?: NonNullable<Json>,"is_example"?: boolean,"price"?: number | null,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "plan_settings_currency_code_fkey"
      columns: ["currency_code"]
isOneToOne: false
      referencedRelation: "currencies"
      referencedColumns: ["code"]
    }
                  ]
                },"product_customisations": {
                  Row: {
                    "option_code": string,"product_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "option_code": string,"product_id": string
                  }
                  Update: {
                    "option_code"?: string,"product_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "product_customisations_option_code_fkey"
      columns: ["option_code"]
isOneToOne: false
      referencedRelation: "customisation_options"
      referencedColumns: ["code"]
    },{
      foreignKeyName: "product_customisations_product_id_fkey"
      columns: ["product_id"]
isOneToOne: false
      referencedRelation: "products"
      referencedColumns: ["id"]
    }
                  ]
                },"product_photos": {
                  Row: {
                    "id": string,"position": number,"product_id": string,"storage_path": string,"uploaded_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "id"?: string,"position"?: number,"product_id": string,"storage_path": string,"uploaded_at"?: string
                  }
                  Update: {
                    "id"?: string,"position"?: number,"product_id"?: string,"storage_path"?: string,"uploaded_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "product_photos_product_id_fkey"
      columns: ["product_id"]
isOneToOne: false
      referencedRelation: "products"
      referencedColumns: ["id"]
    }
                  ]
                },"product_texts": {
                  Row: {
                    "description": string | null,"locale": string,"name": string | null,"product_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "description"?: string | null,"locale": string,"name"?: string | null,"product_id": string
                  }
                  Update: {
                    "description"?: string | null,"locale"?: string,"name"?: string | null,"product_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "product_texts_locale_fkey"
      columns: ["locale"]
isOneToOne: false
      referencedRelation: "languages"
      referencedColumns: ["code"]
    },{
      foreignKeyName: "product_texts_product_id_fkey"
      columns: ["product_id"]
isOneToOne: false
      referencedRelation: "products"
      referencedColumns: ["id"]
    }
                  ]
                },"product_views": {
                  Row: {
                    "day": string,"product_id": string,"views": number
                  }
                  ComputedFields: never
                  Insert: {
                    "day"?: string,"product_id": string,"views"?: number
                  }
                  Update: {
                    "day"?: string,"product_id"?: string,"views"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "product_views_product_id_fkey"
      columns: ["product_id"]
isOneToOne: false
      referencedRelation: "products"
      referencedColumns: ["id"]
    }
                  ]
                },"products": {
                  Row: {
                    "category_id": string,"created_at": string,"currency_code": string | null,"delivery_max_days": number | null,"delivery_min_days": number | null,"hidden_at": string | null,"hidden_reason": string | null,"id": string,"lead_time_max_days": number | null,"lead_time_min_days": number | null,"moq": number | null,"moq_unit": string,"price_max": number | null,"price_min": number | null,"published_at": string | null,"review": string,"review_note": string | null,"sample_available": boolean,"status": string,"submitted_at": string | null,"supplier_id": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "category_id": string,"created_at"?: string,"currency_code"?: string | null,"delivery_max_days"?: number | null,"delivery_min_days"?: number | null,"hidden_at"?: string | null,"hidden_reason"?: string | null,"id"?: string,"lead_time_max_days"?: number | null,"lead_time_min_days"?: number | null,"moq"?: number | null,"moq_unit"?: string,"price_max"?: number | null,"price_min"?: number | null,"published_at"?: string | null,"review"?: string,"review_note"?: string | null,"sample_available"?: boolean,"status"?: string,"submitted_at"?: string | null,"supplier_id": string,"updated_at"?: string
                  }
                  Update: {
                    "category_id"?: string,"created_at"?: string,"currency_code"?: string | null,"delivery_max_days"?: number | null,"delivery_min_days"?: number | null,"hidden_at"?: string | null,"hidden_reason"?: string | null,"id"?: string,"lead_time_max_days"?: number | null,"lead_time_min_days"?: number | null,"moq"?: number | null,"moq_unit"?: string,"price_max"?: number | null,"price_min"?: number | null,"published_at"?: string | null,"review"?: string,"review_note"?: string | null,"sample_available"?: boolean,"status"?: string,"submitted_at"?: string | null,"supplier_id"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "products_category_id_fkey"
      columns: ["category_id"]
isOneToOne: false
      referencedRelation: "categories"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "products_currency_code_fkey"
      columns: ["currency_code"]
isOneToOne: false
      referencedRelation: "currencies"
      referencedColumns: ["code"]
    },{
      foreignKeyName: "products_moq_unit_fkey"
      columns: ["moq_unit"]
isOneToOne: false
      referencedRelation: "units"
      referencedColumns: ["code"]
    },{
      foreignKeyName: "products_supplier_id_fkey"
      columns: ["supplier_id"]
isOneToOne: false
      referencedRelation: "suppliers"
      referencedColumns: ["id"]
    }
                  ]
                },"profiles": {
                  Row: {
                    "company_name": string | null,"created_at": string,"deleted_at": string | null,"display_name": string | null,"id": string,"locale": string,"phone": string | null,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "company_name"?: string | null,"created_at"?: string,"deleted_at"?: string | null,"display_name"?: string | null,"id": string,"locale"?: string,"phone"?: string | null,"updated_at"?: string
                  }
                  Update: {
                    "company_name"?: string | null,"created_at"?: string,"deleted_at"?: string | null,"display_name"?: string | null,"id"?: string,"locale"?: string,"phone"?: string | null,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "profiles_locale_fkey"
      columns: ["locale"]
isOneToOne: false
      referencedRelation: "languages"
      referencedColumns: ["code"]
    }
                  ]
                },"rate_limits": {
                  Row: {
                    "hits": number,"key": string,"window_start": string
                  }
                  ComputedFields: never
                  Insert: {
                    "hits"?: number,"key": string,"window_start": string
                  }
                  Update: {
                    "hits"?: number,"key"?: string,"window_start"?: string
                  }
                  Relationships: [
                    
                  ]
                },"request_files": {
                  Row: {
                    "content_type": string,"id": string,"name": string,"request_id": string,"storage_path": string,"uploaded_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "content_type": string,"id"?: string,"name": string,"request_id": string,"storage_path": string,"uploaded_at"?: string
                  }
                  Update: {
                    "content_type"?: string,"id"?: string,"name"?: string,"request_id"?: string,"storage_path"?: string,"uploaded_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "request_files_request_id_fkey"
      columns: ["request_id"]
isOneToOne: false
      referencedRelation: "sourcing_requests"
      referencedColumns: ["id"]
    }
                  ]
                },"saved_products": {
                  Row: {
                    "created_at": string,"product_id": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"product_id": string,"user_id"?: string
                  }
                  Update: {
                    "created_at"?: string,"product_id"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "saved_products_product_id_fkey"
      columns: ["product_id"]
isOneToOne: false
      referencedRelation: "products"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "saved_products_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"saved_suppliers": {
                  Row: {
                    "created_at": string,"supplier_id": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"supplier_id": string,"user_id"?: string
                  }
                  Update: {
                    "created_at"?: string,"supplier_id"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "saved_suppliers_supplier_id_fkey"
      columns: ["supplier_id"]
isOneToOne: false
      referencedRelation: "suppliers"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "saved_suppliers_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"search_events": {
                  Row: {
                    "created_at": string,"id": number,"locale": string,"query": string,"results": number
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"id"?: never,"locale": string,"query": string,"results": number
                  }
                  Update: {
                    "created_at"?: string,"id"?: never,"locale"?: string,"query"?: string,"results"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "search_events_locale_fkey"
      columns: ["locale"]
isOneToOne: false
      referencedRelation: "languages"
      referencedColumns: ["code"]
    }
                  ]
                },"sourcing_request_matches": {
                  Row: {
                    "matched_at": string,"matched_by": string | null,"request_id": string,"supplier_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "matched_at"?: string,"matched_by"?: string | null,"request_id": string,"supplier_id": string
                  }
                  Update: {
                    "matched_at"?: string,"matched_by"?: string | null,"request_id"?: string,"supplier_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "sourcing_request_matches_request_id_fkey"
      columns: ["request_id"]
isOneToOne: false
      referencedRelation: "sourcing_requests"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "sourcing_request_matches_supplier_id_fkey"
      columns: ["supplier_id"]
isOneToOne: false
      referencedRelation: "suppliers"
      referencedColumns: ["id"]
    }
                  ]
                },"sourcing_requests": {
                  Row: {
                    "budget": number | null,"buyer_id": string,"category_id": string | null,"created_at": string,"currency_code": string | null,"details": string | null,"id": string,"needed_by": string | null,"product": string,"quantity": number | null,"status": string,"unit": string
                  }
                  ComputedFields: never
                  Insert: {
                    "budget"?: number | null,"buyer_id"?: string,"category_id"?: string | null,"created_at"?: string,"currency_code"?: string | null,"details"?: string | null,"id"?: string,"needed_by"?: string | null,"product": string,"quantity"?: number | null,"status"?: string,"unit"?: string
                  }
                  Update: {
                    "budget"?: number | null,"buyer_id"?: string,"category_id"?: string | null,"created_at"?: string,"currency_code"?: string | null,"details"?: string | null,"id"?: string,"needed_by"?: string | null,"product"?: string,"quantity"?: number | null,"status"?: string,"unit"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "sourcing_requests_buyer_id_fkey"
      columns: ["buyer_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "sourcing_requests_category_id_fkey"
      columns: ["category_id"]
isOneToOne: false
      referencedRelation: "categories"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "sourcing_requests_currency_code_fkey"
      columns: ["currency_code"]
isOneToOne: false
      referencedRelation: "currencies"
      referencedColumns: ["code"]
    },{
      foreignKeyName: "sourcing_requests_unit_fkey"
      columns: ["unit"]
isOneToOne: false
      referencedRelation: "units"
      referencedColumns: ["code"]
    }
                  ]
                },"subscription_payments": {
                  Row: {
                    "amount": number,"covers_until": string | null,"created_at": string,"created_by": string | null,"currency_code": string,"decided_at": string | null,"decided_by": string | null,"id": string,"months": number,"note": string | null,"provider": string | null,"reference": string | null,"status": string,"supplier_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "amount": number,"covers_until"?: string | null,"created_at"?: string,"created_by"?: string | null,"currency_code": string,"decided_at"?: string | null,"decided_by"?: string | null,"id"?: string,"months"?: number,"note"?: string | null,"provider"?: string | null,"reference"?: string | null,"status": string,"supplier_id": string
                  }
                  Update: {
                    "amount"?: number,"covers_until"?: string | null,"created_at"?: string,"created_by"?: string | null,"currency_code"?: string,"decided_at"?: string | null,"decided_by"?: string | null,"id"?: string,"months"?: number,"note"?: string | null,"provider"?: string | null,"reference"?: string | null,"status"?: string,"supplier_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "subscription_payments_currency_code_fkey"
      columns: ["currency_code"]
isOneToOne: false
      referencedRelation: "currencies"
      referencedColumns: ["code"]
    },{
      foreignKeyName: "subscription_payments_supplier_id_fkey"
      columns: ["supplier_id"]
isOneToOne: false
      referencedRelation: "suppliers"
      referencedColumns: ["id"]
    }
                  ]
                },"supplier_categories": {
                  Row: {
                    "category_id": string,"supplier_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "category_id": string,"supplier_id": string
                  }
                  Update: {
                    "category_id"?: string,"supplier_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "supplier_categories_category_id_fkey"
      columns: ["category_id"]
isOneToOne: false
      referencedRelation: "categories"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "supplier_categories_supplier_id_fkey"
      columns: ["supplier_id"]
isOneToOne: false
      referencedRelation: "suppliers"
      referencedColumns: ["id"]
    }
                  ]
                },"supplier_change_requests": {
                  Row: {
                    "created_at": string,"decided_at": string | null,"decided_by": string | null,"decision_note": string | null,"factory_address": string | null,"id": string,"legal_name": string | null,"requested_by": string | null,"status": string,"supplier_id": string,"track": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"decided_at"?: string | null,"decided_by"?: string | null,"decision_note"?: string | null,"factory_address"?: string | null,"id"?: string,"legal_name"?: string | null,"requested_by"?: string | null,"status"?: string,"supplier_id": string,"track"?: string | null
                  }
                  Update: {
                    "created_at"?: string,"decided_at"?: string | null,"decided_by"?: string | null,"decision_note"?: string | null,"factory_address"?: string | null,"id"?: string,"legal_name"?: string | null,"requested_by"?: string | null,"status"?: string,"supplier_id"?: string,"track"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "supplier_change_requests_supplier_id_fkey"
      columns: ["supplier_id"]
isOneToOne: false
      referencedRelation: "suppliers"
      referencedColumns: ["id"]
    }
                  ]
                },"supplier_documents": {
                  Row: {
                    "change_request_id": string | null,"id": string,"kind": string,"status": string,"storage_path": string,"supplier_id": string,"uploaded_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "change_request_id"?: string | null,"id"?: string,"kind": string,"status": string,"storage_path": string,"supplier_id": string,"uploaded_at"?: string
                  }
                  Update: {
                    "change_request_id"?: string | null,"id"?: string,"kind"?: string,"status"?: string,"storage_path"?: string,"supplier_id"?: string,"uploaded_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "supplier_documents_change_request_id_fkey"
      columns: ["change_request_id"]
isOneToOne: false
      referencedRelation: "supplier_change_requests"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "supplier_documents_supplier_id_fkey"
      columns: ["supplier_id"]
isOneToOne: false
      referencedRelation: "suppliers"
      referencedColumns: ["id"]
    }
                  ]
                },"supplier_members": {
                  Row: {
                    "created_at": string,"role": string,"supplier_id": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"role"?: string,"supplier_id": string,"user_id": string
                  }
                  Update: {
                    "created_at"?: string,"role"?: string,"supplier_id"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "supplier_members_supplier_id_fkey"
      columns: ["supplier_id"]
isOneToOne: false
      referencedRelation: "suppliers"
      referencedColumns: ["id"]
    }
                  ]
                },"supplier_photos": {
                  Row: {
                    "id": string,"kind": string,"on_profile": boolean,"storage_path": string,"supplier_id": string,"uploaded_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "id"?: string,"kind": string,"on_profile"?: boolean,"storage_path": string,"supplier_id": string,"uploaded_at"?: string
                  }
                  Update: {
                    "id"?: string,"kind"?: string,"on_profile"?: boolean,"storage_path"?: string,"supplier_id"?: string,"uploaded_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "supplier_photos_supplier_id_fkey"
      columns: ["supplier_id"]
isOneToOne: false
      referencedRelation: "suppliers"
      referencedColumns: ["id"]
    }
                  ]
                },"supplier_private": {
                  Row: {
                    "contact_email": string | null,"contact_name": string | null,"contact_phone": string | null,"factory_address": string | null,"legal_name": string | null,"supplier_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "contact_email"?: string | null,"contact_name"?: string | null,"contact_phone"?: string | null,"factory_address"?: string | null,"legal_name"?: string | null,"supplier_id": string
                  }
                  Update: {
                    "contact_email"?: string | null,"contact_name"?: string | null,"contact_phone"?: string | null,"factory_address"?: string | null,"legal_name"?: string | null,"supplier_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "supplier_private_supplier_id_fkey"
      columns: ["supplier_id"]
isOneToOne: true
      referencedRelation: "suppliers"
      referencedColumns: ["id"]
    }
                  ]
                },"supplier_state": {
                  Row: {
                    "approved_at": string | null,"deleted_at": string | null,"recheck_on": string | null,"supplier_id": string,"suspended_at": string | null,"suspended_reason": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "approved_at"?: string | null,"deleted_at"?: string | null,"recheck_on"?: string | null,"supplier_id": string,"suspended_at"?: string | null,"suspended_reason"?: string | null
                  }
                  Update: {
                    "approved_at"?: string | null,"deleted_at"?: string | null,"recheck_on"?: string | null,"supplier_id"?: string,"suspended_at"?: string | null,"suspended_reason"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "supplier_state_supplier_id_fkey"
      columns: ["supplier_id"]
isOneToOne: true
      referencedRelation: "suppliers"
      referencedColumns: ["id"]
    }
                  ]
                },"supplier_subscriptions": {
                  Row: {
                    "currency_code": string | null,"current_period_end": string,"grace_ends_at": string | null,"last_event_at": string | null,"price": number | null,"provider": string | null,"provider_ref": string | null,"reminded_for": string | null,"status": string,"supplier_id": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "currency_code"?: string | null,"current_period_end": string,"grace_ends_at"?: string | null,"last_event_at"?: string | null,"price"?: number | null,"provider"?: string | null,"provider_ref"?: string | null,"reminded_for"?: string | null,"status": string,"supplier_id": string,"updated_at"?: string
                  }
                  Update: {
                    "currency_code"?: string | null,"current_period_end"?: string,"grace_ends_at"?: string | null,"last_event_at"?: string | null,"price"?: number | null,"provider"?: string | null,"provider_ref"?: string | null,"reminded_for"?: string | null,"status"?: string,"supplier_id"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "supplier_subscriptions_currency_code_fkey"
      columns: ["currency_code"]
isOneToOne: false
      referencedRelation: "currencies"
      referencedColumns: ["code"]
    },{
      foreignKeyName: "supplier_subscriptions_supplier_id_fkey"
      columns: ["supplier_id"]
isOneToOne: true
      referencedRelation: "suppliers"
      referencedColumns: ["id"]
    }
                  ]
                },"supplier_texts": {
                  Row: {
                    "about": string | null,"display_name": string | null,"locale": string,"supplier_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "about"?: string | null,"display_name"?: string | null,"locale": string,"supplier_id": string
                  }
                  Update: {
                    "about"?: string | null,"display_name"?: string | null,"locale"?: string,"supplier_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "supplier_texts_locale_fkey"
      columns: ["locale"]
isOneToOne: false
      referencedRelation: "languages"
      referencedColumns: ["code"]
    },{
      foreignKeyName: "supplier_texts_supplier_id_fkey"
      columns: ["supplier_id"]
isOneToOne: false
      referencedRelation: "suppliers"
      referencedColumns: ["id"]
    }
                  ]
                },"supplier_verifications": {
                  Row: {
                    "interview_passed_on": string | null,"last_checked_on": string | null,"quality_passed_on": string | null,"supplier_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "interview_passed_on"?: string | null,"last_checked_on"?: string | null,"quality_passed_on"?: string | null,"supplier_id": string
                  }
                  Update: {
                    "interview_passed_on"?: string | null,"last_checked_on"?: string | null,"quality_passed_on"?: string | null,"supplier_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "supplier_verifications_supplier_id_fkey"
      columns: ["supplier_id"]
isOneToOne: true
      referencedRelation: "suppliers"
      referencedColumns: ["id"]
    }
                  ]
                },"suppliers": {
                  Row: {
                    "city_id": string | null,"country_code": string | null,"created_at": string,"id": string,"is_demo": boolean,"slug": string | null,"track": string | null,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "city_id"?: string | null,"country_code"?: string | null,"created_at"?: string,"id"?: string,"is_demo"?: boolean,"slug"?: string | null,"track"?: string | null,"updated_at"?: string
                  }
                  Update: {
                    "city_id"?: string | null,"country_code"?: string | null,"created_at"?: string,"id"?: string,"is_demo"?: boolean,"slug"?: string | null,"track"?: string | null,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "suppliers_city_id_fkey"
      columns: ["city_id"]
isOneToOne: false
      referencedRelation: "cities"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "suppliers_country_code_fkey"
      columns: ["country_code"]
isOneToOne: false
      referencedRelation: "countries"
      referencedColumns: ["code"]
    }
                  ]
                },"terms_acceptances": {
                  Row: {
                    "accepted_at": string,"kind": string,"locale": string,"user_id": string,"version": string
                  }
                  ComputedFields: never
                  Insert: {
                    "accepted_at"?: string,"kind": string,"locale": string,"user_id": string,"version": string
                  }
                  Update: {
                    "accepted_at"?: string,"kind"?: string,"locale"?: string,"user_id"?: string,"version"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "terms_acceptances_kind_version_fkey"
      columns: ["kind","version"]
isOneToOne: false
      referencedRelation: "current_legal_documents"
      referencedColumns: ["kind","version"]
    },{
      foreignKeyName: "terms_acceptances_kind_version_fkey"
      columns: ["kind","version"]
isOneToOne: false
      referencedRelation: "legal_documents"
      referencedColumns: ["kind","version"]
    },{
      foreignKeyName: "terms_acceptances_locale_fkey"
      columns: ["locale"]
isOneToOne: false
      referencedRelation: "languages"
      referencedColumns: ["code"]
    }
                  ]
                },"units": {
                  Row: {
                    "code": string,"names": NonNullable<Json>,"singular": NonNullable<Json>,"sort_order": number
                  }
                  ComputedFields: never
                  Insert: {
                    "code": string,"names": NonNullable<Json>,"singular": NonNullable<Json>,"sort_order"?: number
                  }
                  Update: {
                    "code"?: string,"names"?: NonNullable<Json>,"singular"?: NonNullable<Json>,"sort_order"?: number
                  }
                  Relationships: [
                    
                  ]
                },"visitor_drafts": {
                  Row: {
                    "created_at": string,"data": NonNullable<Json>,"id": string,"kind": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"data": NonNullable<Json>,"id"?: string,"kind": string
                  }
                  Update: {
                    "created_at"?: string,"data"?: NonNullable<Json>,"id"?: string,"kind"?: string
                  }
                  Relationships: [
                    
                  ]
                }
          }
          Views: {
            "application_stage_counts": {
                  Row: {
                    "status": string,"total": number
                  }
                  ComputedFields: never
                  Relationships: [
                    
                  ]
                },"current_legal_documents": {
                  Row: {
                    "kind": string,"version": string
                  }
                  ComputedFields: never
                  Relationships: [
                    
                  ]
                }
          }
          Functions: {
            "accept_terms":
{ Args: { "p_locale": string }; Returns: undefined
                           },
"add_application_note":
{ Args: { "p_application": string,"p_body": string }; Returns: undefined
                           },
"add_product_photo":
{ Args: { "p_path": string,"p_product": string }; Returns: string
                           },
"add_profile_photo":
{ Args: { "p_path": string,"p_supplier": string }; Returns: string
                           },
"add_request_file":
{ Args: { "p_name": string,"p_path": string,"p_request": string,"p_type": string }; Returns: string
                           },
"add_supplier_document":
{ Args: { "p_kind": string,"p_path": string,"p_supplier": string }; Returns: string
                           },
"add_supplier_photo":
{ Args: { "p_kind": string,"p_path": string,"p_supplier": string }; Returns: string
                           },
"admin_message_numbers":
{ Args: { "p_days"?: number }; Returns: Json
                           },
"admin_plan_settings":
{ Args: Record<PropertyKey, never>; Returns: Json
                           },
"admin_reports":
{ Args: { "p_limit"?: number,"p_locale": string,"p_offset"?: number,"p_open"?: boolean,"p_report"?: string }; Returns: Json
                           },
"admin_subscriptions":
{ Args: { "p_limit"?: number,"p_locale": string,"p_offset"?: number,"p_status"?: string }; Returns: Json
                           },
"answer_information_request":
{ Args: { "p_answer": string,"p_supplier": string }; Returns: undefined
                           },
"application_missing":
{ Args: { "p_supplier": string }; Returns: (string)[]
                           },
"apply_payment_event":
{ Args: { "p_amount"?: number,"p_at": string,"p_currency"?: string,"p_event": string,"p_kind": string,"p_payment"?: string,"p_provider": string,"p_ref": string,"p_until"?: string }; Returns: string
                           },
"approve_application":
{ Args: { "p_application": string,"p_recheck_on"?: string }; Returns: undefined
                           },
"available_interview_slots":
{ Args: { "p_supplier": string }; Returns: {
              "id": string,"method": string,"minutes": number,"starts_at": string
            }[]
                           },
"book_interview":
{ Args: { "p_slot": string,"p_supplier": string }; Returns: undefined
                           },
"cancel_account_deletion":
{ Args: Record<PropertyKey, never>; Returns: undefined
                           },
"cancel_interview_slot":
{ Args: { "p_slot": string }; Returns: undefined
                           },
"claim_deliveries":
{ Args: { "p_channel": string,"p_limit"?: number }; Returns: {
              "address": string,"id": string,"locale": string,"notification": Json
            }[]
                           },
"claim_offline_payment":
{ Args: { "p_reference": string,"p_supplier": string }; Returns: string
                           },
"close_report":
{ Args: { "p_close_conversation": boolean,"p_note": string,"p_report": string }; Returns: undefined
                           },
"close_request":
{ Args: { "p_request": string }; Returns: undefined
                           },
"conversation_messages":
{ Args: { "p_before"?: string,"p_conversation": string,"p_locale": string }; Returns: Json
                           },
"conversation_view":
{ Args: { "p_conversation": string,"p_locale": string }; Returns: Json
                           },
"count_product_view":
{ Args: { "p_product": string }; Returns: undefined
                           },
"create_supplier_company":
{ Args: { "p_display_name": string,"p_locale": string }; Returns: string
                           },
"decide_payment":
{ Args: { "p_payment": string,"p_reason"?: string,"p_received": boolean }; Returns: undefined
                           },
"delete_account":
{ Args: { "p_request": string }; Returns: undefined
                           },
"delete_product":
{ Args: { "p_product": string }; Returns: (string)[]
                           },
"end_supplier_plan":
{ Args: { "p_supplier": string }; Returns: undefined
                           },
"files_removed":
{ Args: { "p_bucket": string,"p_paths": (string)[] }; Returns: undefined
                           },
"files_to_remove":
{ Args: { "p_limit"?: number }; Returns: {
              "bucket": string,"path": string
            }[]
                           },
"finish_delivery":
{ Args: { "p_error"?: string,"p_id": string }; Returns: undefined
                           },
"has_accepted_terms":
{ Args: Record<PropertyKey, never>; Returns: boolean
                           },
"hide_product":
{ Args: { "p_product": string,"p_reason": string }; Returns: undefined
                           },
"hit_rate_limit":
{ Args: { "p_key": string,"p_max": number,"p_window_seconds": number }; Returns: boolean
                           },
"invite_to_interview":
{ Args: { "p_application": string }; Returns: undefined
                           },
"make_main_photo":
{ Args: { "p_photo": string }; Returns: undefined
                           },
"mark_conversation_read":
{ Args: { "p_conversation": string,"p_until": string }; Returns: undefined
                           },
"mark_notifications_read":
{ Args: { "p_id"?: string }; Returns: undefined
                           },
"match_sourcing_request":
{ Args: { "p_request": string,"p_supplier": string }; Returns: undefined
                           },
"my_conversation_with":
{ Args: { "p_supplier": string }; Returns: string
                           },
"my_conversations":
{ Args: { "p_limit"?: number,"p_locale": string,"p_offset"?: number,"p_side": string,"p_waiting"?: boolean }; Returns: Json
                           },
"my_counts":
{ Args: Record<PropertyKey, never>; Returns: Json
                           },
"my_notifications":
{ Args: { "p_limit"?: number,"p_locale": string,"p_offset"?: number }; Returns: Json
                           },
"my_plan":
{ Args: { "p_supplier": string }; Returns: Json
                           },
"my_reply_time":
{ Args: { "p_supplier": string }; Returns: Json
                           },
"my_saved":
{ Args: { "p_locale": string }; Returns: Json
                           },
"open_interview_slots":
{ Args: { "p_count": number,"p_day": string,"p_method": string,"p_minutes": number,"p_place": string,"p_time": string,"p_zone": string }; Returns: number
                           },
"pass_check":
{ Args: { "p_application": string,"p_check": string,"p_checked_on": string,"p_note": string }; Returns: undefined
                           },
"product_page":
{ Args: { "p_locale": string,"p_product": string }; Returns: Json
                           },
"product_text":
{ Args: { "p_locale": string,"p_product": string }; Returns: {
              "description": string,"description_locale": string,"name": string,"name_locale": string
            }[]
                           },
"provider_stopped":
{ Args: { "p_provider": string,"p_ref": string }; Returns: undefined
                           },
"read_reported_conversation":
{ Args: { "p_locale": string,"p_report": string }; Returns: Json
                           },
"reapply":
{ Args: { "p_supplier": string }; Returns: undefined
                           },
"record_offline_payment":
{ Args: { "p_amount": number,"p_currency": string,"p_months": number,"p_reference": string,"p_supplier": string }; Returns: undefined
                           },
"record_recheck":
{ Args: { "p_checked_on": string,"p_recheck_on"?: string,"p_supplier": string }; Returns: undefined
                           },
"reject_application":
{ Args: { "p_application": string,"p_reapply_on": string,"p_reason": string }; Returns: undefined
                           },
"remove_product_photo":
{ Args: { "p_photo": string }; Returns: string
                           },
"remove_profile_photo":
{ Args: { "p_photo": string }; Returns: string
                           },
"remove_request_file":
{ Args: { "p_file": string }; Returns: string
                           },
"remove_supplier_file":
{ Args: { "p_id": string,"p_supplier": string,"p_type": string }; Returns: string
                           },
"reopen_conversation":
{ Args: { "p_report": string }; Returns: undefined
                           },
"report_conversation":
{ Args: { "p_conversation": string,"p_details": string,"p_reason": string }; Returns: undefined
                           },
"request_account_deletion":
{ Args: { "p_reason"?: string }; Returns: undefined
                           },
"request_information":
{ Args: { "p_application": string,"p_message": string }; Returns: undefined
                           },
"restore_supplier":
{ Args: { "p_supplier": string }; Returns: undefined
                           },
"review_product":
{ Args: { "p_approve": boolean,"p_note"?: string,"p_product": string }; Returns: undefined
                           },
"review_supplier_change":
{ Args: { "p_approve": boolean,"p_note"?: string,"p_recheck_on"?: string,"p_request": string }; Returns: undefined
                           },
"run_plan_jobs":
{ Args: Record<PropertyKey, never>; Returns: {
              "provider": string,"provider_ref": string
            }[]
                           },
"save_application_company":
{ Args: { "p_city": string,"p_contact_email": string,"p_contact_name": string,"p_contact_phone": string,"p_legal_name": string,"p_names": Json,"p_supplier": string,"p_track": string }; Returns: undefined
                           },
"save_application_production":
{ Args: { "p_capacity": number,"p_categories": (string)[],"p_factory_address": string,"p_lead_max": number,"p_lead_min": number,"p_machines": string,"p_makers": string,"p_moq_max": number,"p_moq_min": number,"p_sourcing_method": string,"p_supplier": string,"p_unit": string }; Returns: undefined
                           },
"save_category":
{ Args: { "p_active": boolean,"p_category": string,"p_names": Json,"p_parent": string,"p_slug": string,"p_sort": number,"p_terms": string }; Returns: string
                           },
"save_plan_settings":
{ Args: { "p_currency": string,"p_free_days": number,"p_grace_days": number,"p_instructions": Json,"p_price": number }; Returns: undefined
                           },
"save_product":
{ Args: { "p_category": string,"p_currency": string,"p_delivery_max"?: number,"p_delivery_min"?: number,"p_descriptions": Json,"p_lead_max": number,"p_lead_min": number,"p_moq": number,"p_names": Json,"p_options": (string)[],"p_price_max": number,"p_price_min": number,"p_product": string,"p_samples": boolean,"p_supplier": string,"p_unit": string }; Returns: string
                           },
"save_supplier_about":
{ Args: { "p_about": Json,"p_supplier": string }; Returns: undefined
                           },
"save_supplier_details":
{ Args: { "p_factory_address"?: string,"p_legal_name"?: string,"p_supplier": string,"p_track"?: string }; Returns: string
                           },
"search_products":
{ Args: { "p_category"?: string,"p_cities"?: (string)[],"p_currency"?: string,"p_lead"?: number,"p_limit"?: number,"p_locale": string,"p_made"?: (string)[],"p_moq_from"?: number,"p_moq_to"?: number,"p_offset"?: number,"p_price_from"?: number,"p_price_to"?: number,"p_query"?: string,"p_sort"?: string,"p_supplier"?: string }; Returns: Json
                           },
"search_suppliers":
{ Args: { "p_category"?: string,"p_cities"?: (string)[],"p_limit"?: number,"p_locale": string,"p_made"?: (string)[],"p_offset"?: number,"p_query"?: string }; Returns: Json
                           },
"searches_without_results":
{ Args: { "p_days"?: number }; Returns: {
              "last_at": string,"query": string,"times": number
            }[]
                           },
"send_message":
{ Args: { "p_body": string,"p_conversation"?: string,"p_files"?: Json,"p_key": string,"p_product"?: string,"p_request"?: string,"p_supplier"?: string }; Returns: Json
                           },
"set_block":
{ Args: { "p_blocked": boolean,"p_conversation": string }; Returns: undefined
                           },
"set_notification_preference":
{ Args: { "p_channel": string,"p_enabled": boolean,"p_topic": string }; Returns: undefined
                           },
"set_plan_renewal":
{ Args: { "p_renew": boolean,"p_supplier": string,"p_user": string }; Returns: undefined
                           },
"set_product_status":
{ Args: { "p_product": string,"p_status": string }; Returns: string
                           },
"set_supplier_plan":
{ Args: { "p_kind": string,"p_supplier": string,"p_until": string,"p_zone": string }; Returns: undefined
                           },
"show_photo_on_profile":
{ Args: { "p_photo": string,"p_show": boolean }; Returns: undefined
                           },
"sitemap_entries":
{ Args: Record<PropertyKey, never>; Returns: {
              "path": string
            }[]
                           },
"start_online_payment":
{ Args: { "p_provider": string,"p_supplier": string,"p_user": string }; Returns: Json
                           },
"submit_application":
{ Args: { "p_supplier": string }; Returns: undefined
                           },
"supplier_page":
{ Args: { "p_locale": string,"p_supplier": string }; Returns: Json
                           },
"supplier_visibility":
{ Args: { "p_supplier": string }; Returns: string
                           },
"suspend_supplier":
{ Args: { "p_reason": string,"p_supplier": string }; Returns: undefined
                           },
"unhide_product":
{ Args: { "p_product": string }; Returns: undefined
                           },
"unmatch_sourcing_request":
{ Args: { "p_request": string,"p_supplier": string }; Returns: undefined
                           }
          }
          Enums: {
            [_ in never]: never
          }
          CompositeTypes: {
            [_ in never]: never
          }
        }
}

type DatabaseWithoutInternals = Omit<Database, '__InternalSupabase'>

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
  ? (DefaultSchema["Tables"] & DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
      Row: infer R
    }
    ? R
    : never
  : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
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
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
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
  EnumName extends DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never = never
> = DefaultSchemaEnumNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
  ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
  : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never = never
> = PublicCompositeTypeNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
  ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
  : never

export const Constants = {
  "public": {
          Enums: {
            
          }
        }
} as const

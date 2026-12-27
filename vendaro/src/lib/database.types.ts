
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
                    "field_schema": NonNullable<Json>,"id": string,"is_active": boolean,"names": NonNullable<Json>,"parent_id": string | null,"slug": string,"sort_order": number
                  }
                  ComputedFields: never
                  Insert: {
                    "field_schema"?: NonNullable<Json>,"id"?: string,"is_active"?: boolean,"names": NonNullable<Json>,"parent_id"?: string | null,"slug": string,"sort_order"?: number
                  }
                  Update: {
                    "field_schema"?: NonNullable<Json>,"id"?: string,"is_active"?: boolean,"names"?: NonNullable<Json>,"parent_id"?: string | null,"slug"?: string,"sort_order"?: number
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
                },"conversations": {
                  Row: {
                    "buyer_id": string,"created_at": string,"id": string,"last_message_at": string,"supplier_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "buyer_id": string,"created_at"?: string,"id"?: string,"last_message_at"?: string,"supplier_id": string
                  }
                  Update: {
                    "buyer_id"?: string,"created_at"?: string,"id"?: string,"last_message_at"?: string,"supplier_id"?: string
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
                },"messages": {
                  Row: {
                    "body": string,"client_key": string,"conversation_id": string,"created_at": string,"id": string,"product_id": string | null,"sender_id": string,"sender_side": string
                  }
                  ComputedFields: never
                  Insert: {
                    "body": string,"client_key"?: string,"conversation_id": string,"created_at"?: string,"id"?: string,"product_id"?: string | null,"sender_id"?: string,"sender_side": string
                  }
                  Update: {
                    "body"?: string,"client_key"?: string,"conversation_id"?: string,"created_at"?: string,"id"?: string,"product_id"?: string | null,"sender_id"?: string,"sender_side"?: string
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
      foreignKeyName: "messages_sender_id_fkey"
      columns: ["sender_id"]
isOneToOne: false
      referencedRelation: "profiles"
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
                },"products": {
                  Row: {
                    "category_id": string,"created_at": string,"currency_code": string | null,"id": string,"lead_time_max_days": number | null,"lead_time_min_days": number | null,"moq": number | null,"moq_unit": string,"price_max": number | null,"price_min": number | null,"sample_available": boolean,"status": string,"supplier_id": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "category_id": string,"created_at"?: string,"currency_code"?: string | null,"id"?: string,"lead_time_max_days"?: number | null,"lead_time_min_days"?: number | null,"moq"?: number | null,"moq_unit"?: string,"price_max"?: number | null,"price_min"?: number | null,"sample_available"?: boolean,"status"?: string,"supplier_id": string,"updated_at"?: string
                  }
                  Update: {
                    "category_id"?: string,"created_at"?: string,"currency_code"?: string | null,"id"?: string,"lead_time_max_days"?: number | null,"lead_time_min_days"?: number | null,"moq"?: number | null,"moq_unit"?: string,"price_max"?: number | null,"price_min"?: number | null,"sample_available"?: boolean,"status"?: string,"supplier_id"?: string,"updated_at"?: string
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
                    "company_name": string | null,"created_at": string,"display_name": string | null,"id": string,"locale": string,"phone": string | null,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "company_name"?: string | null,"created_at"?: string,"display_name"?: string | null,"id": string,"locale"?: string,"phone"?: string | null,"updated_at"?: string
                  }
                  Update: {
                    "company_name"?: string | null,"created_at"?: string,"display_name"?: string | null,"id"?: string,"locale"?: string,"phone"?: string | null,"updated_at"?: string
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
                    "id": string,"kind": string,"storage_path": string,"supplier_id": string,"uploaded_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "id"?: string,"kind": string,"storage_path": string,"supplier_id": string,"uploaded_at"?: string
                  }
                  Update: {
                    "id"?: string,"kind"?: string,"storage_path"?: string,"supplier_id"?: string,"uploaded_at"?: string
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
                    "approved_at": string | null,"recheck_on": string | null,"supplier_id": string,"suspended_at": string | null,"suspended_reason": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "approved_at"?: string | null,"recheck_on"?: string | null,"supplier_id": string,"suspended_at"?: string | null,"suspended_reason"?: string | null
                  }
                  Update: {
                    "approved_at"?: string | null,"recheck_on"?: string | null,"supplier_id"?: string,"suspended_at"?: string | null,"suspended_reason"?: string | null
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
                    "current_period_end": string,"grace_ends_at": string | null,"status": string,"supplier_id": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "current_period_end": string,"grace_ends_at"?: string | null,"status": string,"supplier_id": string,"updated_at"?: string
                  }
                  Update: {
                    "current_period_end"?: string,"grace_ends_at"?: string | null,"status"?: string,"supplier_id"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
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
"add_supplier_document":
{ Args: { "p_kind": string,"p_path": string,"p_supplier": string }; Returns: string
                           },
"add_supplier_photo":
{ Args: { "p_kind": string,"p_path": string,"p_supplier": string }; Returns: string
                           },
"answer_information_request":
{ Args: { "p_answer": string,"p_supplier": string }; Returns: undefined
                           },
"application_missing":
{ Args: { "p_supplier": string }; Returns: (string)[]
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
"conversation_parties":
{ Args: { "p_conversation": string,"p_locale": string }; Returns: {
              "buyer_company": string,"buyer_name": string,"supplier_access": string,"supplier_name": string
            }[]
                           },
"create_supplier_company":
{ Args: { "p_display_name": string,"p_locale": string }; Returns: string
                           },
"has_accepted_terms":
{ Args: Record<PropertyKey, never>; Returns: boolean
                           },
"hit_rate_limit":
{ Args: { "p_key": string,"p_max": number,"p_window_seconds": number }; Returns: boolean
                           },
"invite_to_interview":
{ Args: { "p_application": string }; Returns: undefined
                           },
"match_sourcing_request":
{ Args: { "p_request": string,"p_supplier": string }; Returns: undefined
                           },
"open_interview_slots":
{ Args: { "p_count": number,"p_day": string,"p_method": string,"p_minutes": number,"p_place": string,"p_time": string,"p_zone": string }; Returns: number
                           },
"pass_check":
{ Args: { "p_application": string,"p_check": string,"p_checked_on": string,"p_note": string }; Returns: undefined
                           },
"product_text":
{ Args: { "p_locale": string,"p_product": string }; Returns: {
              "description": string,"description_locale": string,"name": string,"name_locale": string
            }[]
                           },
"reapply":
{ Args: { "p_supplier": string }; Returns: undefined
                           },
"record_recheck":
{ Args: { "p_checked_on": string,"p_recheck_on"?: string,"p_supplier": string }; Returns: undefined
                           },
"reject_application":
{ Args: { "p_application": string,"p_reapply_on": string,"p_reason": string }; Returns: undefined
                           },
"remove_supplier_file":
{ Args: { "p_id": string,"p_supplier": string,"p_type": string }; Returns: string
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
"review_supplier_change":
{ Args: { "p_approve": boolean,"p_note"?: string,"p_recheck_on"?: string,"p_request": string }; Returns: undefined
                           },
"save_application_company":
{ Args: { "p_city": string,"p_contact_email": string,"p_contact_name": string,"p_contact_phone": string,"p_legal_name": string,"p_names": Json,"p_supplier": string,"p_track": string }; Returns: undefined
                           },
"save_application_production":
{ Args: { "p_capacity": number,"p_categories": (string)[],"p_factory_address": string,"p_lead_max": number,"p_lead_min": number,"p_machines": string,"p_makers": string,"p_moq_max": number,"p_moq_min": number,"p_sourcing_method": string,"p_supplier": string,"p_unit": string }; Returns: undefined
                           },
"save_supplier_details":
{ Args: { "p_factory_address"?: string,"p_legal_name"?: string,"p_supplier": string,"p_track"?: string }; Returns: string
                           },
"start_conversation":
{ Args: { "p_body": string,"p_client_key"?: string,"p_product"?: string,"p_supplier": string }; Returns: string
                           },
"submit_application":
{ Args: { "p_supplier": string }; Returns: undefined
                           },
"suspend_supplier":
{ Args: { "p_reason": string,"p_supplier": string }; Returns: undefined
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

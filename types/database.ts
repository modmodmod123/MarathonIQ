
export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[]

export type Database = {
  
  "public": {
          Tables: {
            "academy_articles": {
                  Row: {
                    "author": string,"category": string,"content": string,"created_at": string,"description": string,"free_access": boolean,"id": string,"published": boolean,"reading_time": number,"related_slugs": (string)[],"reviewed_at": string | null,"reviewed_by": string | null,"slug": string,"title": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "author"?: string,"category": string,"content": string,"created_at"?: string,"description": string,"free_access"?: boolean,"id"?: string,"published"?: boolean,"reading_time"?: number,"related_slugs"?: (string)[],"reviewed_at"?: string | null,"reviewed_by"?: string | null,"slug": string,"title": string,"updated_at"?: string
                  }
                  Update: {
                    "author"?: string,"category"?: string,"content"?: string,"created_at"?: string,"description"?: string,"free_access"?: boolean,"id"?: string,"published"?: boolean,"reading_time"?: number,"related_slugs"?: (string)[],"reviewed_at"?: string | null,"reviewed_by"?: string | null,"slug"?: string,"title"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    
                  ]
                },"admin_audit_log": {
                  Row: {
                    "action": string,"admin_id": string | null,"created_at": string,"id": string,"target": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "action": string,"admin_id"?: string | null,"created_at"?: string,"id"?: string,"target"?: string | null
                  }
                  Update: {
                    "action"?: string,"admin_id"?: string | null,"created_at"?: string,"id"?: string,"target"?: string | null
                  }
                  Relationships: [
                    
                  ]
                },"ai_action_log": {
                  Row: {
                    "created_at": string,"id": string,"input_tokens": number | null,"latency_ms": number | null,"model": string | null,"outcome": string,"output_tokens": number | null,"proposed_action": string | null,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"id"?: string,"input_tokens"?: number | null,"latency_ms"?: number | null,"model"?: string | null,"outcome": string,"output_tokens"?: number | null,"proposed_action"?: string | null,"user_id": string
                  }
                  Update: {
                    "created_at"?: string,"id"?: string,"input_tokens"?: number | null,"latency_ms"?: number | null,"model"?: string | null,"outcome"?: string,"output_tokens"?: number | null,"proposed_action"?: string | null,"user_id"?: string
                  }
                  Relationships: [
                    
                  ]
                },"analytics_events": {
                  Row: {
                    "created_at": string,"event": string,"id": string,"properties": NonNullable<Json>,"user_id": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"event": string,"id"?: string,"properties"?: NonNullable<Json>,"user_id"?: string | null
                  }
                  Update: {
                    "created_at"?: string,"event"?: string,"id"?: string,"properties"?: NonNullable<Json>,"user_id"?: string | null
                  }
                  Relationships: [
                    
                  ]
                },"app_errors": {
                  Row: {
                    "created_at": string,"digest": string | null,"id": string,"message": string,"scope": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"digest"?: string | null,"id"?: string,"message": string,"scope": string
                  }
                  Update: {
                    "created_at"?: string,"digest"?: string | null,"id"?: string,"message"?: string,"scope"?: string
                  }
                  Relationships: [
                    
                  ]
                },"coach_conversations": {
                  Row: {
                    "created_at": string,"id": string,"title": string,"updated_at": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"id"?: string,"title": string,"updated_at"?: string,"user_id": string
                  }
                  Update: {
                    "created_at"?: string,"id"?: string,"title"?: string,"updated_at"?: string,"user_id"?: string
                  }
                  Relationships: [
                    
                  ]
                },"coach_messages": {
                  Row: {
                    "adjustment_id": string | null,"content": string,"conversation_id": string,"created_at": string,"id": string,"role": string,"suggested_page": string | null,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "adjustment_id"?: string | null,"content": string,"conversation_id": string,"created_at"?: string,"id"?: string,"role": string,"suggested_page"?: string | null,"user_id": string
                  }
                  Update: {
                    "adjustment_id"?: string | null,"content"?: string,"conversation_id"?: string,"created_at"?: string,"id"?: string,"role"?: string,"suggested_page"?: string | null,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "coach_messages_adjustment_id_fkey"
      columns: ["adjustment_id"]
isOneToOne: false
      referencedRelation: "plan_adjustments"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "coach_messages_conversation_id_user_id_fkey"
      columns: ["conversation_id","user_id"]
isOneToOne: false
      referencedRelation: "coach_conversations"
      referencedColumns: ["id","user_id"]
    }
                  ]
                },"consent_log": {
                  Row: {
                    "consent_type": string,"consent_version": string,"created_at": string,"granted": boolean,"id": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "consent_type": string,"consent_version": string,"created_at"?: string,"granted": boolean,"id"?: string,"user_id": string
                  }
                  Update: {
                    "consent_type"?: string,"consent_version"?: string,"created_at"?: string,"granted"?: boolean,"id"?: string,"user_id"?: string
                  }
                  Relationships: [
                    
                  ]
                },"contract_cancellations": {
                  Row: {
                    "acknowledged_at": string | null,"billing_stopped_at": string | null,"contract": string,"contract_started_at": string,"email": string,"id": string,"name": string,"refunded_at": string | null,"stripe_customer_id": string | null,"stripe_subscription_id": string,"submitted_at": string,"user_id": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "acknowledged_at"?: string | null,"billing_stopped_at"?: string | null,"contract": string,"contract_started_at": string,"email": string,"id"?: string,"name": string,"refunded_at"?: string | null,"stripe_customer_id"?: string | null,"stripe_subscription_id": string,"submitted_at"?: string,"user_id"?: string | null
                  }
                  Update: {
                    "acknowledged_at"?: string | null,"billing_stopped_at"?: string | null,"contract"?: string,"contract_started_at"?: string,"email"?: string,"id"?: string,"name"?: string,"refunded_at"?: string | null,"stripe_customer_id"?: string | null,"stripe_subscription_id"?: string,"submitted_at"?: string,"user_id"?: string | null
                  }
                  Relationships: [
                    
                  ]
                },"daily_checkins": {
                  Row: {
                    "checkin_date": string,"created_at": string,"energy_level": number | null,"id": string,"notes": string | null,"pain_reported": string,"recovery_rating": number | null,"sleep_duration": number | null,"sleep_quality": number | null,"soreness_level": number | null,"stress_level": number | null,"updated_at": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "checkin_date": string,"created_at"?: string,"energy_level"?: number | null,"id"?: string,"notes"?: string | null,"pain_reported"?: string,"recovery_rating"?: number | null,"sleep_duration"?: number | null,"sleep_quality"?: number | null,"soreness_level"?: number | null,"stress_level"?: number | null,"updated_at"?: string,"user_id": string
                  }
                  Update: {
                    "checkin_date"?: string,"created_at"?: string,"energy_level"?: number | null,"id"?: string,"notes"?: string | null,"pain_reported"?: string,"recovery_rating"?: number | null,"sleep_duration"?: number | null,"sleep_quality"?: number | null,"soreness_level"?: number | null,"stress_level"?: number | null,"updated_at"?: string,"user_id"?: string
                  }
                  Relationships: [
                    
                  ]
                },"feature_flags": {
                  Row: {
                    "description": string,"enabled": boolean,"key": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "description": string,"enabled"?: boolean,"key": string,"updated_at"?: string
                  }
                  Update: {
                    "description"?: string,"enabled"?: boolean,"key"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    
                  ]
                },"integration_credentials": {
                  Row: {
                    "access_token_enc": string,"expires_at": string | null,"integration_id": string,"refresh_token_enc": string | null,"scopes": string | null,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "access_token_enc": string,"expires_at"?: string | null,"integration_id": string,"refresh_token_enc"?: string | null,"scopes"?: string | null,"updated_at"?: string
                  }
                  Update: {
                    "access_token_enc"?: string,"expires_at"?: string | null,"integration_id"?: string,"refresh_token_enc"?: string | null,"scopes"?: string | null,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "integration_credentials_integration_id_fkey"
      columns: ["integration_id"]
isOneToOne: true
      referencedRelation: "integrations"
      referencedColumns: ["id"]
    }
                  ]
                },"integrations": {
                  Row: {
                    "connection_status": string,"created_at": string,"external_account_id": string | null,"id": string,"last_error": string | null,"last_sync_at": string | null,"provider": string,"updated_at": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "connection_status"?: string,"created_at"?: string,"external_account_id"?: string | null,"id"?: string,"last_error"?: string | null,"last_sync_at"?: string | null,"provider": string,"updated_at"?: string,"user_id": string
                  }
                  Update: {
                    "connection_status"?: string,"created_at"?: string,"external_account_id"?: string | null,"id"?: string,"last_error"?: string | null,"last_sync_at"?: string | null,"provider"?: string,"updated_at"?: string,"user_id"?: string
                  }
                  Relationships: [
                    
                  ]
                },"marathon_goals": {
                  Row: {
                    "course_profile": Json | null,"course_terrain": string | null,"created_at": string,"first_marathon": boolean,"goal_type": string,"id": string,"intensity_preference": string,"is_active": boolean,"programme_duration": number,"race_date": string,"race_key": string | null,"race_location": string | null,"race_name": string,"race_place_id": number | null,"race_start_time": string | null,"target_finish_seconds": number | null,"updated_at": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "course_profile"?: Json | null,"course_terrain"?: string | null,"created_at"?: string,"first_marathon"?: boolean,"goal_type": string,"id"?: string,"intensity_preference"?: string,"is_active"?: boolean,"programme_duration": number,"race_date": string,"race_key"?: string | null,"race_location"?: string | null,"race_name": string,"race_place_id"?: number | null,"race_start_time"?: string | null,"target_finish_seconds"?: number | null,"updated_at"?: string,"user_id": string
                  }
                  Update: {
                    "course_profile"?: Json | null,"course_terrain"?: string | null,"created_at"?: string,"first_marathon"?: boolean,"goal_type"?: string,"id"?: string,"intensity_preference"?: string,"is_active"?: boolean,"programme_duration"?: number,"race_date"?: string,"race_key"?: string | null,"race_location"?: string | null,"race_name"?: string,"race_place_id"?: number | null,"race_start_time"?: string | null,"target_finish_seconds"?: number | null,"updated_at"?: string,"user_id"?: string
                  }
                  Relationships: [
                    
                  ]
                },"notification_preferences": {
                  Row: {
                    "checkin_reminder": boolean,"missed_workout": boolean,"race_countdown": boolean,"recommendation": boolean,"upcoming_workout": boolean,"updated_at": string,"user_id": string,"weekly_summary": boolean
                  }
                  ComputedFields: never
                  Insert: {
                    "checkin_reminder"?: boolean,"missed_workout"?: boolean,"race_countdown"?: boolean,"recommendation"?: boolean,"upcoming_workout"?: boolean,"updated_at"?: string,"user_id": string,"weekly_summary"?: boolean
                  }
                  Update: {
                    "checkin_reminder"?: boolean,"missed_workout"?: boolean,"race_countdown"?: boolean,"recommendation"?: boolean,"upcoming_workout"?: boolean,"updated_at"?: string,"user_id"?: string,"weekly_summary"?: boolean
                  }
                  Relationships: [
                    
                  ]
                },"notifications": {
                  Row: {
                    "created_at": string,"dedupe_key": string,"href": string | null,"id": string,"message": string,"notification_type": string,"read_at": string | null,"title": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"dedupe_key": string,"href"?: string | null,"id"?: string,"message": string,"notification_type": string,"read_at"?: string | null,"title": string,"user_id": string
                  }
                  Update: {
                    "created_at"?: string,"dedupe_key"?: string,"href"?: string | null,"id"?: string,"message"?: string,"notification_type"?: string,"read_at"?: string | null,"title"?: string,"user_id"?: string
                  }
                  Relationships: [
                    
                  ]
                },"plan_adjustments": {
                  Row: {
                    "changes": NonNullable<Json>,"created_at": string,"expires_on": string | null,"id": string,"level": number,"plan_id": string,"reason": string,"resolved_at": string | null,"rule": string,"source": string,"status": string,"title": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "changes"?: NonNullable<Json>,"created_at"?: string,"expires_on"?: string | null,"id"?: string,"level": number,"plan_id": string,"reason": string,"resolved_at"?: string | null,"rule": string,"source": string,"status"?: string,"title": string,"user_id": string
                  }
                  Update: {
                    "changes"?: NonNullable<Json>,"created_at"?: string,"expires_on"?: string | null,"id"?: string,"level"?: number,"plan_id"?: string,"reason"?: string,"resolved_at"?: string | null,"rule"?: string,"source"?: string,"status"?: string,"title"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "plan_adjustments_plan_id_fkey"
      columns: ["plan_id"]
isOneToOne: false
      referencedRelation: "training_plans"
      referencedColumns: ["id"]
    }
                  ]
                },"plan_products": {
                  Row: {
                    "adaptive_training": boolean,"analytics_level": string,"coach_messages_per_month": number,"features": (string)[],"full_academy": boolean,"name": string,"price_month_cents": number | null,"price_year_cents": number | null,"race_day_centre": boolean,"stripe_price_month": string | null,"stripe_price_year": string | null,"tagline": string,"tier": Database["public"]['Enums']["plan_tier"],"updated_at": string,"visible_plan_weeks": number | null
                  }
                  ComputedFields: never
                  Insert: {
                    "adaptive_training"?: boolean,"analytics_level"?: string,"coach_messages_per_month"?: number,"features"?: (string)[],"full_academy"?: boolean,"name": string,"price_month_cents"?: number | null,"price_year_cents"?: number | null,"race_day_centre"?: boolean,"stripe_price_month"?: string | null,"stripe_price_year"?: string | null,"tagline": string,"tier": Database["public"]['Enums']["plan_tier"],"updated_at"?: string,"visible_plan_weeks"?: number | null
                  }
                  Update: {
                    "adaptive_training"?: boolean,"analytics_level"?: string,"coach_messages_per_month"?: number,"features"?: (string)[],"full_academy"?: boolean,"name"?: string,"price_month_cents"?: number | null,"price_year_cents"?: number | null,"race_day_centre"?: boolean,"stripe_price_month"?: string | null,"stripe_price_year"?: string | null,"tagline"?: string,"tier"?: Database["public"]['Enums']["plan_tier"],"updated_at"?: string,"visible_plan_weeks"?: number | null
                  }
                  Relationships: [
                    
                  ]
                },"profiles": {
                  Row: {
                    "created_at": string,"date_of_birth": string | null,"first_name": string,"id": string,"is_demo": boolean,"onboarding_completed": boolean,"onboarding_step": number,"preferred_units": string,"timezone": string,"updated_at": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"date_of_birth"?: string | null,"first_name": string,"id"?: string,"is_demo"?: boolean,"onboarding_completed"?: boolean,"onboarding_step"?: number,"preferred_units"?: string,"timezone"?: string,"updated_at"?: string,"user_id": string
                  }
                  Update: {
                    "created_at"?: string,"date_of_birth"?: string | null,"first_name"?: string,"id"?: string,"is_demo"?: boolean,"onboarding_completed"?: boolean,"onboarding_step"?: number,"preferred_units"?: string,"timezone"?: string,"updated_at"?: string,"user_id"?: string
                  }
                  Relationships: [
                    
                  ]
                },"race_day_plans": {
                  Row: {
                    "carbs_per_serving": number | null,"created_at": string,"fuel_interval_minutes": number | null,"fuel_products": string | null,"fuel_strategy": string | null,"goal_id": string,"hydration_notes": string | null,"id": string,"kit_checklist": NonNullable<Json>,"pacing_strategy": string,"planned_finish_seconds": number | null,"prep_checklist": NonNullable<Json>,"race_notes": string | null,"travel_notes": string | null,"updated_at": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "carbs_per_serving"?: number | null,"created_at"?: string,"fuel_interval_minutes"?: number | null,"fuel_products"?: string | null,"fuel_strategy"?: string | null,"goal_id": string,"hydration_notes"?: string | null,"id"?: string,"kit_checklist"?: NonNullable<Json>,"pacing_strategy"?: string,"planned_finish_seconds"?: number | null,"prep_checklist"?: NonNullable<Json>,"race_notes"?: string | null,"travel_notes"?: string | null,"updated_at"?: string,"user_id": string
                  }
                  Update: {
                    "carbs_per_serving"?: number | null,"created_at"?: string,"fuel_interval_minutes"?: number | null,"fuel_products"?: string | null,"fuel_strategy"?: string | null,"goal_id"?: string,"hydration_notes"?: string | null,"id"?: string,"kit_checklist"?: NonNullable<Json>,"pacing_strategy"?: string,"planned_finish_seconds"?: number | null,"prep_checklist"?: NonNullable<Json>,"race_notes"?: string | null,"travel_notes"?: string | null,"updated_at"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "race_day_plans_goal_id_fkey"
      columns: ["goal_id"]
isOneToOne: true
      referencedRelation: "marathon_goals"
      referencedColumns: ["id"]
    }
                  ]
                },"race_performances": {
                  Row: {
                    "created_at": string,"distance_type": string,"finish_seconds": number,"id": string,"race_date": string,"race_name": string | null,"source": Database["public"]['Enums']["data_source"],"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"distance_type": string,"finish_seconds": number,"id"?: string,"race_date": string,"race_name"?: string | null,"source"?: Database["public"]['Enums']["data_source"],"user_id": string
                  }
                  Update: {
                    "created_at"?: string,"distance_type"?: string,"finish_seconds"?: number,"id"?: string,"race_date"?: string,"race_name"?: string | null,"source"?: Database["public"]['Enums']["data_source"],"user_id"?: string
                  }
                  Relationships: [
                    
                  ]
                },"rate_limits": {
                  Row: {
                    "hits": number,"key": string,"window_start": string
                  }
                  ComputedFields: never
                  Insert: {
                    "hits"?: number,"key": string,"window_start"?: string
                  }
                  Update: {
                    "hits"?: number,"key"?: string,"window_start"?: string
                  }
                  Relationships: [
                    
                  ]
                },"runner_background": {
                  Row: {
                    "created_at": string,"current_limitation": string | null,"experience_level": string | null,"has_injury_history": boolean | null,"id": string,"marathons_completed": number | null,"runs_per_week": number | null,"updated_at": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"current_limitation"?: string | null,"experience_level"?: string | null,"has_injury_history"?: boolean | null,"id"?: string,"marathons_completed"?: number | null,"runs_per_week"?: number | null,"updated_at"?: string,"user_id": string
                  }
                  Update: {
                    "created_at"?: string,"current_limitation"?: string | null,"experience_level"?: string | null,"has_injury_history"?: boolean | null,"id"?: string,"marathons_completed"?: number | null,"runs_per_week"?: number | null,"updated_at"?: string,"user_id"?: string
                  }
                  Relationships: [
                    
                  ]
                },"runner_metrics": {
                  Row: {
                    "cleared": boolean,"confidence": string | null,"created_at": string,"external_id": string | null,"id": string,"measurement_type": Database["public"]['Enums']["measurement_type"],"metric_type": string,"numeric_value": number | null,"recorded_at": string,"source": Database["public"]['Enums']["data_source"],"text_value": string | null,"unit": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "cleared"?: boolean,"confidence"?: string | null,"created_at"?: string,"external_id"?: string | null,"id"?: string,"measurement_type"?: Database["public"]['Enums']["measurement_type"],"metric_type": string,"numeric_value"?: number | null,"recorded_at"?: string,"source"?: Database["public"]['Enums']["data_source"],"text_value"?: string | null,"unit": string,"user_id": string
                  }
                  Update: {
                    "cleared"?: boolean,"confidence"?: string | null,"created_at"?: string,"external_id"?: string | null,"id"?: string,"measurement_type"?: Database["public"]['Enums']["measurement_type"],"metric_type"?: string,"numeric_value"?: number | null,"recorded_at"?: string,"source"?: Database["public"]['Enums']["data_source"],"text_value"?: string | null,"unit"?: string,"user_id"?: string
                  }
                  Relationships: [
                    
                  ]
                },"running_history": {
                  Row: {
                    "activity_date": string,"activity_type": string,"average_heart_rate": number | null,"average_pace": number | null,"created_at": string,"device": string | null,"distance": number | null,"duration_seconds": number | null,"external_id": string | null,"id": string,"notes": string | null,"source": Database["public"]['Enums']["data_source"],"started_at": string | null,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "activity_date": string,"activity_type"?: string,"average_heart_rate"?: number | null,"average_pace"?: never,"created_at"?: string,"device"?: string | null,"distance"?: number | null,"duration_seconds"?: number | null,"external_id"?: string | null,"id"?: string,"notes"?: string | null,"source"?: Database["public"]['Enums']["data_source"],"started_at"?: string | null,"user_id": string
                  }
                  Update: {
                    "activity_date"?: string,"activity_type"?: string,"average_heart_rate"?: number | null,"average_pace"?: never,"created_at"?: string,"device"?: string | null,"distance"?: number | null,"duration_seconds"?: number | null,"external_id"?: string | null,"id"?: string,"notes"?: string | null,"source"?: Database["public"]['Enums']["data_source"],"started_at"?: string | null,"user_id"?: string
                  }
                  Relationships: [
                    
                  ]
                },"stripe_events": {
                  Row: {
                    "id": string,"processed_at": string,"type": string
                  }
                  ComputedFields: never
                  Insert: {
                    "id": string,"processed_at"?: string,"type": string
                  }
                  Update: {
                    "id"?: string,"processed_at"?: string,"type"?: string
                  }
                  Relationships: [
                    
                  ]
                },"subscriptions": {
                  Row: {
                    "billing_period": string | null,"cancel_at_period_end": boolean,"contract_confirmed_at": string | null,"contract_started_at": string | null,"created_at": string,"current_period_end": string | null,"id": string,"last_event_at": string | null,"past_due_since": string | null,"plan_type": Database["public"]['Enums']["plan_tier"],"status": string,"stripe_customer_id": string | null,"stripe_subscription_id": string | null,"updated_at": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "billing_period"?: string | null,"cancel_at_period_end"?: boolean,"contract_confirmed_at"?: string | null,"contract_started_at"?: string | null,"created_at"?: string,"current_period_end"?: string | null,"id"?: string,"last_event_at"?: string | null,"past_due_since"?: string | null,"plan_type"?: Database["public"]['Enums']["plan_tier"],"status"?: string,"stripe_customer_id"?: string | null,"stripe_subscription_id"?: string | null,"updated_at"?: string,"user_id": string
                  }
                  Update: {
                    "billing_period"?: string | null,"cancel_at_period_end"?: boolean,"contract_confirmed_at"?: string | null,"contract_started_at"?: string | null,"created_at"?: string,"current_period_end"?: string | null,"id"?: string,"last_event_at"?: string | null,"past_due_since"?: string | null,"plan_type"?: Database["public"]['Enums']["plan_tier"],"status"?: string,"stripe_customer_id"?: string | null,"stripe_subscription_id"?: string | null,"updated_at"?: string,"user_id"?: string
                  }
                  Relationships: [
                    
                  ]
                },"support_requests": {
                  Row: {
                    "created_at": string,"email": string,"id": string,"message": string,"name": string,"status": string,"topic": string,"updated_at": string,"user_id": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"email": string,"id"?: string,"message": string,"name": string,"status"?: string,"topic": string,"updated_at"?: string,"user_id"?: string | null
                  }
                  Update: {
                    "created_at"?: string,"email"?: string,"id"?: string,"message"?: string,"name"?: string,"status"?: string,"topic"?: string,"updated_at"?: string,"user_id"?: string | null
                  }
                  Relationships: [
                    
                  ]
                },"training_availability": {
                  Row: {
                    "available_days": (number)[],"created_at": string,"environment": string,"id": string,"long_run_day": number,"long_run_minutes": number,"schedule_constraints": string | null,"session_minutes": number,"strength_access": string,"updated_at": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "available_days": (number)[],"created_at"?: string,"environment"?: string,"id"?: string,"long_run_day": number,"long_run_minutes": number,"schedule_constraints"?: string | null,"session_minutes": number,"strength_access"?: string,"updated_at"?: string,"user_id": string
                  }
                  Update: {
                    "available_days"?: (number)[],"created_at"?: string,"environment"?: string,"id"?: string,"long_run_day"?: number,"long_run_minutes"?: number,"schedule_constraints"?: string | null,"session_minutes"?: number,"strength_access"?: string,"updated_at"?: string,"user_id"?: string
                  }
                  Relationships: [
                    
                  ]
                },"training_plans": {
                  Row: {
                    "assessment": NonNullable<Json>,"created_at": string,"end_date": string,"generated_at": string,"goal_id": string,"id": string,"needs_review": boolean,"plan_name": string,"plan_version": number,"review_reason": string | null,"start_date": string,"status": string,"updated_at": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "assessment"?: NonNullable<Json>,"created_at"?: string,"end_date": string,"generated_at"?: string,"goal_id": string,"id"?: string,"needs_review"?: boolean,"plan_name": string,"plan_version"?: number,"review_reason"?: string | null,"start_date": string,"status"?: string,"updated_at"?: string,"user_id": string
                  }
                  Update: {
                    "assessment"?: NonNullable<Json>,"created_at"?: string,"end_date"?: string,"generated_at"?: string,"goal_id"?: string,"id"?: string,"needs_review"?: boolean,"plan_name"?: string,"plan_version"?: number,"review_reason"?: string | null,"start_date"?: string,"status"?: string,"updated_at"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "training_plans_goal_id_fkey"
      columns: ["goal_id"]
isOneToOne: false
      referencedRelation: "marathon_goals"
      referencedColumns: ["id"]
    }
                  ]
                },"user_consents": {
                  Row: {
                    "consent_type": string,"consent_version": string,"created_at": string,"granted": boolean,"id": string,"updated_at": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "consent_type": string,"consent_version": string,"created_at"?: string,"granted": boolean,"id"?: string,"updated_at"?: string,"user_id": string
                  }
                  Update: {
                    "consent_type"?: string,"consent_version"?: string,"created_at"?: string,"granted"?: boolean,"id"?: string,"updated_at"?: string,"user_id"?: string
                  }
                  Relationships: [
                    
                  ]
                },"user_roles": {
                  Row: {
                    "created_at": string,"id": string,"role": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"id"?: string,"role": string,"user_id": string
                  }
                  Update: {
                    "created_at"?: string,"id"?: string,"role"?: string,"user_id"?: string
                  }
                  Relationships: [
                    
                  ]
                },"workout_results": {
                  Row: {
                    "actual_distance": number | null,"actual_duration_seconds": number | null,"average_heart_rate": number | null,"average_pace": number | null,"completion_status": Database["public"]['Enums']["workout_status"],"id": string,"notes": string | null,"pain_reported": string,"perceived_effort": number | null,"recorded_at": string,"updated_at": string,"user_id": string,"workout_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "actual_distance"?: number | null,"actual_duration_seconds"?: number | null,"average_heart_rate"?: number | null,"average_pace"?: never,"completion_status": Database["public"]['Enums']["workout_status"],"id"?: string,"notes"?: string | null,"pain_reported"?: string,"perceived_effort"?: number | null,"recorded_at"?: string,"updated_at"?: string,"user_id": string,"workout_id": string
                  }
                  Update: {
                    "actual_distance"?: number | null,"actual_duration_seconds"?: number | null,"average_heart_rate"?: number | null,"average_pace"?: never,"completion_status"?: Database["public"]['Enums']["workout_status"],"id"?: string,"notes"?: string | null,"pain_reported"?: string,"perceived_effort"?: number | null,"recorded_at"?: string,"updated_at"?: string,"user_id"?: string,"workout_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "workout_results_workout_id_fkey"
      columns: ["workout_id"]
isOneToOne: true
      referencedRelation: "workouts"
      referencedColumns: ["id"]
    }
                  ]
                },"workouts": {
                  Row: {
                    "adjusted": boolean,"coaching_notes": string,"completion_status": Database["public"]['Enums']["workout_status"],"cooldown": string,"created_at": string,"description": string,"effort_max": number | null,"effort_min": number | null,"hr_max": number | null,"hr_min": number | null,"id": string,"intensity": string,"main_set": string,"pace_estimated": boolean,"phase": string,"plan_id": string,"recovery_intervals": string | null,"scheduled_date": string,"target_distance": number | null,"target_duration_seconds": number | null,"target_pace_max": number | null,"target_pace_min": number | null,"title": string,"updated_at": string,"user_id": string,"warmup": string,"week_number": number,"workout_type": string
                  }
                  ComputedFields: never
                  Insert: {
                    "adjusted"?: boolean,"coaching_notes"?: string,"completion_status"?: Database["public"]['Enums']["workout_status"],"cooldown"?: string,"created_at"?: string,"description": string,"effort_max"?: number | null,"effort_min"?: number | null,"hr_max"?: number | null,"hr_min"?: number | null,"id"?: string,"intensity": string,"main_set"?: string,"pace_estimated"?: boolean,"phase": string,"plan_id": string,"recovery_intervals"?: string | null,"scheduled_date": string,"target_distance"?: number | null,"target_duration_seconds"?: number | null,"target_pace_max"?: number | null,"target_pace_min"?: number | null,"title": string,"updated_at"?: string,"user_id": string,"warmup"?: string,"week_number": number,"workout_type": string
                  }
                  Update: {
                    "adjusted"?: boolean,"coaching_notes"?: string,"completion_status"?: Database["public"]['Enums']["workout_status"],"cooldown"?: string,"created_at"?: string,"description"?: string,"effort_max"?: number | null,"effort_min"?: number | null,"hr_max"?: number | null,"hr_min"?: number | null,"id"?: string,"intensity"?: string,"main_set"?: string,"pace_estimated"?: boolean,"phase"?: string,"plan_id"?: string,"recovery_intervals"?: string | null,"scheduled_date"?: string,"target_distance"?: number | null,"target_duration_seconds"?: number | null,"target_pace_max"?: number | null,"target_pace_min"?: number | null,"title"?: string,"updated_at"?: string,"user_id"?: string,"warmup"?: string,"week_number"?: number,"workout_type"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "workouts_plan_id_fkey"
      columns: ["plan_id"]
isOneToOne: false
      referencedRelation: "training_plans"
      referencedColumns: ["id"]
    }
                  ]
                }
          }
          Views: {
            [_ in never]: never
          }
          Functions: {
            "academy_index":
{ Args: Record<PropertyKey, never>; Returns: {
              "category": string,"description": string,"free_access": boolean,"reading_time": number,"reviewed_at": string,"slug": string,"title": string
            }[]
                           },
"admin_funnel":
{ Args: Record<PropertyKey, never>; Returns: Json
                           },
"admin_stats":
{ Args: Record<PropertyKey, never>; Returns: Json
                           },
"apply_adjustment":
{ Args: { "p_adjustment": string,"p_user": string,"p_workouts": Json }; Returns: number
                           },
"can_see_week":
{ Args: { "p_week": number }; Returns: boolean
                           },
"check_rate_limit":
{ Args: { "p_key": string,"p_max": number,"p_window_seconds": number }; Returns: boolean
                           },
"current_tier":
{ Args: { "p_user": string }; Returns: Database["public"]['Enums']["plan_tier"]
                           },
"is_admin":
{ Args: Record<PropertyKey, never>; Returns: boolean
                           },
"purge_expired_data":
{ Args: Record<PropertyKey, never>; Returns: undefined
                           },
"require_email_confirmation":
{ Args: { "p_user": string }; Returns: undefined
                           },
"save_training_plan":
{ Args: { "p_goal": string,"p_plan": Json,"p_user": string,"p_workouts": Json }; Returns: string
                           },
"stale_guests":
{ Args: Record<PropertyKey, never>; Returns: string[]
                           }
          }
          Enums: {
            "data_source": "manual"|"file_import"|"garmin"|"apple_health"|"strava"|"whoop"|"derived"|"polar","measurement_type": "measured"|"estimated"|"self_reported","plan_tier": "free"|"premium"|"elite","workout_status": "planned"|"completed"|"partial"|"skipped"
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
            "data_source": ["manual", "file_import", "garmin", "apple_health", "strava", "whoop", "derived", "polar"],"measurement_type": ["measured", "estimated", "self_reported"],"plan_tier": ["free", "premium", "elite"],"workout_status": ["planned", "completed", "partial", "skipped"]
          }
        }
} as const

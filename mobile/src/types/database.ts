
export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[]

export type Database = {
  
  "graphql_public": {
          Tables: {
            [_ in never]: never
          }
          Views: {
            [_ in never]: never
          }
          Functions: {
            "graphql":
{ Args: { "extensions"?: Json,"operationName"?: string,"query"?: string,"variables"?: Json }; Returns: Json
                           }
          }
          Enums: {
            [_ in never]: never
          }
          CompositeTypes: {
            [_ in never]: never
          }
        },"public": {
          Tables: {
            "avaliacao": {
                  Row: {
                    "comentario": string | null,"criado_em": string,"id_avaliacao": string,"id_avaliado": string,"id_avaliador": string,"id_reserva": string,"nota": number
                  }
                  Insert: {
                    "comentario"?: string | null,"criado_em"?: string,"id_avaliacao"?: string,"id_avaliado": string,"id_avaliador": string,"id_reserva": string,"nota": number
                  }
                  Update: {
                    "comentario"?: string | null,"criado_em"?: string,"id_avaliacao"?: string,"id_avaliado"?: string,"id_avaliador"?: string,"id_reserva"?: string,"nota"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "avaliacao_id_avaliado_fkey"
      columns: ["id_avaliado"]
isOneToOne: false
      referencedRelation: "usuario"
      referencedColumns: ["id_usuario"]
    },{
      foreignKeyName: "avaliacao_id_avaliador_fkey"
      columns: ["id_avaliador"]
isOneToOne: false
      referencedRelation: "usuario"
      referencedColumns: ["id_usuario"]
    },{
      foreignKeyName: "avaliacao_id_reserva_fkey"
      columns: ["id_reserva"]
isOneToOne: false
      referencedRelation: "reserva"
      referencedColumns: ["id_reserva"]
    }
                  ]
                },"carona": {
                  Row: {
                    "custo_estimado": number | null,"custo_total": number,"data_hora_partida": string,"destino": string,"destino_lat": number,"destino_lng": number,"distancia_km": number | null,"id_carona": string,"id_motorista": string,"id_veiculo": string,"origem": string,"origem_lat": number,"origem_lng": number,"somente_mulheres": boolean,"status": Database["public"]['Enums']["status_carona"],"tolerancia_min": number,"vagas_disponiveis": number,"vagas_ofertadas": number
                  }
                  Insert: {
                    "custo_estimado"?: number | null,"custo_total": number,"data_hora_partida": string,"destino": string,"destino_lat": number,"destino_lng": number,"distancia_km"?: number | null,"id_carona"?: string,"id_motorista": string,"id_veiculo": string,"origem": string,"origem_lat": number,"origem_lng": number,"somente_mulheres"?: boolean,"status"?: Database["public"]['Enums']["status_carona"],"tolerancia_min": number,"vagas_disponiveis": number,"vagas_ofertadas": number
                  }
                  Update: {
                    "custo_estimado"?: number | null,"custo_total"?: number,"data_hora_partida"?: string,"destino"?: string,"destino_lat"?: number,"destino_lng"?: number,"distancia_km"?: number | null,"id_carona"?: string,"id_motorista"?: string,"id_veiculo"?: string,"origem"?: string,"origem_lat"?: number,"origem_lng"?: number,"somente_mulheres"?: boolean,"status"?: Database["public"]['Enums']["status_carona"],"tolerancia_min"?: number,"vagas_disponiveis"?: number,"vagas_ofertadas"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "carona_id_motorista_fkey"
      columns: ["id_motorista"]
isOneToOne: false
      referencedRelation: "usuario"
      referencedColumns: ["id_usuario"]
    },{
      foreignKeyName: "carona_veiculo_do_motorista_fkey"
      columns: ["id_veiculo","id_motorista"]
isOneToOne: false
      referencedRelation: "veiculo"
      referencedColumns: ["id_veiculo","id_motorista"]
    }
                  ]
                },"instituicao": {
                  Row: {
                    "dominio_email": string,"id_instituicao": number,"nome": string
                  }
                  Insert: {
                    "dominio_email": string,"id_instituicao"?: never,"nome": string
                  }
                  Update: {
                    "dominio_email"?: string,"id_instituicao"?: never,"nome"?: string
                  }
                  Relationships: [
                    
                  ]
                },"notificacao": {
                  Row: {
                    "criado_em": string,"id_carona": string | null,"id_notificacao": string,"id_reserva": string | null,"id_usuario": string,"lida": boolean,"mensagem": string,"tipo": Database["public"]['Enums']["tipo_notificacao"]
                  }
                  Insert: {
                    "criado_em"?: string,"id_carona"?: string | null,"id_notificacao"?: string,"id_reserva"?: string | null,"id_usuario": string,"lida"?: boolean,"mensagem": string,"tipo": Database["public"]['Enums']["tipo_notificacao"]
                  }
                  Update: {
                    "criado_em"?: string,"id_carona"?: string | null,"id_notificacao"?: string,"id_reserva"?: string | null,"id_usuario"?: string,"lida"?: boolean,"mensagem"?: string,"tipo"?: Database["public"]['Enums']["tipo_notificacao"]
                  }
                  Relationships: [
                    {
      foreignKeyName: "notificacao_id_carona_fkey"
      columns: ["id_carona"]
isOneToOne: false
      referencedRelation: "carona"
      referencedColumns: ["id_carona"]
    },{
      foreignKeyName: "notificacao_id_reserva_fkey"
      columns: ["id_reserva"]
isOneToOne: false
      referencedRelation: "reserva"
      referencedColumns: ["id_reserva"]
    },{
      foreignKeyName: "notificacao_id_usuario_fkey"
      columns: ["id_usuario"]
isOneToOne: false
      referencedRelation: "usuario"
      referencedColumns: ["id_usuario"]
    }
                  ]
                },"pagamento": {
                  Row: {
                    "id_externo": string | null,"id_pagamento": string,"id_reserva": string,"metodo": Database["public"]['Enums']["metodo_pagamento"],"pago_em": string | null,"status": Database["public"]['Enums']["status_pagamento"],"taxa_plataforma": number,"valor": number,"valor_repassado": number
                  }
                  Insert: {
                    "id_externo"?: string | null,"id_pagamento"?: string,"id_reserva": string,"metodo"?: Database["public"]['Enums']["metodo_pagamento"],"pago_em"?: string | null,"status"?: Database["public"]['Enums']["status_pagamento"],"taxa_plataforma": number,"valor": number,"valor_repassado": number
                  }
                  Update: {
                    "id_externo"?: string | null,"id_pagamento"?: string,"id_reserva"?: string,"metodo"?: Database["public"]['Enums']["metodo_pagamento"],"pago_em"?: string | null,"status"?: Database["public"]['Enums']["status_pagamento"],"taxa_plataforma"?: number,"valor"?: number,"valor_repassado"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "pagamento_id_reserva_fkey"
      columns: ["id_reserva"]
isOneToOne: true
      referencedRelation: "reserva"
      referencedColumns: ["id_reserva"]
    }
                  ]
                },"parametro_custo": {
                  Row: {
                    "atualizado_em": string,"id_parametro": number,"percentual_taxa": number,"preco_litro": number
                  }
                  Insert: {
                    "atualizado_em"?: string,"id_parametro"?: never,"percentual_taxa": number,"preco_litro": number
                  }
                  Update: {
                    "atualizado_em"?: string,"id_parametro"?: never,"percentual_taxa"?: number,"preco_litro"?: number
                  }
                  Relationships: [
                    
                  ]
                },"reserva": {
                  Row: {
                    "criado_em": string,"id_carona": string,"id_passageiro": string,"id_reserva": string,"status": Database["public"]['Enums']["status_reserva"],"valor_individual": number
                  }
                  Insert: {
                    "criado_em"?: string,"id_carona": string,"id_passageiro": string,"id_reserva"?: string,"status"?: Database["public"]['Enums']["status_reserva"],"valor_individual": number
                  }
                  Update: {
                    "criado_em"?: string,"id_carona"?: string,"id_passageiro"?: string,"id_reserva"?: string,"status"?: Database["public"]['Enums']["status_reserva"],"valor_individual"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "reserva_id_carona_fkey"
      columns: ["id_carona"]
isOneToOne: false
      referencedRelation: "carona"
      referencedColumns: ["id_carona"]
    },{
      foreignKeyName: "reserva_id_passageiro_fkey"
      columns: ["id_passageiro"]
isOneToOne: false
      referencedRelation: "usuario"
      referencedColumns: ["id_usuario"]
    }
                  ]
                },"usuario": {
                  Row: {
                    "criado_em": string,"email_institucional": string,"expo_push_token": string | null,"foto_atualizada_em": string | null,"genero": Database["public"]['Enums']["genero_usuario"],"id_instituicao": number,"id_usuario": string,"nome_completo": string,"telefone": string | null
                  }
                  Insert: {
                    "criado_em"?: string,"email_institucional": string,"expo_push_token"?: string | null,"foto_atualizada_em"?: string | null,"genero"?: Database["public"]['Enums']["genero_usuario"],"id_instituicao": number,"id_usuario": string,"nome_completo": string,"telefone"?: string | null
                  }
                  Update: {
                    "criado_em"?: string,"email_institucional"?: string,"expo_push_token"?: string | null,"foto_atualizada_em"?: string | null,"genero"?: Database["public"]['Enums']["genero_usuario"],"id_instituicao"?: number,"id_usuario"?: string,"nome_completo"?: string,"telefone"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "usuario_id_instituicao_fkey"
      columns: ["id_instituicao"]
isOneToOne: false
      referencedRelation: "instituicao"
      referencedColumns: ["id_instituicao"]
    }
                  ]
                },"veiculo": {
                  Row: {
                    "consumo_kml": number | null,"cor": string,"id_motorista": string,"id_veiculo": string,"modelo": string,"motorizacao": string | null,"placa": string,"qtd_lugares": number
                  }
                  Insert: {
                    "consumo_kml"?: number | null,"cor": string,"id_motorista"?: string,"id_veiculo"?: string,"modelo": string,"motorizacao"?: string | null,"placa": string,"qtd_lugares": number
                  }
                  Update: {
                    "consumo_kml"?: number | null,"cor"?: string,"id_motorista"?: string,"id_veiculo"?: string,"modelo"?: string,"motorizacao"?: string | null,"placa"?: string,"qtd_lugares"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "veiculo_id_motorista_fkey"
      columns: ["id_motorista"]
isOneToOne: false
      referencedRelation: "usuario"
      referencedColumns: ["id_usuario"]
    }
                  ]
                }
          }
          Views: {
            [_ in never]: never
          }
          Functions: {
            "avaliacoes_pendentes":
{ Args: Record<PropertyKey, never>; Returns: {
              "avaliar_ate": string,"data_hora_partida": string,"destino": string,"id_reserva": string,"nome_avaliado": string,"origem": string,"papel": string
            }[]
                           },
"avaliar_participante":
{ Args: { "p_comentario"?: string,"p_id_reserva": string,"p_nota": number }; Returns: string
                           },
"buscar_caronas":
{ Args: { "p_data"?: string,"p_lat": number,"p_lng": number,"p_pagina"?: number,"p_raio_km"?: number,"p_somente_mulheres"?: boolean }; Returns: {
              "cor": string,"data_hora_partida": string,"destino": string,"destino_lat": number,"destino_lng": number,"distancia_km": number,"foto_motorista": string,"id_carona": string,"media_motorista": number,"modelo": string,"nome_motorista": string,"origem": string,"origem_lat": number,"origem_lng": number,"somente_mulheres": boolean,"tolerancia_min": number,"total_avaliacoes_motorista": number,"vagas_disponiveis": number,"valor_por_passageiro": number
            }[]
                           },
"calcular_custo_estimado":
{ Args: { "p_distancia_km": number,"p_id_veiculo": string }; Returns: number
                           },
"caminho_foto_perfil":
{ Args: { "p_foto_atualizada_em": string,"p_id_usuario": string }; Returns: string
                           },
"cancelar_carona":
{ Args: { "p_id_carona": string }; Returns: number
                           },
"cancelar_reserva":
{ Args: { "p_id_reserva": string }; Returns: string
                           },
"concluir_carona":
{ Args: { "p_id_carona": string }; Returns: number
                           },
"concluir_caronas_vencidas":
{ Args: Record<PropertyKey, never>; Returns: number
                           },
"confirmar_pagamento":
{ Args: { "p_id_externo": string,"p_id_pagamento": string,"p_valor": number }; Returns: string
                           },
"contar_notificacoes_nao_lidas":
{ Args: Record<PropertyKey, never>; Returns: number
                           },
"definir_foto_perfil":
{ Args: Record<PropertyKey, never>; Returns: string
                           },
"descrever_carona_aviso":
{ Args: { "p_destino": string,"p_partida": string }; Returns: string
                           },
"desfazer_reserva_sem_cobranca":
{ Args: { "p_id_reserva": string }; Returns: boolean
                           },
"detalhar_carona":
{ Args: { "p_id_carona": string }; Returns: {
              "cor": string,"custo_total": number,"data_hora_partida": string,"destino": string,"destino_lat": number,"destino_lng": number,"foto_motorista": string,"id_carona": string,"media_motorista": number,"modelo": string,"nome_motorista": string,"origem": string,"origem_lat": number,"origem_lng": number,"placa": string,"somente_mulheres": boolean,"sou_motorista": boolean,"status": Database["public"]['Enums']["status_carona"],"tolerancia_min": number,"total_avaliacoes_motorista": number,"vagas_disponiveis": number,"vagas_ofertadas": number,"valor_por_passageiro": number
            }[]
                           },
"expirar_reservas":
{ Args: Record<PropertyKey, never>; Returns: number
                           },
"marcar_notificacoes_lidas":
{ Args: { "p_ids"?: (string)[] }; Returns: number
                           },
"minhas_reservas":
{ Args: Record<PropertyKey, never>; Returns: {
              "data_hora_partida": string,"destino": string,"id_carona": string,"id_reserva": string,"media_motorista": number,"nome_motorista": string,"origem": string,"reservado_em": string,"status_carona": Database["public"]['Enums']["status_carona"],"status_pagamento": Database["public"]['Enums']["status_pagamento"],"status_reserva": Database["public"]['Enums']["status_reserva"],"total_avaliacoes_motorista": number,"valor": number
            }[]
                           },
"nome_curto_local":
{ Args: { "p_local": string }; Returns: string
                           },
"perfil_publico":
{ Args: { "p_id_usuario": string }; Returns: {
              "foto_caminho": string,"id_usuario": string,"media_avaliacoes": number,"nome": string,"total_avaliacoes": number
            }[]
                           },
"prazo_avaliacao":
{ Args: Record<PropertyKey, never>; Returns: string
                           },
"prazo_cancelamento_confirmada":
{ Args: Record<PropertyKey, never>; Returns: string
                           },
"prazo_conclusao_carona":
{ Args: Record<PropertyKey, never>; Returns: string
                           },
"prazo_reserva_pendente":
{ Args: Record<PropertyKey, never>; Returns: string
                           },
"publicar_carona":
{ Args: { "p_custo_total": number,"p_data_hora_partida": string,"p_destino": string,"p_destino_lat": number,"p_destino_lng": number,"p_distancia_km"?: number,"p_id_motorista": string,"p_id_veiculo": string,"p_origem": string,"p_origem_lat": number,"p_origem_lng": number,"p_somente_mulheres"?: boolean,"p_tolerancia_min": number,"p_vagas_ofertadas": number }; Returns: string
                           },
"registrar_cobranca":
{ Args: { "p_id_externo": string,"p_id_pagamento": string }; Returns: undefined
                           },
"remover_foto_perfil":
{ Args: Record<PropertyKey, never>; Returns: undefined
                           },
"reservar_vaga":
{ Args: { "p_id_carona": string,"p_id_passageiro": string }; Returns: {
              "id_pagamento": string,"id_reserva": string,"status": Database["public"]['Enums']["status_reserva"],"taxa_plataforma": number,"valor_individual": number,"valor_repassado": number
            }[]
                           },
"resumo_avaliacoes":
{ Args: { "p_id_usuario": string }; Returns: {
              "media": number,"total": number
            }[]
                           },
"texto_prazo_em_dias":
{ Args: { "p_prazo": string }; Returns: string
                           },
"validar_dominio_institucional":
{ Args: { "event": Json }; Returns: Json
                           },
"valor_por_passageiro":
{ Args: { "p_custo_total": number,"p_vagas_ofertadas": number }; Returns: number
                           }
          }
          Enums: {
            "genero_usuario": "FEMININO"|"MASCULINO"|"OUTRO"|"NAO_INFORMADO","metodo_pagamento": "PIX","status_carona": "ABERTA"|"LOTADA"|"CANCELADA"|"CONCLUIDA","status_pagamento": "PENDENTE"|"APROVADO"|"RECUSADO"|"REEMBOLSO_PENDENTE","status_reserva": "PENDENTE"|"CONFIRMADA"|"CANCELADA"|"EXPIRADA","tipo_notificacao": "NOVA_RESERVA"|"RESERVA_CONFIRMADA"|"CARONA_CANCELADA"|"RESERVA_CANCELADA"|"AVALIACAO"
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
  "graphql_public": {
          Enums: {
            
          }
        },"public": {
          Enums: {
            "genero_usuario": ["FEMININO", "MASCULINO", "OUTRO", "NAO_INFORMADO"],"metodo_pagamento": ["PIX"],"status_carona": ["ABERTA", "LOTADA", "CANCELADA", "CONCLUIDA"],"status_pagamento": ["PENDENTE", "APROVADO", "RECUSADO", "REEMBOLSO_PENDENTE"],"status_reserva": ["PENDENTE", "CONFIRMADA", "CANCELADA", "EXPIRADA"],"tipo_notificacao": ["NOVA_RESERVA", "RESERVA_CONFIRMADA", "CARONA_CANCELADA", "RESERVA_CANCELADA", "AVALIACAO"]
          }
        }
} as const
